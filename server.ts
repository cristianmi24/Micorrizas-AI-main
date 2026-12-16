/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express, { type ErrorRequestHandler } from 'express';
import path from 'path';
import fs from 'fs';
import { createHmac, randomUUID } from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import { spawn } from 'child_process';
import { Pool } from 'pg';
import { clientAddress, createAccounts } from './accounts.js';
import { readPredictionInputs } from './prediction-inputs.js';

// Load environment variables
dotenv.config();

const onVercel = process.env.VERCEL === '1';
const requiresSecret = onVercel || process.env.NODE_ENV === 'production';
const JWT_SECRET = process.env.JWT_SECRET ||
  (requiresSecret ? '' : 'micorrizas-ai-dev-only');
if (requiresSecret && Buffer.byteLength(JWT_SECRET) < 32) {
  throw new Error('Configura JWT_SECRET con un valor aleatorio de al menos 32 bytes.');
}
// ── Pool de conexión PostgreSQL ────────────────────────────────────────────
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('Configura DATABASE_URL para conectar PostgreSQL.');

const db = new Pool({
  connectionString,
  connectionTimeoutMillis: 10000,
  ...(onVercel ? { max: 3, idleTimeoutMillis: 5000, allowExitOnIdle: true } : {}),
});
db.on('error', (error) => console.error('[DB] Error en conexión inactiva:', error.message));
const accounts = createAccounts(db, JWT_SECRET);

// ── Gemini SDK ────────────────────────────────────────────────────────────────
let aiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim() === '') {
    console.warn('GEMINI_API_KEY not set or invalid. Running in local simulation mode only.');
    return null;
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return aiClient;
}

// ── Python ML Runner ──────────────────────────────────────────────────────────
async function runPythonPrediction(inputs: any): Promise<any> {
  const pythonInput = {
      edad_cacao_anios:          inputs.edad_cacao_anios,
      variedad_cacao:            inputs.variedad_cacao,
      sombra:                    inputs.sombra,
      epoca_muestreo:            inputs.epoca_muestreo,
      textura_suelo:             inputs.textura_suelo,
      pH:                        inputs.pH,
      materia_organica_pct:      inputs.materia_organica_pct,
      fosforo_ppm:               inputs.fosforo_ppm,
      nitrogeno_pct:             inputs.nitrogeno_pct,
      potasio_cmol_kg:           inputs.potasio_cmol_kg,
      humedad_suelo_pct:         inputs.humedad_suelo_pct,
      temperatura_media_C:       inputs.temperatura_media_C,
      precipitacion_mes_mm:      inputs.precipitacion_mes_mm,
      fertilizacion_fosfatada:   inputs.fertilizacion_fosfatada,
      uso_agroquimicos:          inputs.uso_agroquimicos,
      cobertura_vegetal:         inputs.cobertura_vegetal,
      esporas_HFMA_100g_suelo:   inputs.esporas_HFMA_100g_suelo,
      colonizacion_radicular_pct: inputs.colonizacion_radicular_pct,
      riqueza_morfotipos:        inputs.riqueza_morfotipos,
      indice_shannon:            inputs.indice_shannon,
  };
  if (onVercel) return callHfma('predict', { inputs: pythonInput });

  return new Promise((resolve, reject) => {
    const trySpawn = (cmd: string): Promise<any> => new Promise((res2, rej2) => {
      const proc = spawn(cmd, ['hfma_predictor.py', JSON.stringify(pythonInput)]);
      let stdout = '', stderr = '';
      proc.stdout.on('data', (d) => stdout += d.toString());
      proc.stderr.on('data', (d) => stderr += d.toString());
      proc.on('close', (code) => {
        if (code !== 0) rej2(new Error(stderr || `exit code ${code}`));
        else { try { res2(JSON.parse(stdout.trim())); } catch (e) { rej2(new Error(`Parse error: ${stdout}`)); } }
      });
      proc.on('error', rej2);
    });

    trySpawn('python')
      .catch(() => trySpawn('python3'))
      .then(resolve)
      .catch(reject);
  });
}

