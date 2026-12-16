/**
 * @license
 * SPDX-License-Identifier: Apache-2.5
 */

import { useLayoutEffect, useRef } from 'react';
import { Activity, Cpu, Download, FileSpreadsheet, Sparkles } from 'lucide-react';
import { PredictionResult } from '../types';
import ColonizationSummary from './ColonizationSummary';
import PredictionNavigation from './PredictionNavigation';

interface PredictionResultsProps {
  result: PredictionResult;
  onBackToDashboard: () => void;
  isAiGenerated?: boolean;
  backLabel?: string;
}

const resultShortcuts = [
  { id: 'prediction-result-summary', label: 'Resumen' },
  { id: 'prediction-result-report', label: 'Interpretación' },
  { id: 'prediction-result-data', label: 'Datos' },
  { id: 'prediction-result-exports', label: 'Exportar' },
];

const inputLabels: Record<string, string> = {
  texturaSuelo: 'Textura del suelo', pH: 'pH', materiaOrganica: 'Materia orgánica (%)',
  fosforo: 'Fósforo (ppm)', nitrogeno: 'Nitrógeno (%)', potasio: 'Potasio (cmol/kg)',
  humedadSuelo: 'Humedad del suelo (%)', temperaturaMedia: 'Temperatura (°C)',
  precipitacion: 'Precipitación (mm/mes)', fertilizacionFosfatada: 'Fertilización fosfatada',
  usoAgroquimicos: 'Uso de agroquímicos', coberturaVegetal: 'Cobertura vegetal',
  edadCultivo: 'Edad del cultivo (años)', variedadPrincipal: 'Variedad', epocaMuestreo: 'Época de muestreo',
  sombraRegulada: 'Sombra', esporas100g: 'Esporas por 100 g', colonizacion: 'Colonización radicular (%)',
  riquezaMorfotipos: 'Riqueza de morfotipos', indiceShannon: 'Índice de Shannon',
};

