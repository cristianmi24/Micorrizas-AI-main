import { PredictionRequest, PredictionResult, SoilSampleUpload } from './types';

// Sin datos mock iniciales — los datos vienen de MySQL vía API
export const INITIAL_PREDICTIONS: PredictionResult[] = [];
export const INITIAL_UPLOADS: SoilSampleUpload[] = [];

// ── API helpers: obtener datos reales del backend ────────────────────────────
export async function fetchPredictions(): Promise<PredictionResult[]> {
  try {
    const res = await fetch('/api/predictions');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (e) {
    console.error('Error fetching predictions from API:', e);
    return [];
  }
}

export async function fetchBatches(): Promise<SoilSampleUpload[]> {
  try {
    const res = await fetch('/api/batches');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (e) {
    console.error('Error fetching batches from API:', e);
    return [];
  }
}

// Mantener por retrocompatibilidad (ya no necesario, pero no rompe nada)
export function loadPredictions(): PredictionResult[] { return []; }
export function savePredictions(_list: PredictionResult[]) { /* no-op: ahora usa MySQL */ }
export function loadUploads(): SoilSampleUpload[] { return []; }
export function saveUploads(_list: SoilSampleUpload[]) { /* no-op: ahora usa MySQL */ }



/**
 * Authentic soil-science biological model formulas:
 * Estimates the Mycorrhizal colonization based on real botanical/soil interactions:
 * - pH: optimum between 5.5 and 7.0 (+15%). Acidic (<5) or alkaline (>8) reduces.
 * - Phosphorus (P): HIGH phosphorus actually reduces mycorrhizal colonization as plants suppress signals! (realistic biological factor). Optimum at 10-15 ppm. Above 35 ppm lowers it by up to 25%.
 * - Organic matter: Higher OM supports fungal spores (+10%).
 * - Moisture: Optimum 45% - 65%. Dry or swampy environments stifle colonization.
 * - Cover crops (coberturaVegetal): Tightly paired with mycorrhizal connectivity (+8%).
 * - Agrochemicals (usoAgroquimicos): Drastically decreases colonization (-15%) and reduces confidence.
 * - Crops with shade cover (sombraRegulada): Promotes fungi (+5%).
 */
export function simulatePrediction(inputs: PredictionRequest): PredictionResult {
  const soil = inputs.soil;
  const env = inputs.environment;
  const crop = inputs.crop;

  // 1. Base rate depending on texture
  let baseRate = 35.0;
  const tNorm = (soil.texturaSuelo || '').toLowerCase();
  if (tNorm.includes('franco') && !tNorm.includes('arcilloso') && !tNorm.includes('arenoso')) baseRate = 42.0;
  else if (tNorm.includes('arcilloso') && tNorm.includes('franco')) baseRate = 38.0;
  else if (tNorm.includes('arenoso') && tNorm.includes('franco')) baseRate = 33.0;
  else if (tNorm.includes('arenoso')) baseRate = 30.0;
  else baseRate = 28.0; // Arcilloso

  // 2. pH factor effect (bell curve around pH 6.2)
  let phFactor = 0;
  const phDiff = Math.abs(soil.pH - 6.2);
  if (phDiff < 0.5) phFactor = 8;
  else if (phDiff < 1.2) phFactor = 3;
  else phFactor = -10;

  // 3. Phosphorus inhibitor effect
  let pFactor = 0;
  if (soil.fosforo < 15.0) {
    pFactor = 5; // Stimulates symbiosis!
  } else if (soil.fosforo >= 15.0 && soil.fosforo < 25.0) {
    pFactor = 0;
  } else if (soil.fosforo >= 25.0 && soil.fosforo < 40.0) {
    pFactor = -8;
  } else {
    pFactor = -18; // Biological inhibitor (high phosphate)
  }

  // 4. Organic Matter support
  const omFactor = Math.min((soil.materiaOrganica - 2.5) * 3, 10);

  // 5. Environmental parameters factors (Moisture optimum 55%)
  let envFactor = 0;
  const moistureDiff = Math.abs(env.humedadSuelo - 55);
  if (moistureDiff < 10) envFactor += 5;
  else if (moistureDiff > 25) envFactor -= 8;

  // Cobertura vegetal
  const covNorm = (env.coberturaVegetal || '').toLowerCase();
  if (covNorm.includes('permanente')) envFactor += 8;
  else if (covNorm.includes('parcial')) envFactor += 4;
  else envFactor -= 5; // Sin cobertura

  // Fertilización fosfatada
  const fertNorm = (env.fertilizacionFosfatada || '').toLowerCase();
  if (fertNorm.includes('alta')) envFactor -= 10;
  else if (fertNorm.includes('media')) envFactor -= 4;

  // Uso de agroquímicos
  const agroNorm = (env.usoAgroquimicos || '').toLowerCase();
  if (agroNorm.includes('alto') || agroNorm.includes('medio') && !agroNorm.includes('bajo')) {
    if (agroNorm.includes('alto')) envFactor -= 15;
    else envFactor -= 7;
  }

  // 6. Crop info factors
  let cropFactor = 0;
  const shadeNorm = (crop.sombraRegulada || '').toLowerCase();
  if (shadeNorm.includes('alta')) cropFactor += 8;
  else if (shadeNorm.includes('media')) cropFactor += 4;
  else cropFactor -= 4;

  const epNorm = (crop.epocaMuestreo || '').toLowerCase();
  if (epNorm.includes('lluviosa')) cropFactor += 2;
  else if (epNorm.includes('seca')) cropFactor -= 4;

  // Calculate final percentage
  let colonization = baseRate + phFactor + pFactor + omFactor + envFactor + cropFactor;
  colonization = parseFloat(Math.max(8.0, Math.min(95.0, colonization)).toFixed(1));

  // Determine Categorization
  let abundanceCategory = 'Media';
  if (colonization > 45.0) abundanceCategory = 'Alta';
  else if (colonization < 25.0) abundanceCategory = 'Baja';

  // 7. Spore distribution (Genera Breakdown)
  let glomosShare = 40.0;
  let acaulosporaShare = 35.0;
  let gigasporaShare = 18.0;
  let scutellosporaShare = 7.0;

  if (soil.pH < 5.2) {
    // Acidity favors Acaulospora
    acaulosporaShare += 15.0;
    glomosShare -= 12.0;
  } else if (soil.pH > 6.5) {
    // Neutral-alkaline favors Glomus
    glomosShare += 15.0;
    acaulosporaShare -= 12.0;
  }

  const tNormStr = (soil.texturaSuelo || '').toLowerCase();
  if (tNormStr.includes('arenoso')) {
    gigasporaShare += 7.0;
    scutellosporaShare += 3.0;
    glomosShare -= 10.0;
  }

  const agroShareNorm = (env.usoAgroquimicos || '').toLowerCase();
  if (agroShareNorm.includes('alto') || agroShareNorm.includes('medio')) {
    acaulosporaShare += 10.0; // More resilient to disturbance
    glomosShare -= 10.0;
  }

  // Normalize shares to sum to 100%
  const totalShare = glomosShare + acaulosporaShare + gigasporaShare + scutellosporaShare;
  const breakDown = {
    glomus: parseFloat(((glomosShare / totalShare) * 100).toFixed(1)),
    acaulospora: parseFloat(((acaulosporaShare / totalShare) * 100).toFixed(1)),
    gigaspora: parseFloat(((gigasporaShare / totalShare) * 100).toFixed(1)),
    scutellospora: parseFloat(((scutellosporaShare / totalShare) * 100).toFixed(1))
  };

  // Adjust model confidence: high disturbance/inputs reduce confidence
  let confidence = 96;
  const agroConfNorm = (env.usoAgroquimicos || '').toLowerCase();
  if (agroConfNorm.includes('alto')) confidence -= 8;
  if (soil.pH < 4.5 || soil.pH > 8.0) confidence -= 4;
  confidence = Math.max(82, Math.min(99, confidence));

  // 8. Generate recommendations and interpretation
  const details = getAgronomicDetails(abundanceCategory);
  const recommendations = [...details.recommendations];

  // Merge input-specific alerts into recommendations
  if (soil.fosforo > 30 && abundanceCategory !== 'Alta') {
    recommendations.unshift('Alerta de Fósforo: Reduzca la fertilización química fosfatada de inmediato (los valores > 30 ppm inhiben la simbiosis).');
  }
  const agroRecNorm = (env.usoAgroquimicos || '').toLowerCase();
  if (agroRecNorm.includes('alto') && abundanceCategory === 'Baja') {
    recommendations.unshift('Alerta de Biocidas: Suspenda fungicidas de amplio espectro para posibilitar la recuperación fúngica.');
  }

  // 9. Structured Scientific Interpretation
  const varietyLabel = getVarietyLabel(crop.variedadPrincipal);
  const interpretationText = `El análisis deductivo mediante algoritmos predictivos indica una tasa de colonización micorrízica arbuscular (HMA) de ${colonization}%, lo cual clasifica el lote en un nivel de abundancia "${abundanceCategory.toUpperCase()}". 

Según los parámetros bio-químicos ingresados, el diagnóstico biológico determina un "${details.diagnosis}". El objetivo agronómico inmediato bajo este estrato es "${details.objective}".

Ecológicamente, ${
    abundanceCategory === 'Baja'
      ? 'este nivel sugiere un suelo con baja colonización radicular, pocas esporas o baja diversidad micorrízica. En cacao, esto suele relacionarse con suelos degradados, fertilización fosfatada excesiva, baja materia orgánica o uso intensivo de agroquímicos. Por lo tanto, se priorizan prácticas correctivas y la reconstrucción activa del nicho rizosférico.'
      : abundanceCategory === 'Media'
        ? 'esto indica que la simbiosis está presente, pero todavía puede verse afectada por fluctuaciones del manejo o del ambiente. En cacao, una fertilización orgánica o integrada puede mejorar el crecimiento y la disponibilidad de nutrientes sin romper completamente el equilibrio biológico, transitando de una micorriza presente hacia una altamente eficiente.'
        : 'este nivel sugiere un sistema con alta funcionalidad biológica, donde la planta probablemente obtiene un excelente beneficio simbiótico. Investigaciones recientes señalan que estas condiciones de conservación del equilibrio favorecen el microbioma y protegen los cultivares de cacao de estresores de sequía y fitopatógenos del suelo de forma natural.'
  }

${details.agronomicSense}

La recomendación se asigna según el nivel de abundancia predicho de HFMA. Cuando la abundancia es baja, se priorizan prácticas de recuperación biológica del suelo; cuando es media, se recomiendan ajustes de manejo para mejorar la eficiencia simbiótica; y cuando es alta, se enfocan medidas de conservación del sistema. Esta estrategia se basa en evidencia sobre la influencia del fósforo, la materia orgánica, la fertilización y las condiciones fisicoquímicas del suelo sobre la colonización micorrízica en cacao.`;

  return {
    id: `res-${Date.now().toString().slice(-4)}`,
    sampleId: inputs.id,
    date: formatDateToShort(inputs.date),
    variety: varietyLabel,
    colonizationLevel: colonization,
    abundanceCategory,
    modelConfidence: confidence,
    generaBreakdown: breakDown,
    recommendations,
    scientificInterpretation: interpretationText,
    inputs
  };
}

export interface AgronomicLevelDetails {
  category: string;
  diagnosis: string;
  objective: string;
  type: string;
  description: string;
  recommendations: string[];
  agronomicSense: string;
}

export function getAgronomicDetails(category: string): AgronomicLevelDetails {
  const norm = category.toLowerCase();
  if (norm.includes('baja')) {
    return {
      category: 'Baja',
      diagnosis: 'Suelo con actividad micorrízica limitada o perturbada.',
      objective: 'Recuperar la biología del suelo.',
      type: 'Correctiva',
      description: 'Suelo con baja colonización radicular, pocas esporas o baja diversidad micorrízica. Suele relacionarse con suelos degradados o fertilización química excesiva.',
      recommendations: [
        'Reducir el uso de agroquímicos de amplio espectro (herbicidas, fungicidas sistémicos).',
        'Disminuir o ajustar la fertilización fosfatada según análisis de suelo específico.',
        'Incorporar abonos orgánicos estables: compost, gallinaza tratada o mulching.',
        'Mejorar la cobertura vegetal viva y sombra regulada para estabilizar la humedad del suelo.',
        'Evitar la compactación mecánica de rodadura y el estrés hídrico prolongado.'
      ],
      agronomicSense: 'En este nivel, la prioridad es reconstructiva: reconstruir la idoneidad del hábitat biológico para que la red de micorrizas nativas vuelva a colonizar las raicillas del cacao.'
    };
  } else if (norm.includes('alta')) {
    return {
      category: 'Alta',
      diagnosis: 'Suelo biológicamente activo, con buena colonización y diversidad.',
      objective: 'Conservar el equilibrio simbiótico actual.',
      type: 'Conservación',
      description: 'Sistema altamente funcional donde la planta obtiene un soporte simbiótico ideal para la captación hídrica y de nutrientes inmóviles.',
      recommendations: [
        'Mantener el manejo agroecológico actual si el rendimiento productivo se muestra estable.',
        'Evitar excesos futuros de fertilización con fósforo soluble.',
        'Reducir disturbios mecánicos y químicos innecesarios en la zona de goteo radicular.',
        'Conservar la cobertura vegetal herbácea activa, la sombra forestal y los aportes orgánicos anuales.',
        'Hacer seguimiento periódico de perfiles microbiológicos para salvaguardar la diversidad ante procesos de intensificación.'
      ],
      agronomicSense: 'En esta condición no se busca rehabilitar ni corregir, sino conservar la idoneidad natural del ecosistema microbiológico cacao-suelo.'
    };
  } else {
    return {
      category: 'Media',
      diagnosis: 'Sistema simbiótico funcional, pero vulnerable ante manejo químico intensivo.',
      objective: 'Estabilizar las poblaciones fúngicas y fortalecer la eficiencia de simbiosis.',
      type: 'Preventiva-mejorativa',
      description: 'Simbiosis activa pero sensible a fluctuaciones ambientales o agroquímicos industriales instalados en la finca.',
      recommendations: [
        'Mantener el aporte de materia orgánica al suelo de manera continua y planificada.',
        'Dosificar fertilización fosfatada de forma racional, basándose únicamente en análisis foliar o de suelo.',
        'Incrementar la cobertura vegetal noble o sembrar cultivos de servicio intercalados.',
        'Minimizar aplicaciones de fungicidas cúpricos o herbicidas de impacto rizosférico.',
        'Monitorear regularmente la humedad de suelo y evitar regadíos extremos o sequedad severa.'
      ],
      agronomicSense: 'El objetivo fundamental en este estrato intermedio es la potenciación: transitar de una micorriza meramente presente a una red de simbiosis altamente eficiente.'
    };
  }
}

// Subordinate helper functions
function getVarietyLabel(id: string): string {
  if (!id) return 'CCN-51';
  // Let's keep a fallback support or simply return the string itself as all selections are now clean labels
  if (id === 'ccn51') return 'CCN-51';
  if (id === 'ics95') return 'ICS-95';
  if (id === 'nacional') return 'Nacional';
  if (id === 'trinitario') return 'Trinitario';
  return id;
}

function formatDateToShort(dateStr: string): string {
  // input: YYYY-MM-DD -> output: Oct 24, 2023 or standard format
  if (!dateStr) return 'Oct 24, 2023';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  
  const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const year = parts[0];
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  
  if (monthIdx >= 0 && monthIdx < 12) {
    return `${months[monthIdx]} ${day}, ${year}`;
  }
  return dateStr;
}
