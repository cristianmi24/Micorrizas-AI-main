-- ============================================================
-- Schema de base de datos: Micorrizas AI
-- Compatible con MySQL 8.0+ (Railway o local)
-- Ejecutar dentro de la base de datos destino (ej: railway)
-- ============================================================

-- ── Tabla de lotes de datasets subidos ──────────────────────
CREATE TABLE IF NOT EXISTS batches (
  batch_id        VARCHAR(50) PRIMARY KEY,
  date            DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  samples_count   INT         NOT NULL DEFAULT 0,
  status          VARCHAR(20) NOT NULL DEFAULT 'Processed'
);

-- ── Tabla de predicciones del modelo ML ─────────────────────
CREATE TABLE IF NOT EXISTS predictions (
  id                        VARCHAR(50)  PRIMARY KEY,
  sample_id                 VARCHAR(50)  NOT NULL,
  date                      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  variety                   VARCHAR(100) NOT NULL,

  -- Resultados del modelo
  colonization_level        FLOAT        NOT NULL,
  abundance_category        VARCHAR(20)  NOT NULL,
  model_confidence          FLOAT        NOT NULL,

  -- Distribución de géneros fúngicos (%)
  glomus_pct                FLOAT        NOT NULL DEFAULT 0,
  acaulospora_pct           FLOAT        NOT NULL DEFAULT 0,
  gigaspora_pct             FLOAT        NOT NULL DEFAULT 0,
  scutellospora_pct         FLOAT        NOT NULL DEFAULT 0,

  -- Texto generado (Gemini o simulación)
  recommendations           TEXT,
  scientific_interpretation TEXT,

  -- Variables de entrada del formulario (para auditoría)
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

  -- Auditoría
  created_at                DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  model_version             VARCHAR(20)  DEFAULT 'v1.0',
  operator_email            VARCHAR(255),

  INDEX idx_date (date),
  INDEX idx_variety (variety),
  INDEX idx_abundance (abundance_category),
  INDEX idx_model_version (model_version)
);

-- Simple audit log for governance
CREATE TABLE IF NOT EXISTS audit_logs (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  timestamp     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  action        VARCHAR(50) NOT NULL,
  actor_email   VARCHAR(255),
  details       JSON,
  ip_address    VARCHAR(45)
);

-- ── Tabla de usuarios para autenticación segura ─────────────────────
CREATE TABLE IF NOT EXISTS users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  name          VARCHAR(100) NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