export default function PredictionResults({ result, onBackToDashboard, isAiGenerated = false, backLabel }: PredictionResultsProps) {
  
  const view = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true });
    view.current?.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' });
  }, [result.id]);

  // Handles downloading a scientific PDF/Text report dynamically in-browser
  const handleDownloadReport = () => {
    const reportText = `=====================================================
            MICORRIZAS AI - REPORTE DE ANÁLISIS CACAOTERO
=====================================================
ID REPORTE : ${result.id}
MUESTRA ID : ${result.sampleId}
FECHA      : ${result.date}
VARIEDAD   : ${result.variety}
-----------------------------------------------------
RESULTADOS PREDICTIVOS (MODELO RANDOM FOREST CLASSIFIER)
-----------------------------------------------------
Tasa Colonización Micorrízica total : ${result.colonizationLevel}%
Rango Abundancia                    : ${result.abundanceCategory}
Certeza de Predicción (RF Consensus): ${result.modelConfidence}%
Modelo usado: ${result.modelVersion || 'v1.0'}
-----------------------------------------------------
RECOMENDACIONES AGRONÓMICAS RECOMENDADAS:
${result.recommendations.map((rec, i) => ` ${i + 1}. [Ok] ${rec}`).join('\n')}

-----------------------------------------------------
SÍNTESIS CIENTÍFICA:
${result.scientificInterpretation}

-----------------------------------------------------
Bioinformatics Unit Copyright © 2026. All rights reserved.
=====================================================`;

    const blob = new Blob([reportText], { type: 'text/plain' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `Reporte_Micorrizas_${result.sampleId}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Handles exporting a CSV representing input parameters
  const handleExportCSV = () => {
    const csvRows = [
      ['ph', 'materiaOrganicaPct', 'fosforoPpm', 'nitrogenoPct', 'potasioCmolKg', 'humedadPct', 'tempMediaC', 'precipitacionMm', 'coberturaVegetal', 'agroqUso', 'sombraRegulada', 'colonizacionLevel', 'modelConfidence', 'modelVersion'],
      [
        result.inputs.soil.pH,
        result.inputs.soil.materiaOrganica,
        result.inputs.soil.fosforo,
        result.inputs.soil.nitrogeno,
        result.inputs.soil.potasio,
        result.inputs.environment.humedadSuelo,
        result.inputs.environment.temperaturaMedia,
        result.inputs.environment.precipitacion,
        result.inputs.environment.coberturaVegetal ? 1 : 0,
        result.inputs.environment.usoAgroquimicos ? 1 : 0,
        result.inputs.crop.sombraRegulada ? 1 : 0,
        result.colonizationLevel,
        result.modelConfidence,
        result.modelVersion || 'v1.0'
      ]
    ];

    const csvContent = "data:text/csv;charset=utf-8," + csvRows.map(e => e.join(",")).join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Data_Export_${result.sampleId}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div ref={view} className="space-y-6 pb-16 scroll-mt-4" id="prediction-results-view">
      <PredictionNavigation current="Resultado de la predicción" onBack={onBackToDashboard}
        backLabel={backLabel} shortcuts={resultShortcuts} />
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 ref={heading} tabIndex={-1}
            className="scroll-mt-6 rounded-sm font-serif text-3xl font-bold tracking-tight text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-secondary sm:text-4xl">
            Resultado de la predicción
          </h1>
          <p className="mt-1 text-sm text-on-surface-variant">
            Muestra <strong className="break-all text-primary">{result.sampleId}</strong> · {result.variety}
          </p>
        </div>
      </header>

      <div key={result.id}><ColonizationSummary result={result} /></div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-outline-variant bg-surface-container-lowest p-4 sm:p-5">
        <dl className="flex flex-wrap gap-x-7 gap-y-3">
          <div>
            <dt className="text-xs text-on-surface-variant">Confianza del modelo</dt>
            <dd className="font-semibold tabular-nums text-primary">{result.modelConfidence}%</dd>
          </div>
          {result.modelVersion && (
            <div>
              <dt className="text-xs text-on-surface-variant">Versión del modelo</dt>
              <dd className="font-semibold text-primary">{result.modelVersion}</dd>
            </div>
          )}
        </dl>
        <div id="prediction-result-exports" tabIndex={-1} className="flex flex-wrap gap-2 scroll-mt-4">
          <button type="button" onClick={handleExportCSV}
            className="inline-flex items-center gap-2 rounded-lg border border-outline-variant px-3 py-2 text-sm font-semibold text-primary hover:bg-surface-container">
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" /> Exportar CSV
          </button>
          <button type="button" onClick={handleDownloadReport}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-on-primary">
            <Download className="h-4 w-4" aria-hidden="true" /> Descargar reporte
          </button>
        </div>
      </div>

      {/* Academic Report section */}
      <div className="bg-surface-container-lowest rounded-xl shadow-sm border border-outline-variant/20 p-6 md:p-8 flex flex-col justify-between scroll-mt-4" id="prediction-result-report" tabIndex={-1}>
        
        {/* Header tagging of source */}
        <div>
          <div className="flex justify-between items-center mb-6 pb-4 border-b border-outline-variant/20">
            <h3 className="text-xs font-bold tracking-wider text-secondary uppercase">
              Interpretación Científica
            </h3>
            
            {isAiGenerated ? (
              <span className="text-[10px] font-bold text-secondary-container bg-primary px-2.5 py-1 rounded-full flex items-center gap-1">
                <Sparkles className="w-3 h-3 fill-current shrink-0 animate-pulse" />
                Reporte de IA Gemini
              </span>
            ) : (
              <span className="text-[10px] font-bold text-on-surface bg-surface-container-high px-2.5 py-1 rounded-full flex items-center gap-1">
                <Cpu className="w-3 h-3 shrink-0" />
                Motor ML Botánico
              </span>
            )}
          </div>

          {/* Large highlighted excerpt */}
          <div className="border-l-4 border-secondary pl-4 mb-6 italic text-sm text-on-surface-variant font-serif font-medium leading-relaxed bg-surface-container-low p-3.5 rounded-r-lg">
            El lote analizado exhibe una abundancia biológica de micorrizas clasificada como "{result.abundanceCategory}". Este nivel de colonización ({result.colonizationLevel}%) aporta una base para la absorción de nutrientes y la resiliencia sistémica del cultivar {result.variety}.
          </div>

          {/* Multi-column structured text */}
          <div className="columns-1 md:columns-2 gap-8 text-on-surface-variant text-sm font-sans font-medium leading-relaxed mb-6 space-y-4">
            {result.scientificInterpretation.split('\n\n').map((paragraph, index) => (
              <p key={index} className="break-inside-avoid">
                {paragraph}
              </p>
            ))}
          </div>
        </div>

        {/* In-view recommendations drawer cards */}
        <div className="mt-8 pt-6 border-t border-outline-variant/30">
          <h4 className="text-xs font-bold tracking-wider text-secondary uppercase mb-4">
            Recomendaciones Agronómicas
          </h4>
          
          <ul className="space-y-3">
            {result.recommendations.map((rec, i) => (
              <li key={i} className="flex gap-3 text-sm text-on-surface">
                <span className="p-1 rounded bg-surface-container font-mono text-xs font-bold text-secondary shrink-0 select-none leading-none h-6 w-6 flex items-center justify-center">
                  0{i + 1}
                </span>
                <span className="font-semibold leading-relaxed mt-0.5">{rec}</span>
              </li>
            ))}
          </ul>
        </div>

      </div>

      <details id="prediction-result-data" className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 scroll-mt-4">
        <summary className="cursor-pointer font-semibold text-primary">Datos ingresados para la predicción</summary>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries({
            date: result.inputs.date, ...result.inputs.soil, ...result.inputs.environment,
            ...result.inputs.crop, ...result.inputs.baseline,
          }).map(([key, value]) => (
            <div key={key}>
              <dt className="text-xs text-on-surface-variant">{key === 'date' ? 'Fecha de la muestra' : inputLabels[key]}</dt>
              <dd className="font-medium text-primary">{value ?? 'Sin registro'}</dd>
            </div>
          ))}
          {result.operatorEmail && <div>
            <dt className="text-xs text-on-surface-variant">Cuenta operadora</dt>
            <dd className="break-all font-medium text-primary">{result.operatorEmail}</dd>
          </div>}
        </dl>
      </details>

      {/* Sección Académica: Matriz de Criterios Agronómicos (HFMA) */}
      <section className="bg-surface-container-lowest rounded-xl shadow-sm border border-outline-variant/20 p-6 md:p-8 space-y-6">
        <header className="flex items-center gap-3 pb-4 border-b border-outline-variant/20">
          <div className="p-2.5 bg-secondary-container text-on-secondary-container rounded-lg">
            <Activity className="w-5 h-5 shrink-0 animate-pulse text-secondary" />
          </div>
          <div>
            <h3 className="font-serif text-lg font-bold text-primary">
              Matriz de Diagnóstico y Plan de Recomendaciones Agronómicas (HMA)
            </h3>
            <p className="text-xs text-on-surface-variant font-medium">
              Lineamiento metodológico automatizado para el manejo de simbiosis fúngica en cultivo de cacao (Theobroma cacao)
            </p>
          </div>
        </header>

        {/* Metodología / Nota Técnica */}
        <div className="bg-surface-container border-l-4 border-secondary rounded-r-xl p-5 text-sm text-on-surface leading-relaxed relative overflow-hidden shadow-inner">
          <p className="font-sans font-medium italic">
            “La recomendación se asigna según el nivel de abundancia predicho de HFMA. Cuando la abundancia es baja, se priorizan prácticas de recuperación biológica del suelo; cuando es media, se recomiendan ajustes de manejo para mejorar la eficiencia simbiótica; y cuando es alta, se enfocan medidas de conservación del sistema. Esta estrategia se basa en evidencia sobre la influencia del fósforo, la materia orgánica, la fertilización y las condiciones fisicoquímicas del suelo sobre la colonización micorrízica en cacao.”
          </p>
        </div>

        {/* Tabla de Matriz de Criterios */}
        <div className="overflow-x-auto rounded-xl border border-outline-variant/30">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low text-[11px] font-bold uppercase tracking-wider text-on-surface-variant border-b border-outline-variant/20">
                <th className="py-3.5 px-4 font-sans font-extrabold">Nivel Predicho</th>
                <th className="py-3.5 px-4 font-sans font-extrabold">Diagnóstico Biológico</th>
                <th className="py-3.5 px-4 font-sans font-extrabold">Objetivo de Manejo</th>
                <th className="py-3.5 px-4 font-sans font-extrabold">Tipo de Recomendación</th>
                <th className="py-3.5 px-4 font-sans font-extrabold">Sentido Agronómico</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/10 text-xs text-on-surface">
              {/* Baja */}
              <tr className={`transition-all duration-300 ${result.abundanceCategory.toLowerCase().includes('baja') ? 'bg-error-container/20 dark:bg-red-950/30 font-semibold' : 'opacity-80'}`}>
                <td className="py-4 px-4 font-bold text-error">Baja Abundancia</td>
                <td className="py-4 px-4 font-medium">Suelo con actividad micorrízica limitada o perturbada.</td>
                <td className="py-4 px-4 font-medium">Recuperar la biología del suelo.</td>
                <td className="py-4 px-4">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-error-container text-error border border-error/20">Correctiva</span>
                </td>
                <td className="py-4 px-4 italic text-on-surface-variant font-medium">La prioridad es reconstruir el hábitat para que la micorriza vuelva a establecerse.</td>
              </tr>
              {/* Media */}
              <tr className={`transition-all duration-300 ${result.abundanceCategory.toLowerCase().includes('media') ? 'bg-amber-500/10 dark:bg-amber-500/20 font-semibold' : 'opacity-80'}`}>
                <td className="py-4 px-4 font-bold text-amber-700 dark:text-amber-400">Media Abundancia</td>
                <td className="py-4 px-4 font-medium">Sistema funcional, pero todavía sensible a manejo intensivo.</td>
                <td className="py-4 px-4 font-medium">Estabilizar y fortalecer la simbiosis.</td>
                <td className="py-4 px-4">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-400 border border-amber-300/30 dark:border-amber-500/30">Preventiva-mejorativa</span>
                </td>
                <td className="py-4 px-4 italic text-on-surface-variant font-medium">El objetivo es pasar de una micorriza “presente” a una micorriza “eficiente”.</td>
              </tr>
              {/* Alta */}
              <tr className={`transition-all duration-300 ${result.abundanceCategory.toLowerCase().includes('alta') ? 'bg-emerald-500/10 dark:bg-emerald-500/20 font-semibold' : 'opacity-80'}`}>
                <td className="py-4 px-4 font-bold text-emerald-700 dark:text-emerald-400">Alta Abundancia</td>
                <td className="py-4 px-4 font-medium">Suelo biológicamente activo, con buena colonización y diversidad.</td>
                <td className="py-4 px-4 font-medium">Conservar el equilibrio actual.</td>
                <td className="py-4 px-4">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-400 border border-emerald-300/30 dark:border-emerald-500/30">Conservación</span>
                </td>
                <td className="py-4 px-4 italic text-on-surface-variant font-medium">Aquí no se busca “corregir”, sino conservar una condición favorable.</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Ficha técnica informativa */}
        <div className="border border-outline-variant/30 rounded-xl p-5 bg-surface-container-low flex flex-col md:flex-row md:items-center gap-5 justify-between">
          <div className="space-y-1">
            <h4 className="text-[10px] font-bold uppercase tracking-wider text-secondary">Ajuste de Criterios Científicos</h4>
            <p className="text-sm font-semibold text-primary">
              La muestra predicha clasifica en: <span className="underline font-sans font-bold text-secondary">{result.abundanceCategory.toUpperCase()} abundancia fúngica</span>.
            </p>
            <p className="text-xs text-on-surface-variant font-medium">
              {result.abundanceCategory.toLowerCase().includes('baja') 
                ? 'Se priorizarán prácticas correctoras rigurosas para revertir pérdidas del microbioma causadas por estrés o agroquímicos.'
                : result.abundanceCategory.toLowerCase().includes('media') 
                  ? 'Se sugieren prácticas de optimización de la cobertura rizosférica para guiar la colonización hacia el óptimo.' 
                  : 'Foco de mantenimiento preventivo y observación. Evite adiciones desmedidas de superfosfato triple.'}
            </p>
          </div>
          <div className="shrink-0 font-serif text-sm px-6 py-2 rounded-lg bg-primary text-on-primary font-bold shadow-sm">
            Ficha: {result.id}
          </div>
        </div>

      </section>

    </div>
  );
}
