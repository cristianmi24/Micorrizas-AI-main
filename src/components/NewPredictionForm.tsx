/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { 
  MapPin, 
  Trash2, 
  Cpu, 
  CheckSquare, 
  Sparkles, 
  Sun, 
  Sprout, 
  Info,
  Layers,
  Thermometer,
  CloudRain,
  Compass,
  Database
} from 'lucide-react';
import { PredictionRequest } from '../types';
import PredictionNavigation from './PredictionNavigation';

interface NewPredictionFormProps {
  onSubmit: (inputs: PredictionRequest) => void;
  isLoading: boolean;
  onBack: () => void;
}

const predictionShortcuts = [
  { id: 'prediction-soil', label: 'Suelo' },
  { id: 'prediction-weather', label: 'Clima' },
  { id: 'prediction-management', label: 'Manejo' },
  { id: 'prediction-crop', label: 'Cultivo' },
  { id: 'prediction-biology', label: 'Biología' },
  { id: 'prediction-submit', label: 'Predecir' },
];

export default function NewPredictionForm({ onSubmit, isLoading, onBack }: NewPredictionFormProps) {
  // Controlled fields state
  const [texturaSuelo, setTexturaSuelo] = useState<string>('');
  const [pH, setPH] = useState<string>('');
  const [materiaOrganica, setMateriaOrganica] = useState<string>('');
  const [fosforo, setFosforo] = useState<string>('');
  const [nitrogeno, setNitrogeno] = useState<string>('');
  const [potasio, setPotasio] = useState<string>('');

  const [humedadSuelo, setHumedadSuelo] = useState<string>('');
  const [temperaturaMedia, setTemperaturaMedia] = useState<string>('');
  const [precipitacion, setPrecipitacion] = useState<string>('');
  const [fertilizacionFosfatada, setFertilizacionFosfatada] = useState<string>('');
  const [usoAgroquimicos, setUsoAgroquimicos] = useState<string>('');
  const [coberturaVegetal, setCoberturaVegetal] = useState<string>('');

  const [edadCultivo, setEdadCultivo] = useState<string>('');
  const [variedadPrincipal, setVariedadPrincipal] = useState<string>('');
  const [epocaMuestreo, setEpocaMuestreo] = useState<string>('');
  const [sombraRegulada, setSombraRegulada] = useState<string>('');

  // Mandatory baseline metrics
  const [esporas100g, setEsporas100g] = useState<string>('');
  const [colonizacion, setColonizacion] = useState<string>('');
  const [riquezaMorfotipos, setRiquezaMorfotipos] = useState<string>('');
  const [indiceShannon, setIndiceShannon] = useState<string>('');

  const [error, setError] = useState<{ field: string; message: string } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    formRef.current?.querySelector('select')?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!error) return;
    const field = formRef.current?.elements.namedItem(error.field);
    if (field instanceof HTMLElement) field.focus();
  }, [error]);

  const fieldErrorProps = (field: string) => error?.field === field
    ? { 'aria-invalid': true as const, 'aria-describedby': 'prediction-form-error' }
    : {};

  const handleFieldNavigation = (event: React.KeyboardEvent<HTMLFormElement>) => {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing ||
        event.altKey || event.ctrlKey || event.metaKey ||
        !(event.target instanceof HTMLInputElement)) return;

    event.preventDefault();
    const form: HTMLFormElement = event.currentTarget;
    const fields = Array.from(form.querySelectorAll<HTMLElement>(
      'input:not(:disabled), select:not(:disabled), button[type="submit"]:not(:disabled)',
    ));
    const next = fields.indexOf(event.target) + (event.shiftKey ? -1 : 1);
    fields[next]?.focus();
  };

  const handleFloatInput = (value: string, setter: (val: string) => void) => {
    const converted = value.replace(/\./g, ',');
    const filtered = converted.replace(/[^0-9,]/g, '');
    const parts = filtered.split(',');
    if (parts.length > 2) {
      setter(parts[0] + ',' + parts.slice(1).join(''));
    } else {
      setter(filtered);
    }
  };

  const handleIntegerInput = (value: string, setter: (val: string) => void) => {
    const filtered = value.replace(/[^0-9]/g, '');
    setter(filtered);
  };

  const handleReset = () => {
    setTexturaSuelo('');
    setPH('');
    setMateriaOrganica('');
    setFosforo('');
    setNitrogeno('');
    setPotasio('');
    setHumedadSuelo('');
    setTemperaturaMedia('');
    setPrecipitacion('');
    setFertilizacionFosfatada('');
    setUsoAgroquimicos('');
    setCoberturaVegetal('');
    setEdadCultivo('');
    setVariedadPrincipal('');
    setEpocaMuestreo('');
    setSombraRegulada('');
    setEsporas100g('');
    setColonizacion('');
    setRiquezaMorfotipos('');
    setIndiceShannon('');
    setError(null);
    formRef.current?.querySelector('select')?.focus();
  };

  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isLoading) return;
    setError(null);

    // Form inputs validation guards
    if (!texturaSuelo) { setError({ field: 'textura_suelo', message: 'Debe seleccionar la "Textura del Suelo" (textura_suelo).' }); return; }
    
    const phNormalized = pH.trim().replace(',', '.');
    if (!pH.trim()) { setError({ field: 'pH', message: 'Falta el "Nivel de pH" (pH). Es requerido.' }); return; }
    if (isNaN(Number(phNormalized))) { setError({ field: 'pH', message: 'El "Nivel de pH" debe ser un número válido (ej: 5,65).' }); return; }
    const phVal = parseFloat(phNormalized);
    if (phVal < 3.0 || phVal > 9.0) { setError({ field: 'pH', message: 'El "Nivel de pH" debe estar en el rango típico de 3.0 a 9.0.' }); return; }
    
    const moNormalized = materiaOrganica.trim().replace(',', '.');
    if (!materiaOrganica.trim()) { setError({ field: 'materia_organica_pct', message: 'Falta el porcentaje de "Materia Orgánica" (materia_organica_pct).' }); return; }
    if (isNaN(Number(moNormalized))) { setError({ field: 'materia_organica_pct', message: 'La "Materia Orgánica" debe ser un valor numérico.' }); return; }
    const moVal = parseFloat(moNormalized);
    
    const fosforoNormalized = fosforo.trim().replace(',', '.');
    if (!fosforo.trim()) { setError({ field: 'fosforo_ppm', message: 'Falta el nivel de "Fósforo" (fosforo_ppm).' }); return; }
    if (isNaN(Number(fosforoNormalized))) { setError({ field: 'fosforo_ppm', message: 'El "Fósforo" debe ser un valor numérico.' }); return; }
    const fosforoVal = parseFloat(fosforoNormalized);
    
    const nitrogenoNormalized = nitrogeno.trim().replace(',', '.');
    if (!nitrogeno.trim()) { setError({ field: 'nitrogeno_pct', message: 'Falta el porcentaje de "Nitrógeno" (nitrogeno_pct).' }); return; }
    if (isNaN(Number(nitrogenoNormalized))) { setError({ field: 'nitrogeno_pct', message: 'El "Nitrógeno" debe ser un valor numérico.' }); return; }
    const nitrogenoVal = parseFloat(nitrogenoNormalized);
    
    const potasioNormalized = potasio.trim().replace(',', '.');
    if (!potasio.trim()) { setError({ field: 'potasio_cmol_kg', message: 'Falta el nivel de "Potasio" (potasio_cmol_kg).' }); return; }
    if (isNaN(Number(potasioNormalized))) { setError({ field: 'potasio_cmol_kg', message: 'El "Potasio" debe ser un valor numérico.' }); return; }
    const potasioVal = parseFloat(potasioNormalized);
    
    const humedadNormalized = humedadSuelo.trim().replace(',', '.');
    if (!humedadSuelo.trim()) { setError({ field: 'humedad_suelo_pct', message: 'Falta la "Humedad del Suelo" (humedad_suelo_pct).' }); return; }
    if (isNaN(Number(humedadNormalized))) { setError({ field: 'humedad_suelo_pct', message: 'La "Humedad del Suelo" debe ser un valor numérico.' }); return; }
    const humedadVal = parseFloat(humedadNormalized);
    
    const tempNormalized = temperaturaMedia.trim().replace(',', '.');
    if (!temperaturaMedia.trim()) { setError({ field: 'temperatura_media_C', message: 'Falta la "Temperatura Media" (temperatura_media_C).' }); return; }
    if (isNaN(Number(tempNormalized))) { setError({ field: 'temperatura_media_C', message: 'La "Temperatura Media" debe ser un valor numérico.' }); return; }
    const tempVal = parseFloat(tempNormalized);
    
    const precipNormalized = precipitacion.trim().replace(',', '.');
    if (!precipitacion.trim()) { setError({ field: 'precipitacion_mes_mm', message: 'Falta la "Precipitación" (precipitacion_mes_mm).' }); return; }
    if (isNaN(Number(precipNormalized))) { setError({ field: 'precipitacion_mes_mm', message: 'La "Precipitación" debe ser un valor numérico.' }); return; }
    const precipVal = parseFloat(precipNormalized);

    if (!epocaMuestreo) { setError({ field: 'epoca_muestreo', message: 'Debe seleccionar la "Época de Muestreo" (epoca_muestreo).' }); return; }
    if (!fertilizacionFosfatada) { setError({ field: 'fertilizacion_fosfatada', message: 'Debe seleccionar el nivel de "Fertilización Fosfatada" (fertilizacion_fosfatada).' }); return; }
    if (!usoAgroquimicos) { setError({ field: 'uso_agroquimicos', message: 'Debe seleccionar el nivel de "Uso de Agroquímicos" (uso_agroquimicos).' }); return; }
    if (!coberturaVegetal) { setError({ field: 'cobertura_vegetal', message: 'Debe seleccionar el tipo de "Cobertura Vegetal" (cobertura_vegetal).' }); return; }
    
    if (!edadCultivo.trim()) { setError({ field: 'edad_cacao_anios', message: 'Falta la "Edad del Cultivo" (edad_cacao_anios).' }); return; }
    if (isNaN(Number(edadCultivo))) { setError({ field: 'edad_cacao_anios', message: 'La "Edad del Cultivo" debe ser un valor numérico entero.' }); return; }
    const edadVal = parseInt(edadCultivo, 10);
    
    if (!variedadPrincipal) { setError({ field: 'variedad_cacao', message: 'Debe seleccionar la "Variedad Principal" del cacao (variedad_cacao).' }); return; }
    if (!sombraRegulada) { setError({ field: 'sombra', message: 'Debe seleccionar la "Sombra Regulada" (sombra).' }); return; }

    // Mandatory baseline indicators
    if (!esporas100g.trim()) { setError({ field: 'esporas_HFMA_100g_suelo', message: 'Falta el número de "Esporas por 100g de suelo" (esporas_HFMA_100g_suelo).' }); return; }
    if (isNaN(Number(esporas100g)) || parseInt(esporas100g, 10) < 0) {
      setError({ field: 'esporas_HFMA_100g_suelo', message: 'El "Número de esporas" debe ser un entero no negativo.' });
      return;
    }
    const esporasVal = parseInt(esporas100g, 10);
    
    const colonizacionNormalized = colonizacion.trim().replace(',', '.');
    if (!colonizacion.trim()) { setError({ field: 'colonizacion_radicular_pct', message: 'Falta el porcentaje de "Colonización Radicular" (colonizacion_radicular_pct).' }); return; }
    if (isNaN(Number(colonizacionNormalized)) || parseFloat(colonizacionNormalized) < 0 || parseFloat(colonizacionNormalized) > 100) {
      setError({ field: 'colonizacion_radicular_pct', message: 'La "Colonización Radicular" debe ser un porcentaje de 0 a 100.' });
      return;
    }
    const colonizacionVal = parseFloat(colonizacionNormalized);
    
    if (!riquezaMorfotipos.trim()) { setError({ field: 'riqueza_morfotipos', message: 'Falta la "Riqueza de Morfotipos" (riqueza_morfotipos).' }); return; }
    if (isNaN(Number(riquezaMorfotipos)) || parseInt(riquezaMorfotipos, 10) < 0) {
      setError({ field: 'riqueza_morfotipos', message: 'La "Riqueza de Morfotipos" debe ser un entero no negativo.' });
      return;
    }
    const riquezaVal = parseInt(riquezaMorfotipos, 10);
    
    const shannonNormalized = indiceShannon.trim().replace(',', '.');
    if (!indiceShannon.trim()) { setError({ field: 'indice_shannon', message: 'Falta el "Índice Shannon" (indice_shannon).' }); return; }
    if (isNaN(Number(shannonNormalized)) || parseFloat(shannonNormalized) < 0) {
      setError({ field: 'indice_shannon', message: 'El "Índice Shannon" debe ser un valor numérico no negativo.' });
      return;
    }
    const shannonVal = parseFloat(shannonNormalized);

    const request: PredictionRequest = {
      id: `MC-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
      date: new Date().toISOString().split('T')[0],
      soil: {
        texturaSuelo,
        pH: phVal,
        materiaOrganica: moVal,
        fosforo: fosforoVal,
        nitrogeno: nitrogenoVal,
        potasio: potasioVal
      },
      environment: {
        humedadSuelo: humedadVal,
        temperaturaMedia: tempVal,
        precipitacion: precipVal,
        fertilizacionFosfatada,
        usoAgroquimicos,
        coberturaVegetal
      },
      crop: {
        edadCultivo: edadVal,
        variedadPrincipal,
        epocaMuestreo,
        sombraRegulada
      },
      baseline: {
        esporas100g: esporasVal,
        colonizacion: colonizacionVal,
        riquezaMorfotipos: riquezaVal,
        indiceShannon: shannonVal
      },

      // Directly include the technical names for machine learning mapping
      edad_cacao_anios: edadVal,
      variedad_cacao: variedadPrincipal,
      sombra: sombraRegulada,
      epoca_muestreo: epocaMuestreo,
      textura_suelo: texturaSuelo,
      pH: phVal,
      materia_organica_pct: moVal,
      fosforo_ppm: fosforoVal,
      nitrogeno_pct: nitrogenoVal,
      potasio_cmol_kg: potasioVal,
      humedad_suelo_pct: humedadVal,
      temperatura_media_C: tempVal,
      precipitacion_mes_mm: precipVal,
      fertilizacion_fosfatada: fertilizacionFosfatada,
      uso_agroquimicos: usoAgroquimicos,
      cobertura_vegetal: coberturaVegetal,
      esporas_HFMA_100g_suelo: esporasVal,
      colonizacion_radicular_pct: colonizacionVal,
      riqueza_morfotipos: riquezaVal,
      indice_shannon: shannonVal
    };

    onSubmit(request);
  };

  return (
    <div className="space-y-8 animate-fade-in" id="predictive-model-form">
      <PredictionNavigation current="Nueva predicción" onBack={onBack} shortcuts={predictionShortcuts} />

      {/* Page Header */}
      <div className="border-b border-outline-variant/30 pb-6">
        <div>
          <h1 className="font-serif text-3xl font-bold tracking-tight text-primary">
            Configuración del Modelo Predictivo
          </h1>
          <p className="text-sm text-on-surface-variant mt-1.5 max-w-3xl font-sans">
            Ingrese todas las variables obligatorias del lote cacaotero, análisis físico-químico del suelo e indicadores biológicos para generar la predicción utilizando el modelo ML.
          </p>
        </div>
      </div>

      {error && (
        <div id="prediction-form-error" role="alert" className="p-4 bg-error-container/30 border border-error/20 text-error rounded-xl flex items-center gap-3 text-sm font-semibold">
          <XCircleIcon />
          <span>{error.message}</span>
        </div>
      )}

      {/* Main Bento Grid Form Wrapper */}
      <form ref={formRef} onSubmit={handleFormSubmit} onKeyDown={handleFieldNavigation}
        aria-describedby="prediction-keyboard-help" className="prediction-fields grid grid-cols-1 gap-6 pb-20">
        <p id="prediction-keyboard-help" className="text-sm text-on-surface-variant">
          Usa Tab para avanzar y Mayús + Tab para retroceder. En los campos numéricos también puedes usar Enter.
        </p>
        
        {/* All inputs stacked by dimension for clear structure per "Configuración del Modelo Predictivo" */}
          
          {/* Section 1: Soil Properties Panel */}
          <div className="bg-surface-container-lowest rounded-xl shadow-sm hover:border-secondary transition-all border border-outline-variant/20 p-6">
            <div className="flex items-center gap-3 mb-6 border-b border-outline-variant/20 pb-4">
              <span className="p-1.5 rounded bg-secondary-container text-on-secondary-container">
                <Compass className="w-5 h-5" />
              </span>
              <h2 id="prediction-soil" tabIndex={-1} className="scroll-mt-5 text-xs font-bold tracking-wider text-secondary uppercase">
                Propiedades del suelo
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
              {/* Texture dropdown */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="textura_suelo" className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-on-surface">Textura del Suelo</span>
                  <span className="text-[10px] font-mono text-secondary/60 flex items-center gap-1 font-normal">
                    columna: <code className="bg-secondary-container/15 px-1 py-0.5 rounded font-mono text-[10px] text-secondary select-all">textura_suelo</code>
                  </span>
                </label>
                <select 
                  id="textura_suelo"
                  {...fieldErrorProps('textura_suelo')}
                  value={texturaSuelo}
                  onChange={(e) => setTexturaSuelo(e.target.value)}
                  className="bg-background border border-outline-variant/80 rounded-lg px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none w-full shadow-sm"
                >
                  <option value="" disabled>Seleccione textura...</option>
                  <option value="Franco">Franco</option>
                  <option value="Franco arcilloso">Franco Arcilloso</option>
                  <option value="Franco arenoso">Franco Arenoso</option>
                  <option value="Arcilloso">Arcilloso</option>
                  <option value="Arenoso franco">Arenoso Franco</option>
                </select>
              </div>

              {/* pH input free text */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="pH" className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-on-surface">Nivel de pH (Requerido)</span>
                  <span className="text-[10px] font-mono text-secondary/60 flex items-center gap-1 font-normal">
                    columna: <code className="bg-secondary-container/15 px-1 py-0.5 rounded font-mono text-[10px] text-secondary select-all">pH</code>
                  </span>
                </label>
                <input 
                  type="text"
                  id="pH"
                  {...fieldErrorProps('pH')}
                  placeholder="Ej: 5,65"
                  value={pH}
                  onChange={(e) => {
                    const raw = e.target.value;
                    const converted = raw.replace(/\./g, ',');
                    const filtered = converted.replace(/[^0-9,]/g, '');
                    setPH(filtered);
                  }}
                  className="bg-background border border-outline-variant/80 rounded-lg px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none w-full shadow-sm"
                />
              </div>

              {/* Organic matter input */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="materia_organica_pct" className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-on-surface">Materia Orgánica (%)</span>
                  <span className="text-[10px] font-mono text-secondary/60 flex items-center gap-1 font-normal">
                    columna: <code className="bg-secondary-container/15 px-1 py-0.5 rounded font-mono text-[10px] text-secondary select-all">materia_organica_pct</code>
                  </span>
                </label>
                <input 
                  type="text"
                  id="materia_organica_pct"
                  {...fieldErrorProps('materia_organica_pct')}
                  placeholder="Ej: 3,50"
                  value={materiaOrganica}
                  onChange={(e) => handleFloatInput(e.target.value, setMateriaOrganica)}
                  className="bg-background border border-outline-variant/80 rounded-lg px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none w-full shadow-sm"
                />
              </div>

              {/* Phosphor input */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="fosforo_ppm" className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-on-surface">Fósforo (P) <span className="text-outline text-xs font-normal">ppm</span></span>
                  <span className="text-[10px] font-mono text-secondary/60 flex items-center gap-1 font-normal">
                    columna: <code className="bg-secondary-container/15 px-1 py-0.5 rounded font-mono text-[10px] text-secondary select-all">fosforo_ppm</code>
                  </span>
                </label>
                <input 
                  type="text"
                  id="fosforo_ppm"
                  {...fieldErrorProps('fosforo_ppm')}
                  placeholder="Ej: 15,20"
                  value={fosforo}
                  onChange={(e) => handleFloatInput(e.target.value, setFosforo)}
                  className="bg-background border border-outline-variant/80 rounded-lg px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none w-full shadow-sm"
                />
              </div>

              {/* Nitrogen input */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="nitrogeno_pct" className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-on-surface">Nitrógeno (N) <span className="text-outline text-xs font-normal">%</span></span>
                  <span className="text-[10px] font-mono text-secondary/60 flex items-center gap-1 font-normal">
                    columna: <code className="bg-secondary-container/15 px-1 py-0.5 rounded font-mono text-[10px] text-secondary select-all">nitrogeno_pct</code>
                  </span>
                </label>
                <input 
                  type="text"
                  id="nitrogeno_pct"
                  {...fieldErrorProps('nitrogeno_pct')}
                  placeholder="Ej: 0,15"
                  value={nitrogeno}
                  onChange={(e) => handleFloatInput(e.target.value, setNitrogeno)}
                  className="bg-background border border-outline-variant/80 rounded-lg px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none w-full shadow-sm"
                />
              </div>

              {/* Potasio input */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="potasio_cmol_kg" className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-on-surface">Potasio (K) <span className="text-outline text-xs font-normal">cmol/kg</span></span>
                  <span className="text-[10px] font-mono text-secondary/60 flex items-center gap-1 font-normal">
                    columna: <code className="bg-secondary-container/15 px-1 py-0.5 rounded font-mono text-[10px] text-secondary select-all">potasio_cmol_kg</code>
                  </span>
                </label>
                <input 
                  type="text"
                  id="potasio_cmol_kg"
                  {...fieldErrorProps('potasio_cmol_kg')}
                  placeholder="Ej: 0,45"
                  value={potasio}
                  onChange={(e) => handleFloatInput(e.target.value, setPotasio)}
                  className="bg-background border border-outline-variant/80 rounded-lg px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none w-full shadow-sm"
                />
              </div>

              {/* Humedad moved to Propiedades del suelo per model dimensions */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="humedad_suelo_pct" className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-on-surface">Humedad Suelo (%)</span>
                  <span className="text-[10px] font-mono text-secondary/60 flex items-center gap-1 font-normal">
                    columna: <code className="bg-secondary-container/15 px-1 py-0.5 rounded font-mono text-[10px] text-secondary select-all">humedad_suelo_pct</code>
                  </span>
                </label>
                <input 
                  type="text"
                  id="humedad_suelo_pct"
                  {...fieldErrorProps('humedad_suelo_pct')}
                  placeholder="Ej: 60"
                  value={humedadSuelo}
                  onChange={(e) => handleFloatInput(e.target.value, setHumedadSuelo)}
                  className="bg-background border border-outline-variant/80 rounded-lg px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none w-full shadow-sm"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Factores climáticos Panel */}
          <div className="bg-surface-container-lowest rounded-xl shadow-sm hover:border-secondary transition-all border border-outline-variant/20 p-6">
            <div className="flex items-center gap-3 mb-6 border-b border-outline-variant/20 pb-4">
              <span className="p-1.5 rounded bg-secondary-container text-on-secondary-container">
                <Sun className="w-5 h-5" />
              </span>
              <h2 id="prediction-weather" tabIndex={-1} className="scroll-mt-5 text-xs font-bold tracking-wider text-secondary uppercase">
                Factores climáticos
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-5 mb-6">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="temperatura_media_C" className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-on-surface">Temp. Media (°C)</span>
                  <span className="text-[10px] font-mono text-secondary/60 flex items-center gap-1 font-normal">
                    columna: <code className="bg-secondary-container/15 px-1 py-0.5 rounded font-mono text-[10px] text-secondary select-all">temperatura_media_C</code>
                  </span>
                </label>
                <input 
                  type="text"
                  id="temperatura_media_C"
                  {...fieldErrorProps('temperatura_media_C')}
                  placeholder="Ej: 26,5"
                  value={temperaturaMedia}
                  onChange={(e) => handleFloatInput(e.target.value, setTemperaturaMedia)}
                  className="bg-background border border-outline-variant/80 rounded-lg px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none w-full shadow-sm"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="precipitacion_mes_mm" className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-on-surface">Precipitación (mm/mes)</span>
                  <span className="text-[10px] font-mono text-secondary/60 flex items-center gap-1 font-normal">
                    columna: <code className="bg-secondary-container/15 px-1 py-0.5 rounded font-mono text-[10px] text-secondary select-all">precipitacion_mes_mm</code>
                  </span>
                </label>
                <input 
                  type="text"
                  id="precipitacion_mes_mm"
                  {...fieldErrorProps('precipitacion_mes_mm')}
                  placeholder="Ej: 150"
                  value={precipitacion}
                  onChange={(e) => handleFloatInput(e.target.value, setPrecipitacion)}
                  className="bg-background border border-outline-variant/80 rounded-lg px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none w-full shadow-sm"
                />
              </div>

              {/* Época moved here from crop info to match Factores climáticos */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="epoca_muestreo" className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-on-surface">Época de Muestreo</span>
                  <span className="text-[10px] font-mono text-secondary/60 flex items-center gap-1 font-normal">
                    columna: <code className="bg-secondary-container/15 px-1 py-0.5 rounded font-mono text-[10px] text-secondary select-all">epoca_muestreo</code>
                  </span>
                </label>
                <select 
                  id="epoca_muestreo"
                  {...fieldErrorProps('epoca_muestreo')}
                  value={epocaMuestreo}
                  onChange={(e) => setEpocaMuestreo(e.target.value)}
                  className="bg-background border border-outline-variant/80 rounded-lg px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none w-full shadow-sm"
                >
                  <option value="" disabled>Seleccione época...</option>
                  <option value="Seca">Estación Seca</option>
                  <option value="Lluviosa">Estación Lluviosa</option>
                  <option value="Transición">Transición</option>
                </select>
              </div>
            </div>

          </div>

          {/* Section 4: Manejo del cultivo (moved from environmental) */}
          <div className="bg-surface-container-lowest rounded-xl shadow-sm hover:border-secondary transition-all border border-outline-variant/20 p-6">
            <div className="flex items-center gap-3 mb-6 border-b border-outline-variant/20 pb-4">
              <span className="p-1.5 rounded bg-secondary-container text-on-secondary-container">
                <Sprout className="w-5 h-5" />
              </span>
              <h2 id="prediction-management" tabIndex={-1} className="scroll-mt-5 text-xs font-bold tracking-wider text-secondary uppercase">
                Manejo del cultivo
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {/* Fertilización Fosfatada dropdown */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="fertilizacion_fosfatada" className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-on-surface">Fertilización Fosfatada</span>
                  <span className="text-[10px] font-mono text-secondary/60 flex items-center gap-1 font-normal">
                    columna: <code className="bg-secondary-container/15 px-1 py-0.5 rounded font-mono text-[10px] text-secondary select-all">fertilizacion_fosfatada</code>
                  </span>
                </label>
                <select 
                  id="fertilizacion_fosfatada"
                  {...fieldErrorProps('fertilizacion_fosfatada')}
                  value={fertilizacionFosfatada}
                  onChange={(e) => setFertilizacionFosfatada(e.target.value)}
                  className="bg-background border border-outline-variant/80 rounded-lg px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none w-full shadow-sm"
                >
                  <option value="" disabled>Seleccione...</option>
                  <option value="Baja">Baja</option>
                  <option value="Media">Media</option>
                  <option value="Alta">Alta</option>
                </select>
              </div>

              {/* Uso de Agroquímicos dropdown */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="uso_agroquimicos" className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-on-surface">Uso de Agroquímicos</span>
                  <span className="text-[10px] font-mono text-secondary/60 flex items-center gap-1 font-normal">
                    columna: <code className="bg-secondary-container/15 px-1 py-0.5 rounded font-mono text-[10px] text-secondary select-all">uso_agroquimicos</code>
                  </span>
                </label>
                <select 
                  id="uso_agroquimicos"
                  {...fieldErrorProps('uso_agroquimicos')}
                  value={usoAgroquimicos}
                  onChange={(e) => setUsoAgroquimicos(e.target.value)}
                  className="bg-background border border-outline-variant/80 rounded-lg px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none w-full shadow-sm"
                >
                  <option value="" disabled>Seleccione...</option>
                  <option value="Bajo">Bajo</option>
                  <option value="Medio">Medio</option>
                  <option value="Alto">Alto</option>
                </select>
              </div>

              {/* Cobertura Vegetal dropdown */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="cobertura_vegetal" className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-on-surface">Cobertura Vegetal</span>
                  <span className="text-[10px] font-mono text-secondary/60 flex items-center gap-1 font-normal">
                    columna: <code className="bg-secondary-container/15 px-1 py-0.5 rounded font-mono text-[10px] text-secondary select-all">cobertura_vegetal</code>
                  </span>
                </label>
                <select 
                  id="cobertura_vegetal"
                  {...fieldErrorProps('cobertura_vegetal')}
                  value={coberturaVegetal}
                  onChange={(e) => setCoberturaVegetal(e.target.value)}
                  className="bg-background border border-outline-variant/80 rounded-lg px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none w-full shadow-sm"
                >
                  <option value="" disabled>Seleccione...</option>
                  <option value="Cobertura permanente">Cobertura permanente</option>
                  <option value="Cobertura parcial">Cobertura parcial</option>
                  <option value="Sin cobertura">Sin cobertura</option>
                </select>
              </div>
            </div>
          </div>

        {/* Crop info section (part of Información del cultivo) */}
          
          {/* Section 3: Crop Info Panel */}
          <div className="bg-surface-container-lowest rounded-xl shadow-sm hover:border-secondary transition-all border border-outline-variant/20 p-6">
            <div className="flex items-center gap-3 mb-6 border-b border-outline-variant/20 pb-4">
              <span className="p-1.5 rounded bg-secondary-container text-on-secondary-container">
                <Sprout className="w-5 h-5" />
              </span>
              <h2 id="prediction-crop" tabIndex={-1} className="scroll-mt-5 text-xs font-bold tracking-wider text-secondary uppercase">
                Información del cultivo
              </h2>
            </div>

            <div className="flex flex-col gap-5">
              {/* Age of crop */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="edad_cacao_anios" className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-on-surface">Edad del Cultivo (años)</span>
                  <span className="text-[10px] font-mono text-secondary/60 flex items-center gap-1 font-normal">
                    columna: <code className="bg-secondary-container/15 px-1 py-0.5 rounded font-mono text-[10px] text-secondary select-all">edad_cacao_anios</code>
                  </span>
                </label>
                <input 
                  type="text"
                  id="edad_cacao_anios"
                  {...fieldErrorProps('edad_cacao_anios')}
                  placeholder="Ej: 5"
                  value={edadCultivo}
                  onChange={(e) => handleIntegerInput(e.target.value, setEdadCultivo)}
                  className="bg-background border border-outline-variant/80 rounded-lg px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none w-full shadow-sm"
                />
              </div>

              {/* Main variety */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="variedad_cacao" className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-on-surface">Variedad Principal</span>
                  <span className="text-[10px] font-mono text-secondary/60 flex items-center gap-1 font-normal">
                    columna: <code className="bg-secondary-container/15 px-1 py-0.5 rounded font-mono text-[10px] text-secondary select-all">variedad_cacao</code>
                  </span>
                </label>
                <select 
                  id="variedad_cacao"
                  {...fieldErrorProps('variedad_cacao')}
                  value={variedadPrincipal}
                  onChange={(e) => setVariedadPrincipal(e.target.value)}
                  className="bg-background border border-outline-variant/80 rounded-lg px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none w-full shadow-sm"
                >
                  <option value="" disabled>Seleccione variedad...</option>
                  <option value="CCN-51">CCN-51</option>
                  <option value="ICS-95">ICS-95</option>
                  <option value="TSH-565">TSH-565</option>
                  <option value="Clon regional">Clon regional</option>
                  <option value="Criollo regional">Criollo regional</option>
                </select>
              </div>

              {/* Regulated shade dropdown */}
              <div className="flex flex-col gap-1.5 pt-3 border-t border-outline-variant/20">
                <label htmlFor="sombra" className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-on-surface">Sombra Regulada</span>
                  <span className="text-[10px] font-mono text-secondary/60 flex items-center gap-1 font-normal">
                    columna: <code className="bg-secondary-container/15 px-1 py-0.5 rounded font-mono text-[10px] text-secondary select-all">sombra</code>
                  </span>
                </label>
                <select 
                  id="sombra"
                  {...fieldErrorProps('sombra')}
                  value={sombraRegulada}
                  onChange={(e) => setSombraRegulada(e.target.value)}
                  className="bg-background border border-outline-variant/80 rounded-lg px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none w-full shadow-sm"
                >
                  <option value="" disabled>Seleccione...</option>
                  <option value="Baja">Baja</option>
                  <option value="Media">Media</option>
                  <option value="Alta">Alta</option>
                </select>
              </div>

            </div>
          </div>

          {/* Section 4: Baseline Indicators (Mandatory) */}
          <div className="bg-surface-container-lowest rounded-xl shadow-sm hover:border-secondary transition-all border border-outline-variant/20 p-6">
            <div className="flex items-center gap-3 mb-3 border-b border-outline-variant/20 pb-4">
              <span className="p-1.5 rounded bg-primary-container text-on-primary-container">
                <Layers className="w-5 h-5 animate-pulse" />
              </span>
              <h2 id="prediction-biology" tabIndex={-1} className="scroll-mt-5 text-xs font-bold tracking-wider text-secondary uppercase">
                Variables biológicas
              </h2>
            </div>
            
            <p className="text-[11px] text-on-surface-variant font-medium mb-4 leading-relaxed font-sans">
              Ingrese las variables biológicas obligatorias del análisis de suelo para alimentar el modelo agroecológico.
            </p>

            <div className="grid grid-cols-1 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="esporas_HFMA_100g_suelo" className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-on-surface">Esporas/100g suelo</span>
                  <span className="text-[10px] font-mono text-secondary/60 flex items-center gap-1 font-normal">
                    columna: <code className="bg-secondary-container/15 px-1 py-0.5 rounded font-mono text-[10px] text-secondary select-all">esporas_HFMA_100g_suelo</code>
                  </span>
                </label>
                <input 
                  type="text"
                  id="esporas_HFMA_100g_suelo"
                  {...fieldErrorProps('esporas_HFMA_100g_suelo')}
                  placeholder="Ej: 150"
                  value={esporas100g}
                  onChange={(e) => handleIntegerInput(e.target.value, setEsporas100g)}
                  className="bg-background border border-outline-variant/80 rounded-lg px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none w-full shadow-sm"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="colonizacion_radicular_pct" className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-on-surface">Colonización (%)</span>
                  <span className="text-[10px] font-mono text-secondary/60 flex items-center gap-1 font-normal">
                    columna: <code className="bg-secondary-container/15 px-1 py-0.5 rounded font-mono text-[10px] text-secondary select-all">colonizacion_radicular_pct</code>
                  </span>
                </label>
                <input 
                  type="text"
                  id="colonizacion_radicular_pct"
                  {...fieldErrorProps('colonizacion_radicular_pct')}
                  placeholder="Ej: 72,9"
                  value={colonizacion}
                  onChange={(e) => handleFloatInput(e.target.value, setColonizacion)}
                  className="bg-background border border-outline-variant/80 rounded-lg px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none w-full shadow-sm"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="riqueza_morfotipos" className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-on-surface">Riqueza Morf.</span>
                  <span className="text-[10px] font-mono text-secondary/60 flex items-center gap-1 font-normal">
                    columna: <code className="bg-secondary-container/15 px-1 py-0.5 rounded font-mono text-[10px] text-secondary select-all">riqueza_morfotipos</code>
                  </span>
                </label>
                <input 
                  type="text"
                  id="riqueza_morfotipos"
                  {...fieldErrorProps('riqueza_morfotipos')}
                  placeholder="Ej: 7"
                  value={riquezaMorfotipos}
                  onChange={(e) => handleIntegerInput(e.target.value, setRiquezaMorfotipos)}
                  className="bg-background border border-outline-variant/80 rounded-lg px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none w-full shadow-sm"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="indice_shannon" className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-on-surface">Índice Shannon</span>
                  <span className="text-[10px] font-mono text-secondary/60 flex items-center gap-1 font-normal">
                    columna: <code className="bg-secondary-container/15 px-1 py-0.5 rounded font-mono text-[10px] text-secondary select-all">indice_shannon</code>
                  </span>
                </label>
                <input 
                  type="text"
                  id="indice_shannon"
                  {...fieldErrorProps('indice_shannon')}
                  placeholder="Ej: 1,32"
                  value={indiceShannon}
                  onChange={(e) => handleFloatInput(e.target.value, setIndiceShannon)}
                  className="bg-background border border-outline-variant/80 rounded-lg px-3 py-2 text-sm text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none w-full shadow-sm"
                />
              </div>
            </div>
          </div>

        {/* Footer actions */}
        <div className="flex justify-end items-center mt-8 pt-6 border-t border-outline-variant/30 gap-4">
          <button 
            type="button"
            onClick={handleReset}
            className="px-6 py-3 rounded-lg border border-primary text-primary font-sans text-sm font-semibold hover:bg-surface-container transition-colors focus:outline-none shrink-0 cursor-pointer disabled:opacity-40"
            disabled={isLoading}
          >
            Limpiar Datos
          </button>
          
          <button 
            id="prediction-submit"
            type="submit"
            className="flex items-center justify-center gap-2 px-8 py-3 rounded-lg bg-primary text-on-primary font-sans text-sm font-semibold shadow-md hover:bg-opacity-95 active:scale-95 transition-all outline-none cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed shrink-0"
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0" />
                Procesando Predicción...
              </>
            ) : (
              <>
                <Cpu className="w-4 h-4 shrink-0" />
                Ejecutar Predicción
              </>
            )}
          </button>
        </div>

      </form>
    </div>
  );
}

// Icon helpers to prevent dependencies errors
function XCircleIcon() {
  return (
    <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}
