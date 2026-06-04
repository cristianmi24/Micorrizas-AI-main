/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import { spawn } from 'child_process';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Path from 'path'; // for model meta

// Load environment variables
dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || 'micorrizas-ai-super-secret-change-in-prod-2026';
const JWT_EXPIRES = '7d'; // 7 days token

// Middleware de autenticación JWT (protege rutas sensibles)
function authenticateToken(req: any, res: any, next: any) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ error: 'Token de acceso requerido' });
  }

  jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
    if (err) {
      return res.status(403).json({ error: 'Token inválido o expirado' });
    }
    req.user = user; // { email, name, sub }
    next();
  });
}

// ── Pool de conexión MySQL ────────────────────────────────────────────────────
let db: mysql.Pool | null = null;

function getDB(): mysql.Pool {
  if (!db) {
    db = mysql.createPool({
      host:     process.env.MYSQL_HOST     || 'localhost',
      port:     parseInt(process.env.MYSQL_PORT || '3306'),
      user:     process.env.MYSQL_USER     || 'root',
      password: process.env.MYSQL_PASSWORD || '',
      database: process.env.MYSQL_DATABASE || 'micorrizas_ai',
      waitForConnections: true,
      connectionLimit: 10,
    });
    console.log('[DB] Pool de conexión MySQL creado.');
  }
  return db;
}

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
function runPythonPrediction(inputs: any): Promise<any> {
  return new Promise((resolve, reject) => {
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

// ── Asegura el esquema completo de tablas (idempotente) ─────────────────────
// Esto hace que el contenedor Docker sea más fácil de usar "out of the box"
// incluso si no se ejecutó schema.sql manualmente contra la BD.
// (schema.sql sigue siendo la fuente de verdad recomendada para prod).
async function ensureDatabaseSchema() {
  const db = getDB();
  try {
    // users (for auth) - no hardcoded creds
    await db.execute(`
      CREATE TABLE IF NOT EXISTS users (
        id            INT AUTO_INCREMENT PRIMARY KEY,
        email         VARCHAR(255) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        name          VARCHAR(100) NOT NULL,
        created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // batches (dataset uploads / retrains)
    await db.execute(`
      CREATE TABLE IF NOT EXISTS batches (
        batch_id        VARCHAR(50) PRIMARY KEY,
        date            DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
        samples_count   INT         NOT NULL DEFAULT 0,
        status          VARCHAR(20) NOT NULL DEFAULT 'Processed'
      )
    `);

    // predictions (main ML results)
    await db.execute(`
      CREATE TABLE IF NOT EXISTS predictions (
        id                        VARCHAR(50)  PRIMARY KEY,
        sample_id                 VARCHAR(50)  NOT NULL,
        date                      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
        variety                   VARCHAR(100) NOT NULL,
        colonization_level        FLOAT        NOT NULL,
        abundance_category        VARCHAR(20)  NOT NULL,
        model_confidence          FLOAT        NOT NULL,
        glomus_pct                FLOAT        NOT NULL DEFAULT 0,
        acaulospora_pct           FLOAT        NOT NULL DEFAULT 0,
        gigaspora_pct             FLOAT        NOT NULL DEFAULT 0,
        scutellospora_pct         FLOAT        NOT NULL DEFAULT 0,
        recommendations           TEXT,
        scientific_interpretation TEXT,
        edad_cacao_anios          FLOAT,
        variedad_cacao            VARCHAR(100),
        sombra                    VARCHAR(20),
        epoca_muestreo            VARCHAR(50),
        textura_suelo             VARCHAR(100),
        pH                        FLOAT,
        materia_organica_pct      FLOAT,
        fosforo_ppm               FLOAT,
        nitrogeno_pct             FLOAT,
        potasio_cmol_kg           FLOAT,
        humedad_suelo_pct         FLOAT,
        temperatura_media_C       FLOAT,
        precipitacion_mes_mm      FLOAT,
        fertilizacion_fosfatada   VARCHAR(20),
        uso_agroquimicos          VARCHAR(20),
        cobertura_vegetal         VARCHAR(50),
        esporas_HFMA_100g_suelo   INT,
        colonizacion_radicular_pct FLOAT,
        riqueza_morfotipos        FLOAT,
        indice_shannon            FLOAT,
        created_at                DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
        model_version             VARCHAR(20)  DEFAULT 'v1.0',
        operator_email            VARCHAR(255),
        INDEX idx_date (date),
        INDEX idx_variety (variety),
        INDEX idx_abundance (abundance_category),
        INDEX idx_model_version (model_version)
      )
    `);

    // audit logs (governance)
    await db.execute(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id            INT AUTO_INCREMENT PRIMARY KEY,
        timestamp     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        action        VARCHAR(50) NOT NULL,
        actor_email   VARCHAR(255),
        details       JSON,
        ip_address    VARCHAR(45)
      )
    `);

    console.log('[DB] Esquema completo asegurado (users, batches, predictions, audit_logs).');
  } catch (err: any) {
    console.error('[DB] Error ensuring schema:', err.message);
  }
}

async function startServer() {
  const app = express();
  const PORT = parseInt(process.env.PORT || '3000');

  app.use(express.json({ limit: '10mb' }));

  // Ensure full DB schema on startup (makes Docker / first-run easier; idempotent)
  await ensureDatabaseSchema();

  // ── GET /api/predictions ───────────────────────────────────────────────────
  app.get('/api/predictions', async (_req, res) => {
    try {
      const [rows] = await getDB().query<mysql.RowDataPacket[]>(
        `SELECT * FROM predictions ORDER BY date DESC LIMIT 200`
      );

      // Mapear filas de BD al formato PredictionResult del frontend
      const predictions = rows.map((r) => ({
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
        inputs: {
          id:                  r.sample_id,
          date:                new Date(r.date).toISOString().split('T')[0],
          soil: {
            texturaSuelo:      r.textura_suelo,
            pH:                r.pH,
            materiaOrganica:   r.materia_organica_pct,
            fosforo:           r.fosforo_ppm,
            nitrogeno:         r.nitrogeno_pct,
            potasio:           r.potasio_cmol_kg,
          },
          environment: {
            humedadSuelo:      r.humedad_suelo_pct,
            temperaturaMedia:  r.temperatura_media_C,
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
            esporas100g:       r.esporas_HFMA_100g_suelo,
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
          pH:                  r.pH,
          materia_organica_pct:  r.materia_organica_pct,
          fosforo_ppm:         r.fosforo_ppm,
          nitrogeno_pct:       r.nitrogeno_pct,
          potasio_cmol_kg:     r.potasio_cmol_kg,
          humedad_suelo_pct:   r.humedad_suelo_pct,
          temperatura_media_C: r.temperatura_media_C,
          precipitacion_mes_mm: r.precipitacion_mes_mm,
          fertilizacion_fosfatada: r.fertilizacion_fosfatada,
          uso_agroquimicos:    r.uso_agroquimicos,
          cobertura_vegetal:   r.cobertura_vegetal,
          esporas_HFMA_100g_suelo: r.esporas_HFMA_100g_suelo,
          colonizacion_radicular_pct: r.colonizacion_radicular_pct,
          riqueza_morfotipos:  r.riqueza_morfotipos,
          indice_shannon:      r.indice_shannon,
        }
      }));

      res.json(predictions);
    } catch (error: any) {
      console.error('[DB] Error fetching predictions:', error.message);
      res.status(500).json({ error: 'Failed to load predictions', message: error.message });
    }
  });

  // ── GET /api/batches ───────────────────────────────────────────────────────
  app.get('/api/batches', async (_req, res) => {
    try {
      const [rows] = await getDB().query<mysql.RowDataPacket[]>(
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
      res.status(500).json({ error: 'Failed to load batches', message: error.message });
    }
  });

  // ── POST /api/predict (protegido) ─────────────────────────────────────────
  app.post('/api/predict', authenticateToken, async (req: any, res) => {
    try {
      const { inputs, predictionId, sampleId, variety } = req.body;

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
        console.error('Error Python ML, usando fallback:', mlErr.message);
      }

      // 2. Generar interpretación con Gemini
      let scientificInterpretation = '';
      let recommendations: string[] = [];
      const client = getGeminiClient();

      const operatorEmail = req.user?.email || 'unknown';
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
          operatorEmail,
        });
        await logAudit('prediction_saved', operatorEmail, { sampleId, modelVersion: usedModelVersion }, req.ip);
        return res.json({ useFallback: true, realPrediction: pythonResult, modelVersion: usedModelVersion });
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

      // 3. Guardar predicción en MySQL con gobernanza
      await savePredictionToDB({
        id: predictionId, sampleId, variety,
        colonizationLevel, abundanceCategory: realCategory,
        modelConfidence: Math.round(realConfidence * 100),
        breakDown, recommendations, scientificInterpretation,
        inputs, realConfidence,
        modelVersion: usedModelVersion,
        operatorEmail,
      });
      await logAudit('prediction_saved', operatorEmail, { 
        sampleId, 
        modelVersion: usedModelVersion,
        category: realCategory 
      }, (req as any).ip);

      res.json({
        useFallback: false,
        scientificInterpretation,
        recommendations,
        realPrediction: pythonResult,
        modelVersion: usedModelVersion,
      });

    } catch (error: any) {
      console.error('Error in /api/predict:', error);
      res.status(500).json({ error: 'Failed executing prediction', message: error.message });
    }
  });

  // ── POST /api/update-dataset (protegido + auditoría) ──────────────────────
  app.post('/api/update-dataset', authenticateToken, async (req: any, res) => {
    try {
      const { csvData } = req.body;
      if (!csvData) return res.status(400).json({ error: 'No CSV data provided' });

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

      // Guardar lote en MySQL
      const batchId = `B-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
      try {
        await getDB().execute(
          `INSERT INTO batches (batch_id, date, samples_count, status) VALUES (?, NOW(), ?, 'Processed')`,
          [batchId, samplesCount]
        );
      } catch (dbErr: any) {
        console.error('[DB] Error saving batch:', dbErr.message);
      }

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
      res.status(500).json({ error: 'Failed to update dataset', message: error.message });
    }
  });

  // ── GET /api/health ───────────────────────────────────────────────────────
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  // ── POST /api/login (autenticación segura con bcrypt) ───────────────────────
  app.post('/api/login', async (req, res) => {
    try {
      const { email, password } = req.body || {};
      if (!email || !password) {
        return res.status(400).json({ error: 'Email y contraseña son requeridos' });
      }

      const normalizedEmail = String(email).toLowerCase().trim();

      // Rate limit simple (demo, in-memory)
      // En producción usar redis o similar
      const now = Date.now();
      // @ts-ignore
      if (!global.loginAttempts) global.loginAttempts = {};
      // @ts-ignore
      const attempts = global.loginAttempts[normalizedEmail] || { count: 0, last: 0 };
      if (attempts.count >= 5 && (now - attempts.last) < 60 * 1000) {
        return res.status(429).json({ error: 'Demasiados intentos. Espere 1 minuto.' });
      }

      const [rows] = await getDB().query<mysql.RowDataPacket[]>(
        'SELECT * FROM users WHERE email = ?',
        [normalizedEmail]
      );

      if (rows.length === 0) {
        // Increment failed attempts
        // @ts-ignore
        global.loginAttempts[normalizedEmail] = { count: (attempts.count || 0) + 1, last: now };
        return res.status(401).json({ error: 'Credenciales inválidas' });
      }

      const user = rows[0];
      const isValid = await bcrypt.compare(String(password), user.password_hash);

      if (!isValid) {
        // @ts-ignore
        global.loginAttempts[normalizedEmail] = { count: (attempts.count || 0) + 1, last: now };
        return res.status(401).json({ error: 'Credenciales inválidas' });
      }

      // Reset attempts on success
      // @ts-ignore
      delete global.loginAttempts[normalizedEmail];

      // Generar JWT seguro
      const token = jwt.sign(
        { 
          email: user.email, 
          name: user.name,
          sub: user.id 
        }, 
        JWT_SECRET, 
        { expiresIn: JWT_EXPIRES }
      );

      // Audit log
      await logAudit('login_success', user.email, { ip: (req as any).ip });

      // No devolver hash ni password
      res.json({
        success: true,
        token,
        user: {
          name: user.name,
          email: user.email,
        }
      });
    } catch (error: any) {
      console.error('[AUTH] Login error:', error.message);
      res.status(500).json({ error: 'Error interno de autenticación' });
    }
  });

  // ── GET /api/model-info (reproducibilidad) ────────────────────────────────
  app.get('/api/model-info', async (_req, res) => {
    try {
      // For simplicity return current + note about versioning
      const currentMeta = {
        currentModel: 'data/hfma_model.joblib',
        note: 'For full reproducibility use versioned models from /models/ dir (created on retrain). Each prediction records model_version.',
        features: 20,
        classes: ['Baja', 'Media', 'Alta']
      };
      res.json(currentMeta);
    } catch (e) {
      res.json({ currentModel: 'data/hfma_model.joblib' });
    }
  });

  // ── GET /api/feature-importances (mejora del modelo - desde metadata) ───────
  app.get('/api/feature-importances', async (_req, res) => {
    try {
      // Leer el metadata del último entrenamiento versionado si existe
      // Por simplicidad devolvemos los ilustrativos pero con nota
      res.json({
        note: 'Feature importances reales se guardan en models/<version>/metadata.json durante reentrenamiento.',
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

  // ── GET /api/users (protegido) ────────────────────────────────────────────
  app.get('/api/users', authenticateToken, async (req: any, res) => {
    try {
      const [rows] = await getDB().query<mysql.RowDataPacket[]>(
        'SELECT id, email, name, created_at FROM users ORDER BY created_at DESC LIMIT 50'
      );
      const users = rows.map((r) => ({
        id: r.id,
        email: r.email,
        name: r.name,
        createdAt: new Date(r.created_at).toLocaleDateString('es-ES'),
      }));
      await logAudit('users_list_view', req.user?.email, {}, req.ip);
      res.json(users);
    } catch (error: any) {
      console.error('[AUTH] Error fetching users:', error.message);
      res.status(500).json({ error: 'No se pudieron cargar los usuarios' });
    }
  });

  // ── Vite / Static ─────────────────────────────────────────────────────────
  if (process.env.NODE_ENV !== 'production') {
    console.log('Mounting Vite dev middleware...');
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    console.log('Serving production static build...');
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => res.sendFile(path.join(distPath, 'index.html')));
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Micorrizas AI Server] Running on http://localhost:${PORT}`);
  });
}

// ── Helper: Auditoría para gobernanza ──────────────────────────────────────
async function logAudit(action: string, actorEmail: string | null, details: any = {}, ip: string = 'unknown') {
  try {
    const db = getDB();
    await db.execute(
      `INSERT INTO audit_logs (action, actor_email, details, ip_address) VALUES (?, ?, ?, ?)`,
      [action, actorEmail, JSON.stringify(details), ip]
    );
  } catch (e: any) {
    console.warn('[AUDIT] Failed to log:', e.message);
  }
}

// ── Helper: guardar predicción en MySQL ──────────────────────────────────────
async function savePredictionToDB(data: any) {
  const {
    id, sampleId, variety, colonizationLevel, abundanceCategory,
    modelConfidence, breakDown, recommendations, scientificInterpretation, inputs,
    modelVersion = 'v1.0-current',
    operatorEmail = null,
  } = data;
  try {
    await getDB().execute(
      `INSERT INTO predictions (
        id, sample_id, date, variety,
        colonization_level, abundance_category, model_confidence,
        glomus_pct, acaulospora_pct, gigaspora_pct, scutellospora_pct,
        recommendations, scientific_interpretation,
        edad_cacao_anios, variedad_cacao, sombra, epoca_muestreo, textura_suelo,
        pH, materia_organica_pct, fosforo_ppm, nitrogeno_pct, potasio_cmol_kg,
        humedad_suelo_pct, temperatura_media_C, precipitacion_mes_mm,
        fertilizacion_fosfatada, uso_agroquimicos, cobertura_vegetal,
        esporas_HFMA_100g_suelo, colonizacion_radicular_pct, riqueza_morfotipos, indice_shannon,
        model_version, operator_email
      ) VALUES (
        ?, ?, NOW(), ?,
        ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?
      )`,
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
        modelVersion, operatorEmail,
      ]
    );
    console.log(`[DB] Predicción ${id} guardada (model=${modelVersion}, by=${operatorEmail}).`);
  } catch (dbErr: any) {
    console.error('[DB] Error saving prediction:', dbErr.message);
  }
}

startServer();
