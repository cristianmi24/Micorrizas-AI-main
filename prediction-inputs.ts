import type { PredictionRequest } from './src/types.js';

const groups = {
  soil: {
    texturaSuelo: 'textura_suelo', pH: 'pH', materiaOrganica: 'materia_organica_pct',
    fosforo: 'fosforo_ppm', nitrogeno: 'nitrogeno_pct', potasio: 'potasio_cmol_kg',
  },
  environment: {
    humedadSuelo: 'humedad_suelo_pct', temperaturaMedia: 'temperatura_media_C',
    precipitacion: 'precipitacion_mes_mm', fertilizacionFosfatada: 'fertilizacion_fosfatada',
    usoAgroquimicos: 'uso_agroquimicos', coberturaVegetal: 'cobertura_vegetal',
  },
  crop: {
    edadCultivo: 'edad_cacao_anios', variedadPrincipal: 'variedad_cacao',
    epocaMuestreo: 'epoca_muestreo', sombraRegulada: 'sombra',
  },
  baseline: {
    esporas100g: 'esporas_HFMA_100g_suelo', colonizacion: 'colonizacion_radicular_pct',
    riquezaMorfotipos: 'riqueza_morfotipos', indiceShannon: 'indice_shannon',
  },
};
const textFields = new Map([
  ['texturaSuelo', 100], ['fertilizacionFosfatada', 20], ['usoAgroquimicos', 20],
  ['coberturaVegetal', 50], ['variedadPrincipal', 100], ['epocaMuestreo', 50], ['sombraRegulada', 20],
]);
const percentages = new Set(['materiaOrganica', 'nitrogeno', 'humedadSuelo', 'colonizacion']);

function validText(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max &&
    !/[\u0000-\u001f\u007f]/.test(value);
}

export function readPredictionInputs(input: any): PredictionRequest | null {
  if (!validText(input?.id, 50) || typeof input.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    return null;
  }
  const date = new Date(input.date);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== input.date) return null;

  const result: Record<string, unknown> = { id: input.id.trim(), date: input.date };
  for (const [group, fields] of Object.entries(groups)) {
    const values: Record<string, string | number> = {};
    for (const [field, technical] of Object.entries(fields)) {
      const value = input[group]?.[field];
      const maxLength = textFields.get(field);
      if (maxLength) {
        if (!validText(value, maxLength)) return null;
      } else {
        const max = field === 'pH' ? 14 : percentages.has(field) ? 100 : 1_000_000_000;
        if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > max ||
            (field === 'esporas100g' && !Number.isInteger(value))) return null;
      }
      const normalized = typeof value === 'string' ? value.trim() : value;
      values[field] = normalized;
      result[technical] = normalized;
    }
    result[group] = values;
  }
  return result as unknown as PredictionRequest;
}