async function callHfma(operation: string, payload: object) {
  const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  const host = !bypass && process.env.VERCEL_ENV === 'production'
    ? process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL
    : process.env.VERCEL_URL;
  const local = process.env.VERCEL_ENV === 'development';
  if (!local && !host) throw new Error('Activa las variables de sistema de Vercel.');
  const origin = local ? `http://127.0.0.1:${process.env.PORT || '3000'}` : `https://${host}`;
  const response = await fetch(`${origin}/api/hfma`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-hfma-token': createHmac('sha256', JWT_SECRET).update('micorrizas:vercel:hfma').digest('hex'),
      ...(bypass ? { 'x-vercel-protection-bypass': bypass } : {}),
    },
    body: JSON.stringify({ operation, ...payload }),
    redirect: 'error',
    signal: AbortSignal.timeout(operation === 'train' ? 285_000 : 45_000),
  });
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error(`La función HFMA devolvió HTTP ${response.status}.`);
  }
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || `Error HFMA (HTTP ${response.status}).`);
  return result;
}

async function applyDatabaseSchema() {
  const schema = await fs.promises.readFile(path.join(process.cwd(), 'schema.sql'), 'utf8');
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(420831)');
    await client.query(schema);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

let schemaReady: Promise<void> | undefined;
export function ensureDatabaseSchema() {
  schemaReady ??= applyDatabaseSchema().catch((error) => {
    schemaReady = undefined;
    throw error;
  });
  return schemaReady;
}

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use('/api', (_req, res, next) => {
    res.set({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
    next();
  });
  app.use('/api', accounts.requireSameOrigin);
  const json = express.json({ limit: 32_000 });
  const datasetJson = express.json({ limit: onVercel ? 4_000_000 : '10mb' });
  app.use('/api', (req, res, next) => (req.path === '/update-dataset' ? datasetJson : json)(req, res, next));
  app.use('/api', (_req, res, next) => {
    ensureDatabaseSchema().then(() => next(), (error) => {
      console.error('[DB] Error preparando el esquema:', error.message);
      res.status(503).json({ error: 'Base de datos no disponible' });
    });
  });
  accounts.registerRoutes(app);

  // ── GET /api/predictions ───────────────────────────────────────────────────
  app.get('/api/predictions', accounts.authenticate, async (req, res) => {
    try {
      const isAdmin = req.user!.role === 'admin';
      if (!isAdmin && req.query.ownerId !== undefined) return res.status(403).json({ error: 'Acceso restringido.' });
      const owner = !isAdmin ? req.user!.id : req.query.ownerId === undefined ? null : Number(req.query.ownerId);
      const offset = Number(req.query.offset ?? 0);
      if ((owner !== null && (!Number.isInteger(owner) || owner < 1 || owner > 2147483647)) ||
          !Number.isSafeInteger(offset) || offset < 0 || offset > 1_000_000) {
        return res.status(400).json({ error: 'Filtro o página inválidos.' });
      }
      const { rows } = await db.query(`
        SELECT * FROM predictions WHERE ($1::int IS NULL OR owner_id = $1)
        ORDER BY date DESC, id DESC LIMIT 101 OFFSET $2
      `, [owner, offset]);

      // Mapear filas de BD al formato PredictionResult del frontend
      const predictions = rows.slice(0, 100).map((r) => ({
        id:                    r.id,
        sampleId:              r.sample_id,
        date:                  new Date(r.date).toLocaleDateString('es-ES', { month: 'short', day: 'numeric', year: 'numeric' }),
        variety:               r.variety,
        colonizationLevel:     r.colonization_level,
        abundanceCategory:     r.abundance_category,
        modelConfidence:       r.model_confidence,
        modelVersion:          r.model_version || 'v1.0',
        generaBreakdown: {
          glomus:              r.glomus_pct,
          acaulospora:         r.acaulospora_pct,
          gigaspora:           r.gigaspora_pct,
          scutellospora:       r.scutellospora_pct,
        },
        recommendations:       r.recommendations ? JSON.parse(r.recommendations) : [],
        scientificInterpretation: r.scientific_interpretation || '',
        ...(isAdmin ? { ownerId: r.owner_id, operatorEmail: r.operator_email } : {}),
        inputs: r.submitted_inputs || {
          id:                  r.sample_id,
          date:                new Date(r.date).toISOString().split('T')[0],
          soil: {
            texturaSuelo:      r.textura_suelo,
            pH:                r.ph,
            materiaOrganica:   r.materia_organica_pct,
            fosforo:           r.fosforo_ppm,
            nitrogeno:         r.nitrogeno_pct,
            potasio:           r.potasio_cmol_kg,
          },
          environment: {
            humedadSuelo:      r.humedad_suelo_pct,
            temperaturaMedia:  r.temperatura_media_c,
            precipitacion:     r.precipitacion_mes_mm,
            fertilizacionFosfatada: r.fertilizacion_fosfatada,
            usoAgroquimicos:   r.uso_agroquimicos,
            coberturaVegetal:  r.cobertura_vegetal,
          },
          crop: {
            edadCultivo:       r.edad_cacao_anios,
            variedadPrincipal: r.variedad_cacao,
            epocaMuestreo:     r.epoca_muestreo,
            sombraRegulada:    r.sombra,
          },
          baseline: {
            esporas100g:       r.esporas_hfma_100g_suelo,
            colonizacion:      r.colonizacion_radicular_pct,
            riquezaMorfotipos: r.riqueza_morfotipos,
            indiceShannon:     r.indice_shannon,
          },
          // Technical ML fields
          edad_cacao_anios:    r.edad_cacao_anios,
          variedad_cacao:      r.variedad_cacao,
          sombra:              r.sombra,
          epoca_muestreo:      r.epoca_muestreo,
          textura_suelo:       r.textura_suelo,
          pH:                  r.ph,
          materia_organica_pct:  r.materia_organica_pct,
          fosforo_ppm:         r.fosforo_ppm,
          nitrogeno_pct:       r.nitrogeno_pct,
          potasio_cmol_kg:     r.potasio_cmol_kg,
          humedad_suelo_pct:   r.humedad_suelo_pct,
          temperatura_media_C: r.temperatura_media_c,
          precipitacion_mes_mm: r.precipitacion_mes_mm,
          fertilizacion_fosfatada: r.fertilizacion_fosfatada,
          uso_agroquimicos:    r.uso_agroquimicos,
          cobertura_vegetal:   r.cobertura_vegetal,
          esporas_HFMA_100g_suelo: r.esporas_hfma_100g_suelo,
          colonizacion_radicular_pct: r.colonizacion_radicular_pct,
          riqueza_morfotipos:  r.riqueza_morfotipos,
          indice_shannon:      r.indice_shannon,
        }
      }));

      res.set('X-Has-More', String(rows.length > 100)).json(predictions);
    } catch (error: any) {
      console.error('[DB] Error fetching predictions:', error.message);
      res.status(500).json({ error: 'No se pudo cargar el historial de predicciones.' });
    }
  });

  // ── GET /api/batches ───────────────────────────────────────────────────────
  app.get('/api/batches', accounts.authenticate, accounts.admin, async (_req, res) => {
    try {
      const { rows } = await db.query(
        `SELECT * FROM batches ORDER BY date DESC LIMIT 100`
      );
      const batches = rows.map((r) => ({
        batchId:      r.batch_id,
        date:         new Date(r.date).toLocaleDateString('es-ES', { month: 'short', day: 'numeric', year: 'numeric' }),
        samplesCount: r.samples_count,
        status:       r.status,
      }));
      res.json(batches);
    } catch (error: any) {
      console.error('[DB] Error fetching batches:', error.message);
      res.status(500).json({ error: 'No se pudieron cargar los lotes.' });
    }
  });

  // ── POST /api/predict (protegido) ─────────────────────────────────────────
  app.post('/api/predict', accounts.authenticate, accounts.limitPrediction, async (req, res) => {
    try {
      const { inputs: submitted } = req.body ?? {};
      const inputs = readPredictionInputs(submitted);
      const predictionId = randomUUID();
      if (!inputs) {
        return res.status(400).json({ error: 'Revisa los datos de la muestra.' });
      }
      const sampleId = inputs.id;
      const variety = inputs.crop.variedadPrincipal;

      // 1. Ejecutar predicción real de Python (con soporte de versión para reproducibilidad)
      // Ahora el Python devuelve también colonizationLevel y generaBreakdown (lógica movida aquí para eliminar duplicación con frontend)
      let realCategory = 'Media';
      let realConfidence = 0.95;
      let pythonResult: any = null;
      let usedModelVersion = 'v1.0-current';
      let colonizationLevel = 40.0;
      let breakDown = { glomus: 40, acaulospora: 35, gigaspora: 18, scutellospora: 7 };

      try {
        console.log('Ejecutando modelo RandomForest en Python...');
        pythonResult = await runPythonPrediction(inputs);
        if (pythonResult?.etiqueta) {
          realCategory = pythonResult.etiqueta;
          realConfidence = pythonResult.confianza;
          usedModelVersion = pythonResult.model_version || usedModelVersion;
          if (pythonResult.colonizationLevel) colonizationLevel = pythonResult.colonizationLevel;
          if (pythonResult.generaBreakdown) breakDown = pythonResult.generaBreakdown;
          console.log(`ML Result: ${pythonResult.clase_predicha} (${realCategory}), conf=${realConfidence}, version=${usedModelVersion}`);
        }
      } catch (mlErr: any) {
        if (onVercel) throw mlErr;
        console.error('Error Python ML, usando fallback:', mlErr.message);
      }

      // 2. Generar interpretación con Gemini
      let scientificInterpretation = '';
      let recommendations: string[] = [];
      const client = getGeminiClient();

      const operatorEmail = req.user!.email;
      const ownerId = req.user!.id;
      await logAudit('prediction_requested', operatorEmail, { sampleId, variety }, (req as any).ip);

      if (!client) {
        // Sin Gemini — guardar en BD y retornar con flag
        await savePredictionToDB({
          id: predictionId, sampleId, variety,
          colonizationLevel, abundanceCategory: realCategory,
          modelConfidence: Math.round(realConfidence * 100),
          breakDown, recommendations, scientificInterpretation,
          inputs, realConfidence,
          modelVersion: usedModelVersion,
          operatorEmail, ownerId, sessionHash: req.sessionHash,
        });
        await logAudit('prediction_saved', operatorEmail, { sampleId, modelVersion: usedModelVersion }, req.ip);
        return res.json({ predictionId, useFallback: true, realPrediction: pythonResult, modelVersion: usedModelVersion });
      }

      const prompt = `
      Eres un científico principal de la Unidad de Bioinformática Agrícola de Micorrizas AI.
      Por favor, genera una interpretación científica detallada y rigurosa en español para la muestra de Cacao (${inputs.crop.variedadPrincipal.toUpperCase()}).
      
      Métricas de Entrada:
      - Textura del suelo: ${inputs.soil.texturaSuelo}
      - pH: ${inputs.soil.pH}
      - Materia Orgánica: ${inputs.soil.materiaOrganica}%
      - Fósforo (P): ${inputs.soil.fosforo} ppm
      - Nitrógeno (N): ${inputs.soil.nitrogeno}%
      - Potasio (K): ${inputs.soil.potasio} cmol/kg
      - Humedad del suelo: ${inputs.environment.humedadSuelo}%
      - Temperatura Media: ${inputs.environment.temperaturaMedia}°C
      - Precipitación: ${inputs.environment.precipitacion} mm/mes
      - Uso de Agroquímicos: ${inputs.environment.usoAgroquimicos}
      - Cobertura Vegetal: ${inputs.environment.coberturaVegetal}
      - Sombra Regulada: ${inputs.crop.sombraRegulada}
      - Época de muestreo: ${inputs.crop.epocaMuestreo}
      
      Resultados del modelo RandomForestClassifier (Ensamble):
      - Tasa de Colonización Micorrízica total: ${colonizationLevel}%
      - Categoría de abundancia fúngica: ${realCategory}

      Escribe un extracto académico de 2 párrafos en texto plano (sin markdown). Explica la simbiosis de micorrizas arbusculares en cacao, las implicaciones agronómicas y cómo influyen los factores fisicoquímicos del suelo en el cacao (Theobroma cacao). NO menciones nombres de géneros específicos de hongos (como Glomus, Acaulospora, etc.) ya que no se midieron de manera empírica en esta investigación.
      `;

      try {
        const response = await client.models.generateContent({
          model: 'gemini-3.5-flash',
          contents: prompt,
          config: {
            systemInstruction: 'Eres un bioinformático experto en micorrizas arbusculares en cacao (Theobroma cacao). Produce explicaciones rigurosas en español.',
            temperature: 0.7,
          },
        });
        scientificInterpretation = response.text || '';
      } catch (gemErr: any) {
        console.error('Error Gemini interpretation:', gemErr.message);
      }

      try {
        const recResponse = await client.models.generateContent({
          model: 'gemini-3.5-flash',
          contents: `Genera exactamente 3 recomendaciones agronómicas concisas (una línea c/u) para cacao con ${colonizationLevel}% colonización micorrízica, fósforo ${inputs.soil.fosforo} ppm, agroquímicos: ${inputs.environment.usoAgroquimicos}. Formato: JSON array ["rec1","rec2","rec3"]. Sin markdown.`,
          config: { responseMimeType: 'application/json' },
        });
        if (recResponse.text) recommendations = JSON.parse(recResponse.text.trim());
      } catch (recErr: any) {
        console.error('Error Gemini recommendations:', recErr.message);
      }

      // 3. Guardar predicción en PostgreSQL con gobernanza
      await savePredictionToDB({
        id: predictionId, sampleId, variety,
        colonizationLevel, abundanceCategory: realCategory,
        modelConfidence: Math.round(realConfidence * 100),
        breakDown, recommendations, scientificInterpretation,
        inputs, realConfidence,
        modelVersion: usedModelVersion,
        operatorEmail, ownerId, sessionHash: req.sessionHash,
      });
      await logAudit('prediction_saved', operatorEmail, { 
        sampleId, 
        modelVersion: usedModelVersion,
        category: realCategory 
      }, (req as any).ip);

      res.json({
        predictionId,
        useFallback: false,
        scientificInterpretation,
        recommendations,
        realPrediction: pythonResult,
        modelVersion: usedModelVersion,
      });

    } catch (error: any) {
      console.error('Error in /api/predict:', error);
      if (error.code === 'SESSION_REVOKED') return res.status(401).json({ error: 'La sesión ya no está activa.' });
      res.status(500).json({ error: 'No se pudo guardar la predicción.' });
    }
  });

  // ── POST /api/update-dataset (protegido + auditoría) ──────────────────────
  app.post('/api/update-dataset', accounts.authenticate, accounts.admin, async (req, res) => {
    try {
      const { csvData } = req.body;
      if (typeof csvData !== 'string' || !csvData.trim()) {
        return res.status(400).json({ error: 'No CSV data provided' });
      }
      if (onVercel) {
        const result = await callHfma('train', {
          csvData,
          actorEmail: req.user?.email,
          ipAddress: clientAddress(req),
          sessionHash: req.sessionHash,
        });
        return res.json(result);
      }

      const datasetPath = path.join(process.cwd(), 'data', 'DatasetTransformado_HFMA_Cacao.csv');
      await fs.promises.mkdir(path.dirname(datasetPath), { recursive: true });
      await fs.promises.writeFile(datasetPath, csvData, 'utf-8');
      console.log('Nuevo dataset guardado. Iniciando reentrenamiento...');

      let stdoutData = '', stderrData = '';
      const runTraining = (cmd: string): Promise<number> => new Promise((resolve, reject) => {
        const proc = spawn(cmd, ['hfma_predictor.py']);
        proc.stdout.on('data', (d) => stdoutData += d.toString());
        proc.stderr.on('data', (d) => stderrData += d.toString());
        proc.on('close', (code) => resolve(code || 0));
        proc.on('error', reject);
      });

      let code = 1;
      try { code = await runTraining('python'); }
      catch { stdoutData = ''; stderrData = ''; code = await runTraining('python3'); }

      if (code !== 0) {
        return res.status(500).json({ error: 'Python training failed', message: stderrData });
      }

      const match = stdoutData.match(/Dataset:\s*(\d+)\s*muestras/i);
      const samplesCount = match ? parseInt(match[1], 10) : 151;

      // Extraer versión del nuevo modelo (mejora de reproducibilidad)
      const versionMatch = stdoutData.match(/Modelo guardado en versión:\s*(v[\d-]+[\w]*)/i);
      const newModelVersion = versionMatch ? versionMatch[1] : `v${new Date().toISOString().slice(0,10)}`;

      // Guardar lote en PostgreSQL
      const batchId = `B-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
      await db.query(
        `INSERT INTO batches (batch_id, date, samples_count, status) VALUES ($1, NOW(), $2, 'Processed')`,
        [batchId, samplesCount]
      );

      await logAudit('dataset_upload_retrain', (req as any).user?.email, { 
        batchId, 
        samplesCount, 
        newModelVersion 
      }, (req as any).ip);

      res.json({ 
        success: true, 
        message: 'Dataset actualizado y modelo reentrenado con éxito', 
        samplesCount, 
        batchId, 
        newModelVersion,
        metrics: stdoutData 
      });
    } catch (error: any) {
      console.error('Error updating dataset:', error);
      res.status(500).json({ error: 'No se pudo reentrenar el modelo con este dataset.' });
    }
  });

  // ── GET /api/health ───────────────────────────────────────────────────────
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  // ── GET /api/model-info (reproducibilidad) ────────────────────────────────
  app.get('/api/model-info', accounts.authenticate, accounts.admin, async (_req, res) => {
    try {
      const currentModel = onVercel
        ? (await db.query('SELECT version FROM hfma_models ORDER BY created_at DESC, version DESC LIMIT 1')).rows[0]?.version
        : undefined;
      const currentMeta = {
        currentModel: currentModel || 'data/hfma_model.joblib',
        note: onVercel ? 'Los modelos reentrenados se conservan en Neon.' : 'Los modelos reentrenados se guardan en /models/.',
        features: 20,
        classes: ['Baja', 'Media', 'Alta']
      };
      res.json(currentMeta);
    } catch (e) {
      res.json({ currentModel: 'data/hfma_model.joblib' });
    }
  });

  // ── GET /api/feature-importances (mejora del modelo - desde metadata) ───────
  app.get('/api/feature-importances', accounts.authenticate, accounts.admin, async (_req, res) => {
    try {
      if (onVercel) {
        const { rows } = await db.query(`
          SELECT metadata->'feature_importances' AS importances
          FROM hfma_models ORDER BY created_at DESC, version DESC LIMIT 1
        `);
        const importances = rows[0]?.importances as Record<string, number> | undefined;
        if (importances) {
          const topFeatures = Object.entries(importances)
            .sort(([, first], [, second]) => second - first)
            .map(([name, importance]) => ({ name, importance }));
          return res.json({ topFeatures });
        }
      }
      res.json({
        note: 'Valores ilustrativos para el modelo inicial.',
        topFeatures: [
          { name: 'pHLOG', importance: 0.34 },
          { name: 'fosforo_ppmLOG', importance: 0.28 },
          { name: 'materia_organica_pctLOG', importance: 0.19 },
          { name: 'nitrogeno_pct', importance: 0.11 },
        ]
      });
    } catch (e) {
      res.json({ topFeatures: [] });
    }
  });

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Ruta de API no encontrada' }));
  const handleError: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.type === 'entity.too.large') return res.status(413).json({ error: 'La solicitud es demasiado grande.' });
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'El JSON de la solicitud es inválido.' });
    console.error('[API] Error:', error.code || error.name);
    res.status(500).json({ error: 'Ocurrió un error en el servidor.' });
  };
  app.use(handleError);
  return app;
}

// ── Helper: Auditoría para gobernanza ──────────────────────────────────────
async function logAudit(action: string, actorEmail: string | null, details: any = {}, ip: string = 'unknown') {
  try {
    await db.query(
      `INSERT INTO audit_logs (action, actor_email, details, ip_address) VALUES ($1, $2, $3, $4)`,
      [action, actorEmail, JSON.stringify(details), ip]
    );
  } catch (e: any) {
    console.warn('[AUDIT] Failed to log:', e.message);
  }
}

// ── Helper: guardar predicción en PostgreSQL ──────────────────────────────────────
async function savePredictionToDB(data: any) {
  const {
    id, sampleId, variety, colonizationLevel, abundanceCategory,
    modelConfidence, breakDown, recommendations, scientificInterpretation, inputs,
    modelVersion = 'v1.0-current',
    operatorEmail, ownerId, sessionHash,
  } = data;
  try {
    const result = await db.query(
      `INSERT INTO predictions (
        id, sample_id, date, variety,
        colonization_level, abundance_category, model_confidence,
        glomus_pct, acaulospora_pct, gigaspora_pct, scutellospora_pct,
        recommendations, scientific_interpretation,
        edad_cacao_anios, variedad_cacao, sombra, epoca_muestreo, textura_suelo,
        ph, materia_organica_pct, fosforo_ppm, nitrogeno_pct, potasio_cmol_kg,
        humedad_suelo_pct, temperatura_media_c, precipitacion_mes_mm,
        fertilizacion_fosfatada, uso_agroquimicos, cobertura_vegetal,
        esporas_hfma_100g_suelo, colonizacion_radicular_pct, riqueza_morfotipos, indice_shannon,
        model_version, operator_email, owner_id, submitted_inputs
      ) SELECT
        $1, $2, NOW(), $3,
        $4, $5, $6,
        $7, $8, $9, $10,
        $11, $12,
        $13, $14, $15, $16, $17,
        $18, $19, $20, $21, $22,
        $23, $24, $25,
        $26, $27, $28,
        $29, $30, $31, $32,
        $33, $34, u.id, $35
      FROM users u JOIN user_sessions s ON s.user_id = u.id
      WHERE u.id = $36 AND u.status = 'active' AND s.token_hash = $37
        AND s.expires_at > clock_timestamp()
      FOR SHARE OF u, s`,
      [
        id, sampleId, variety,
        colonizationLevel, abundanceCategory, modelConfidence,
        breakDown.glomus, breakDown.acaulospora, breakDown.gigaspora, breakDown.scutellospora,
        JSON.stringify(recommendations), scientificInterpretation,
        inputs.edad_cacao_anios, inputs.variedad_cacao, inputs.sombra, inputs.epoca_muestreo, inputs.textura_suelo,
        inputs.pH, inputs.materia_organica_pct, inputs.fosforo_ppm, inputs.nitrogeno_pct, inputs.potasio_cmol_kg,
        inputs.humedad_suelo_pct, inputs.temperatura_media_C, inputs.precipitacion_mes_mm,
        inputs.fertilizacion_fosfatada, inputs.uso_agroquimicos, inputs.cobertura_vegetal,
        inputs.esporas_HFMA_100g_suelo, inputs.colonizacion_radicular_pct, inputs.riqueza_morfotipos, inputs.indice_shannon,
        modelVersion, operatorEmail, JSON.stringify(inputs), ownerId, sessionHash,
      ]
    );
    if (!result.rowCount) throw Object.assign(new Error('Sesión revocada'), { code: 'SESSION_REVOKED' });
  } catch (dbErr: any) {
    console.error('[DB] Error saving prediction:', dbErr.message);
    throw dbErr;
  }
}
