/**
 * @license
 * SPDX-License-Identifier: Apache-2.5
 */

import React from 'react';
import { 
  Download, 
  FileSpreadsheet, 
  Flame, 
  MapPin, 
  Activity, 
  CheckCircle, 
  Compass, 
  Database, 
  RefreshCcw,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  TrendingDown,
  Cpu
} from 'lucide-react';
import { PredictionResult } from '../types';

interface PredictionResultsProps {
  result: PredictionResult;
  onBackToDashboard: () => void;
  isAiGenerated?: boolean;
}

export default function PredictionResults({ result, onBackToDashboard, isAiGenerated = false }: PredictionResultsProps) {
  
  // Custom circular SVG progress dimensions
  const radius = 60;
  const stroke = 12;
  const normalizedRadius = radius - stroke * 2;
  const circumference = normalizedRadius * 2 * Math.PI;
  const strokeDashoffset = circumference - (result.colonizationLevel / 100) * circumference;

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
    <div className="space-y-8 animate-fade-in pb-20" id="prediction-results-view">
      
      {/* Return Navigation */}
      <nav className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-secondary uppercase">
        <button 
          onClick={onBackToDashboard}
          className="hover:text-primary transition-colors cursor-pointer flex items-center gap-1"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Panel de Control</span>
        </button>
        <ChevronRight className="w-4 h-4 text-outline" />
        <span className="text-primary font-bold">Resultados del Análisis</span>
      </nav>

      {/* Screen Header matching Screen 4 */}
      <div className="border-b border-outline-variant/30 pb-6 flex flex-col md:flex-row md:justify-between md:items-end gap-5">
        <div>
          <h1 className="font-serif text-3xl font-bold tracking-tight text-primary">
            Resultados de Análisis y Predicciones
          </h1>
          <p className="text-sm text-on-surface-variant mt-1.5">
            Reporte Técnico para la muestra <span className="font-mono font-bold text-primary">{result.sampleId}</span> • Cultivar <span className="font-bold text-primary">{result.variety}</span>
          </p>
        </div>

        {/* Exports Panel buttons */}
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button 
            onClick={handleExportCSV}
            className="px-4 py-2.5 bg-background border border-outline rounded-lg text-primary text-xs font-bold flex items-center gap-2 hover:bg-surface-container transition-all cursor-pointer shadow-sm active:scale-95"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Exportar CSV
          </button>
          
          <button 
            onClick={handleDownloadReport}
            className="px-5 py-2.5 bg-primary text-on-primary rounded-lg text-xs font-bold flex items-center gap-2 hover:bg-opacity-95 transition-all cursor-pointer shadow-md active:scale-95"
          >
            <Download className="w-4 h-4" />
            Descargar Reporte
          </button>
        </div>
      </div>

      {/* Primary Layout Split Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        
        {/* Left Column (Narrow, spans 5 cols): Guages, confidence progress, species breakdowns */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          
          {/* Circular Colonization Dial Metric Card */}
          <div className="bg-surface-container-lowest rounded-xl shadow-sm border border-outline-variant/20 p-6 flex flex-col items-center">
            <h3 className="text-xs font-bold tracking-wider text-secondary uppercase mb-6 self-start">
              Nivel de Colonización Micorrízica
            </h3>

            {/* Circular SVG gauge matching Screen 4 */}
            <div className="relative flex items-center justify-center">
              <svg
                height={radius * 2}
                width={radius * 2}
                className="transform -rotate-90"
              >
                {/* Secondary background circle track */}
                <circle
                  stroke="var(--color-surface-container-high)"
                  fill="transparent"
                  strokeWidth={stroke}
                  r={normalizedRadius}
                  cx={radius}
                  cy={radius}
                />
                {/* Foreground active progress bar */}
                <circle
                  stroke="var(--color-secondary)"
                  fill="transparent"
                  strokeWidth={stroke}
                  strokeDasharray={circumference + ' ' + circumference}
                  style={{ strokeDashoffset }}
                  strokeLinecap="round"
                  r={normalizedRadius}
                  cx={radius}
                  cy={radius}
                  className="transition-all duration-1000 ease-out"
                />
              </svg>

              {/* Dynamic Center percentage text */}
              <div className="absolute flex flex-col items-center justify-center">
                <span className="font-serif text-3xl font-extrabold text-primary leading-none">
                  {result.colonizationLevel}%
                </span>
                <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider mt-1">
                  Colonizado
                </span>
              </div>
            </div>

            {/* Diagnostic Category label */}
            <div className="mt-6 px-4 py-1.5 rounded-full bg-secondary-container text-on-secondary-container text-xs font-bold font-sans tracking-wide uppercase shadow-sm">
              Abundancia {result.abundanceCategory}
            </div>
          </div>

          {/* Model Confidence Meter Panel */}
          <div className="bg-surface-container-lowest rounded-xl shadow-sm border border-outline-variant/20 p-5 flex items-center justify-between">
            <div>
              <h4 className="text-xs font-bold tracking-wider text-secondary uppercase">
                Certeza de Predicción
              </h4>
              <p className="text-xs text-on-surface-variant font-medium mt-0.5">
                Consenso del Ensamble Random Forest
              </p>
            </div>
            
            <div className="text-right flex items-center gap-3">
              <span className="font-mono text-xl font-extrabold text-primary">
                {result.modelConfidence}%
              </span>
              <div className="w-18 bg-surface-container-high rounded-full h-2 overflow-hidden shrink-0">
                <div 
                  className="h-full bg-secondary rounded-full"
                  style={{ width: `${result.modelConfidence}%` }}
                />
              </div>
              {result.modelVersion && (
                <span className="text-[9px] font-mono px-1.5 py-0.5 bg-surface-container rounded border border-outline-variant/40 text-on-surface-variant">
                  {result.modelVersion}
                </span>
              )}
            </div>
          </div>

        </div>

        {/* Right Column (Wide, spans 7 cols): Scientific Editorial Interpretations, inputs recaps */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          
          {/* Academic Report section */}
          <div className="bg-surface-container-lowest rounded-xl shadow-sm border border-outline-variant/20 p-6 md:p-8 flex-1 flex flex-col justify-between">
            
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

          {/* Model Inputs Specifications Recap block */}
          <div className="bg-surface-container-low rounded-xl border border-outline-variant/20 p-5">
            <h3 className="text-xs font-bold tracking-wider text-outline uppercase mb-4">
              Resumen de Entradas de Suelo y Ambiente
            </h3>
            
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <dt className="font-semibold text-on-surface-variant">Textura del Suelo</dt>
                <dd className="font-mono text-primary font-bold mt-0.5 capitalize">{result.inputs.soil.texturaSuelo.replace('_', ' ')}</dd>
              </div>
              <div>
                <dt className="font-semibold text-on-surface-variant">pH Medido</dt>
                <dd className="font-mono text-primary font-bold mt-0.5">{result.inputs.soil.pH}</dd>
              </div>
              <div>
                <dt className="font-semibold text-on-surface-variant">Materia Orgánica</dt>
                <dd className="font-mono text-primary font-bold mt-0.5">{result.inputs.soil.materiaOrganica}%</dd>
              </div>
              <div>
                <dt className="font-semibold text-on-surface-variant">Fósforo (P)</dt>
                <dd className="font-mono text-primary font-bold mt-0.5">{result.inputs.soil.fosforo} ppm</dd>
              </div>
              <div>
                <dt className="font-semibold text-on-surface-variant">Nitrógeno (N)</dt>
                <dd className="font-mono text-primary font-bold mt-0.5">{result.inputs.soil.nitrogeno}%</dd>
              </div>
              <div>
                <dt className="font-semibold text-on-surface-variant">Humedad Suelo</dt>
                <dd className="font-mono text-primary font-bold mt-0.5">{result.inputs.environment.humedadSuelo}%</dd>
              </div>
              <div>
                <dt className="font-semibold text-on-surface-variant">Agroquímicos</dt>
                <dd className="font-mono text-primary font-bold mt-0.5">{result.inputs.environment.usoAgroquimicos ? 'Sí' : 'No'}</dd>
              </div>
              <div>
                <dt className="font-semibold text-on-surface-variant">Sombra Regulada</dt>
                <dd className="font-mono text-primary font-bold mt-0.5">{result.inputs.crop.sombraRegulada ? 'Sí' : 'No'}</dd>
              </div>
            </div>
          </div>

        </div>

      </div>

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
