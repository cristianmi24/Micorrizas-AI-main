import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import mysql, { type RowDataPacket } from 'mysql2/promise';
import { Client } from 'pg';

const tables = [
  { name: 'users', key: 'id', identity: true, columns: 'id email password_hash name created_at' },
  { name: 'batches', key: 'batch_id', columns: 'batch_id date samples_count status' },
  {
    name: 'predictions',
    key: 'id',
    columns: `id sample_id date variety colonization_level abundance_category model_confidence
      glomus_pct acaulospora_pct gigaspora_pct scutellospora_pct recommendations scientific_interpretation
      edad_cacao_anios variedad_cacao sombra epoca_muestreo textura_suelo pH materia_organica_pct
      fosforo_ppm nitrogeno_pct potasio_cmol_kg humedad_suelo_pct temperatura_media_C precipitacion_mes_mm
      fertilizacion_fosfatada uso_agroquimicos cobertura_vegetal esporas_HFMA_100g_suelo
      colonizacion_radicular_pct riqueza_morfotipos indice_shannon created_at model_version operator_email`,
  },
  { name: 'audit_logs', key: 'id', identity: true, columns: 'id timestamp action actor_email details ip_address' },
];

async function migrate() {
  const sourceUrl = process.env.MYSQL_SOURCE_URL;
  const targetUrl = process.env.DATABASE_URL_UNPOOLED;
  if (!sourceUrl || !targetUrl) {
    throw new Error('Configura MYSQL_SOURCE_URL y DATABASE_URL_UNPOOLED para migrar los datos.');
  }

  const schema = await readFile(new URL('../schema.sql', import.meta.url), 'utf8');
  const source = await mysql.createConnection({ uri: sourceUrl, dateStrings: true, jsonStrings: true });
  const target = new Client({ connectionString: targetUrl, connectionTimeoutMillis: 10000 });
  try {
    await target.connect();
    await source.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    await source.query('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY');
    await target.query('BEGIN');
    const counts = await copyTables(source, target, schema);
    await target.query(`UPDATE predictions p SET owner_id = u.id FROM users u
      WHERE LOWER(p.operator_email) = LOWER(u.email) AND p.owner_id IS NULL`);
    await target.query(`UPDATE users u SET last_login_at = a.last_login
      FROM (SELECT LOWER(actor_email) AS email, MAX(timestamp) AS last_login
            FROM audit_logs WHERE action = 'login_success' GROUP BY LOWER(actor_email)) a
      WHERE LOWER(u.email) = a.email`);
    await target.query('COMMIT');
    console.table(counts);
  } finally {
    // PostgreSQL revierte cualquier transacción sin confirmar al cerrar.
    await Promise.allSettled([source.end(), target.end()]);
  }
}

async function copyTables(source: mysql.Connection, target: Client, schema: string) {
  await target.query('SELECT pg_advisory_xact_lock(420831)');
  await target.query(schema);
  await target.query('SELECT set_config($1, $2, true)', [
    'TimeZone', process.env.MYSQL_SOURCE_TIME_ZONE || 'UTC',
  ]);

  await target.query(`LOCK TABLE ${tables.map(({ name }) => name).join(', ')} IN SHARE ROW EXCLUSIVE MODE`);
  for (const { name } of tables) {
    const { rows } = await target.query(`SELECT EXISTS (SELECT 1 FROM "${name}") AS populated`);
    if (rows[0].populated) throw new Error(`La tabla ${name} del destino debe estar vacía.`);
  }

  const counts: Record<string, number> = {};
  const pageSize = 500;
  for (const { name, key, identity, columns } of tables) {
    const sourceColumns = columns.split(/\s+/);
    const mysqlColumns = sourceColumns.map((column) => `\`${column}\``).join(', ');
    const pgColumns = sourceColumns.map((column) => `"${column.toLowerCase()}"`).join(', ');
    const select = `SELECT ${mysqlColumns} FROM \`${name}\``;
    const order = `ORDER BY \`${key}\` LIMIT ${pageSize}`;
    let cursor: string | number | undefined;
    let copied = 0;

    while (true) {
      const [rows] = cursor === undefined
        ? await source.query<RowDataPacket[]>(`${select} ${order}`)
        : await source.execute<RowDataPacket[]>(`${select} WHERE \`${key}\` > ? ${order}`, [cursor]);
      if (rows.length === 0) break;

      const values: unknown[] = [];
      const placeholders = rows.map((row) => {
        const rowPlaceholders = sourceColumns.map((column) => {
          values.push(row[column]);
          return `$${values.length}`;
        });
        return `(${rowPlaceholders.join(', ')})`;
      });
      const result = await target.query(
        `INSERT INTO "${name}" (${pgColumns}) VALUES ${placeholders.join(', ')}`,
        values,
      );
      copied += result.rowCount ?? 0;
      cursor = rows[rows.length - 1][key];
    }

    const [sourceCount] = await source.query<RowDataPacket[]>(`SELECT COUNT(*) AS total FROM \`${name}\``);
    if (copied !== Number(sourceCount[0].total)) throw new Error(`El conteo no coincide en ${name}.`);
    if (identity && typeof cursor === 'number') {
      const nextId = Math.max(cursor + 1, 1);
      await target.query(`ALTER TABLE "${name}" ALTER COLUMN id RESTART WITH ${nextId}`);
    }
    counts[name] = copied;
  }
  return counts;
}

migrate().catch((error: Error) => {
  console.error('Error en la migración:', error.message);
  process.exitCode = 1;
});
