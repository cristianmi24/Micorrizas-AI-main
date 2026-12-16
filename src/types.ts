/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface SoilProperties {
  texturaSuelo: string; // 'Franco' | 'Franco arcilloso' | 'Arcilloso' | 'Arenoso franco' | 'Franco arenoso'
  pH: number;
  materiaOrganica: number; // %
  fosforo: number; // ppm
  nitrogeno: number; // %
  potasio: number; // cmol/kg
}

export interface EnvironmentalFactors {
  humedadSuelo: number; // %
  temperaturaMedia: number; // °C
  precipitacion: number; // mm/mes
  fertilizacionFosfatada: string; // 'Baja' | 'Media' | 'Alta'
  usoAgroquimicos: string; // 'Bajo' | 'Medio' | 'Alto'
  coberturaVegetal: string; // 'Cobertura permanente' | 'Cobertura parcial' | 'Sin cobertura'
}

export interface CropInfo {
  edadCultivo: number; // años
  variedadPrincipal: string; // 'CCN-51' | 'ICS-95' | 'TSH-565' | 'Clon regional' | 'Criollo regional'
  epocaMuestreo: string; // 'Seca' | 'Lluviosa' | 'Transición'
  sombraRegulada: string; // 'Baja' | 'Media' | 'Alta'
}

export interface BaselineMetrics {
  esporas100g?: number;
  colonizacion?: number; // %
  riquezaMorfotipos?: number;
  indiceShannon?: number;
}

export interface PredictionRequest {
  id: string; // e.g. MC-2026-001
  soil: SoilProperties;
  environment: EnvironmentalFactors;
  crop: CropInfo;
  baseline?: BaselineMetrics;
  date: string;

  // Dataset Technical Keys requested for ML integration
  edad_cacao_anios?: number;
  variedad_cacao?: string;
  sombra?: string;
  epoca_muestreo?: string;
  textura_suelo?: string;
  pH?: number;
  materia_organica_pct?: number;
  fosforo_ppm?: number;
  nitrogeno_pct?: number;
  potasio_cmol_kg?: number;
  humedad_suelo_pct?: number;
  temperatura_media_C?: number;
  precipitacion_mes_mm?: number;
  fertilizacion_fosfatada?: string;
  uso_agroquimicos?: string;
  cobertura_vegetal?: string;
  esporas_HFMA_100g_suelo?: number;
  colonizacion_radicular_pct?: number;
  riqueza_morfotipos?: number;
  indice_shannon?: number;
}

export interface GeneraProbability {
  glomus: number;
  acaulospora: number;
  gigaspora: number;
  scutellospora: number;
}

export interface PredictionResult {
  id: string;
  sampleId: string;
  date: string;
  variety: string;
  colonizationLevel: number; // e.g. 87%
  abundanceCategory: string; // 'Alta' | 'Media' | 'Baja'
  modelConfidence: number; // e.g. 94%
  generaBreakdown: GeneraProbability;
  recommendations: string[];
  scientificInterpretation: string;
  inputs: PredictionRequest;
  modelVersion?: string; // Para trazabilidad y reproducibilidad
  ownerId?: number | null;
  operatorEmail?: string | null;
}

export interface SessionUser {
  id: number;
  name: string;
  email: string;
  role: 'user' | 'admin';
}

export interface ManagedUser extends SessionUser {
  status: 'active' | 'inactive' | 'suspended' | 'deleted';
  createdAt: string;
  lastLoginAt: string | null;
  deletedAt: string | null;
  predictionCount: number;
}

export interface SoilSampleUpload {
  batchId: string;
  date: string;
  samplesCount: number;
  status: 'Processed' | 'Review Needed';
}
