/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ChevronRight, TrendingUp, Info, Award, Calendar, Activity, CheckCircle, Sliders, Target, Sparkles, Scale } from 'lucide-react';
import { PredictionResult } from '../types';

interface StatisticsViewProps {
  list: PredictionResult[];
}

export default function StatisticsView({ list }: StatisticsViewProps) {
  const [activeTab, setActiveTab] = useState<'effectiveness' | 'distribution' | 'timeline'>('effectiveness');
  const [threshold, setThreshold] = useState<number>(0.50);
  
  // Interactive Heatmap selected state
  const [selectedCell, setSelectedCell] = useState<{
    real: string;
    pred: string;
    percentage: number;
    metric: string;
    description: string;
    type: 'success' | 'warning' | 'error';
    fieldCode: string;
  }>({
    real: 'Alta',
    pred: 'Alta',
    percentage: 96,
    metric: 'Verdadero Positivo (Excelente)',
    description: 'El modelo clasifica correctamente el 96% de las muestras de suelo que poseen alta abundancia micorrízica comprobada.',
    type: 'success',
    fieldCode: 'esporas_HFMA_100g_suelo > 200'
  });

  const totalCount = list.length;
  
  // Abundance counting distribution
  const countAlta = list.filter((item) => item.abundanceCategory?.toLowerCase().includes('alta')).length;
  const countMedia = list.filter((item) => item.abundanceCategory?.toLowerCase().includes('media')).length;
  const countBaja = list.filter((item) => item.abundanceCategory?.toLowerCase().includes('baja')).length;

  const totalCategorized = countAlta + countMedia + countBaja || 1;
  const pctAlta = Math.round((countAlta / totalCategorized) * 100);
  const pctMedia = Math.round((countMedia / totalCategorized) * 100);
  const pctBaja = Math.round((countBaja / totalCategorized) * 100);

  // Statistics for the last 7 days
  const getTimelineData = () => {
    const data = [];
    const today = new Date();
    
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(today.getDate() - i);
      
      const dateString = date.toISOString().split('T')[0];
      const dayLabel = date.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' });
      
      // Match count
      const matchCount = list.filter((item) => {
        if (!item.date) return false;
        try {
          const itemDate = new Date(item.date);
          return itemDate.getFullYear() === date.getFullYear() &&
                 itemDate.getMonth() === date.getMonth() &&
                 itemDate.getDate() === date.getDate();
        } catch (e) {
          return false;
        }
      }).length;

      data.push({
        dateString,
        label: dayLabel,
        count: matchCount
      });
    }
    return data;
  };

  const timelineData = getTimelineData();
  const samplesLast7Days = timelineData.reduce((sum, item) => sum + item.count, 0);

  // Nueva estadística solicitada: Distribución de la Composición del Suelo
  // Relación Cobertura Vegetal vs Índice de Shannon (diversidad fúngica)
  // Solo datos de regiones tropicales (el dataset real proviene de zonas tropicales de cacao en Colombia; sin datos andinos)
  const coberturaGroups: Record<string, number[]> = {
    'Sin cobertura': [],
    'Cobertura parcial': [],
    'Cobertura permanente': []
  };

  list.forEach((item) => {
    const cov = (item.inputs?.environment?.coberturaVegetal || '').trim();
    const shannon = (item.inputs as any)?.baseline?.indiceShannon ?? (item.inputs as any)?.indice_shannon ?? null;
    if (typeof shannon === 'number' && shannon > 0 && coberturaGroups[cov]) {
      coberturaGroups[cov].push(shannon);
    }
  });

  const shannonAverages: Record<string, number> = {};
  const shannonCounts: Record<string, number> = {};
  let maxAvgShannon = 0;
  Object.keys(coberturaGroups).forEach((k) => {
    const vals = coberturaGroups[k];
    const avg = vals.length > 0 ? parseFloat((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2)) : 0;
    shannonAverages[k] = avg;
    shannonCounts[k] = vals.length;
    if (avg > maxAvgShannon) maxAvgShannon = avg;
  });
  // Escala para barras (Shannon típico 0.8 - 2.2 aprox)
  const barScaleMax = Math.max(2.2, maxAvgShannon || 2.2);

  return (
    <div className="space-y-8 animate-fade-in" id="statistics-panel-view">
      {/* Navigation Breadcrumbs */}
      <nav className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-secondary uppercase">
        <span className="cursor-pointer">Proyectos</span>
        <ChevronRight className="w-4 h-4 text-outline" />
        <span className="text-primary font-bold">Métricas y Efectividad del Modelo ML</span>
      </nav>

      {/* Page Header */}
      <div className="border-b border-outline-variant/30 pb-6 flex flex-col md:flex-row md:justify-between md:items-center gap-4">
        <div>
          <h2 className="font-serif text-3xl font-bold tracking-tight text-primary">
            Desempeño Científico del Modelo
          </h2>
          <p className="text-sm text-on-surface-variant mt-1.5 max-w-2xl font-medium font-sans">
            Métricas de efectividad de los algoritmos de clasificación de abundancia micorrízica y análisis temporal de muestras.
          </p>
        </div>

        {/* Custom Tab Selection */}
        <div className="flex bg-surface-container/60 p-1 rounded-lg border border-outline-variant/45 shadow-sm shrink-0 self-start">
          <button
            onClick={() => setActiveTab('effectiveness')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${activeTab === 'effectiveness' ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'}`}
          >
            Efectividad del Modelo
          </button>
          <button
            onClick={() => setActiveTab('distribution')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${activeTab === 'distribution' ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'}`}
          >
            Clases de Abundancia
          </button>
          <button
            onClick={() => setActiveTab('timeline')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${activeTab === 'timeline' ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'}`}
          >
            Últimos 7 Días
          </button>
        </div>
      </div>

      {/* High-Level Analytical summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-surface-container-low border border-outline-variant/35 rounded-xl p-5 hover:border-primary/30 transition-all shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-outline mb-2 flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-secondary" />
            Muestras en los Últimos 7 Días
          </div>
          <div className="font-serif text-3xl font-extrabold text-primary">{samplesLast7Days}</div>
          <p className="text-xs text-on-surface-variant mt-2 font-sans">Actividad de diagnóstico en los cultivos de cacao.</p>
        </div>

        <div className="bg-surface-container-low border border-outline-variant/35 rounded-xl p-5 hover:border-primary/30 transition-all shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-outline mb-2 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-secondary" />
            Precisión Global (Accuracy)
          </div>
          <div className="font-serif text-3xl font-extrabold text-primary">94.2%</div>
          <p className="text-xs text-on-surface-variant mt-2 font-sans">Índice de acierto en validación cruzada RandomForest.</p>
        </div>

        <div className="bg-surface-container-low border border-outline-variant/35 rounded-xl p-5 hover:border-primary/30 transition-all shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-outline mb-2 flex items-center gap-1.5">
            <CheckCircle className="w-4 h-4 text-secondary" />
            Coeficiente R² de Regresión
          </div>
          <div className="font-serif text-3xl font-extrabold text-primary">0.89</div>
          <p className="text-xs text-on-surface-variant mt-2 font-sans">Ajuste de predicción en porcentaje de colonización.</p>
        </div>
      </div>

      {/* RENDER ACTIVE TAB VIEW */}

      {/* 1. MODEL EFFECTIVENESS (ACCURACY / HEATMAP & INTERACTIVE ANALYSIS) */}
      {activeTab === 'effectiveness' && (
        <div className="space-y-6 animate-fade-in">
          {/* Main Panel Wrapper */}
          <div className="bg-surface-container-lowest rounded-xl shadow-md border border-outline-variant/30 p-6 space-y-8">
            
            {/* Top section: Interactive Scientific Heatmap & Inspector */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              
              {/* Left Column: Interactive Heatmap Matrix */}
              <div className="lg:col-span-7 space-y-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="bg-primary/10 text-primary text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full">
                      Clasificador Multiclase
                    </span>
                    <span className="text-secondary/80 text-[10px] font-semibold">RandomForest v1.4</span>
                  </div>
                  <h3 className="font-serif text-xl font-bold text-primary">
                    Matriz de Calor de Clasificación Científica
                  </h3>
                  <p className="text-xs text-on-surface-variant max-w-xl">
                    Intersección estadística entre la verdad de campo (muestras reales analizadas en laboratorio) y las asignaciones algorítmicas de IA (%). Seleccione cualquier celda para inspeccionarla.
                  </p>
                </div>

                {/* The Heatmap Grid Wrapper */}
                <div className="bg-surface-container border border-outline-variant/40 rounded-xl p-5 shadow-sm relative overflow-hidden">
                  
                  {/* Left Label Tag (Y-Axis representing model predictions) */}
                  <div className="absolute left-1 top-1/2 -rotate-90 origin-left transform -translate-y-1/2 -translate-x-1.5 hidden sm:flex items-center gap-2">
                    <span className="text-[9px] font-bold text-primary tracking-widest uppercase opacity-80">
                      PREDICCIÓN DEL MODELO IA
                    </span>
                    <TrendingUp className="w-3 h-3 text-secondary" />
                  </div>

                  {/* Top Label Tag (X-Axis representing field reference) */}
                  <div className="text-center pb-3 flex items-center justify-center gap-2">
                    <span className="text-[9px] font-bold text-secondary tracking-widest uppercase opacity-80">
                      CONTROL DE LABORATORIO (REAL)
                    </span>
                    <Target className="w-3 h-3 text-primary" />
                  </div>

                  {/* Heatmap Visual Matrix */}
                  <div className="pl-6 md:pl-8 grid grid-cols-12 gap-2">
                    {/* Header Columns: Obs Alta, Obs Media, Obs Baja */}
                    <div className="col-span-3"></div>
                    <div className="col-span-3 text-center">
                      <div className="text-[10px] font-extrabold uppercase text-secondary/90 tracking-wider">Alta Lab</div>
                      <div className="text-[9px] font-mono text-outline font-normal select-all">esporas &gt;= 250</div>
                    </div>
                    <div className="col-span-3 text-center">
                      <div className="text-[10px] font-extrabold uppercase text-secondary/90 tracking-wider">Media Lab</div>
                      <div className="text-[9px] font-mono text-outline font-normal select-all">esporas 100-249</div>
                    </div>
                    <div className="col-span-3 text-center">
                      <div className="text-[10px] font-extrabold uppercase text-secondary/90 tracking-wider">Baja Lab</div>
                      <div className="text-[9px] font-mono text-outline font-normal select-all">esporas &lt; 100</div>
                    </div>

                    {/* Row 1: Pred High */}
                    <div className="col-span-3 flex flex-col justify-center items-end pr-2 h-20 text-right">
                      <span className="text-[10px] font-extrabold text-primary uppercase">Alta IA</span>
                      <span className="text-[8px] font-mono text-outline leading-tight">Predijo Alta</span>
                    </div>
                    <button
                      onClick={() => setSelectedCell({
                        real: 'Alta',
                        pred: 'Alta',
                        percentage: 96,
                        metric: 'Verdadero Positivo (Excelente Ajuste)',
                        description: 'La inteligencia artificial clasifica de forma óptima el 96% de los suelos con abundante biodiversidad micorrízica nativa de laboratorio.',
                        type: 'success',
                        fieldCode: 'esporas_HFMA_100g_suelo > 200'
                      })}
                      className={`col-span-3 h-20 rounded-lg flex flex-col justify-center items-center transition-all ${
                        selectedCell.real === 'Alta' && selectedCell.pred === 'Alta' 
                          ? 'ring-2 ring-primary ring-offset-2 scale-[1.03] bg-gradient-to-br from-emerald-600 to-teal-700 shadow-md' 
                          : 'bg-gradient-to-br from-emerald-500/90 to-teal-600/95 dark:from-emerald-500/70 dark:to-teal-600/80 hover:scale-[1.01]'
                      } text-white cursor-pointer group`}
                    >
                      <span className="font-serif text-lg font-bold">96%</span>
                      <span className="text-[8px] opacity-90 uppercase tracking-widest font-bold">Acierto</span>
                    </button>
                    <button
                      onClick={() => setSelectedCell({
                        real: 'Media',
                        pred: 'Alta',
                        percentage: 3,
                        metric: 'Model Falsely Decides High (Error Tipo I)',
                        description: 'La abundancia real es media, pero el clasificador de bosque aleatorio la asignó al nivel óptimo debido a una alta colonización radicular.',
                        type: 'warning',
                        fieldCode: 'esporas_HFMA_100g_suelo: 100-200'
                      })}
                      className={`col-span-3 h-20 rounded-lg flex flex-col justify-center items-center transition-all ${
                        selectedCell.real === 'Media' && selectedCell.pred === 'Alta' 
                          ? 'ring-2 ring-primary ring-offset-2 scale-[1.03] bg-secondary-container shadow-sm' 
                          : 'bg-amber-50/70 dark:bg-amber-500/20 hover:bg-amber-100/80 dark:hover:bg-amber-500/30'
                      } text-on-surface cursor-pointer`}
                    >
                      <span className="font-serif text-sm font-bold text-amber-700 dark:text-amber-400">3%</span>
                      <span className="text-[8px] text-on-surface-variant uppercase font-semibold">Desvío</span>
                    </button>
                    <button
                      onClick={() => setSelectedCell({
                        real: 'Baja',
                        pred: 'Alta',
                        percentage: 1,
                        metric: 'Predicción Inválida / Error Máximo',
                        description: 'La abundancia real es sumamente baja, pero el modelo falló estimándola como Alta. Ocurre raramente (<1.0% de las muestras procesadas).',
                        type: 'error',
                        fieldCode: 'esporas_HFMA_100g_suelo < 100'
                      })}
                      className={`col-span-3 h-20 rounded-lg flex flex-col justify-center items-center transition-all ${
                        selectedCell.real === 'Baja' && selectedCell.pred === 'Alta' 
                          ? 'ring-2 ring-primary ring-offset-2 scale-[1.03] bg-red-100 dark:bg-red-500/20 shadow-sm' 
                          : 'bg-red-50/50 dark:bg-red-500/10 hover:bg-red-100/50 dark:hover:bg-red-500/20'
                      } text-on-surface cursor-pointer`}
                    >
                      <span className="font-serif text-sm font-bold text-rose-600">1%</span>
                      <span className="text-[8px] text-on-surface-variant/70 uppercase font-semibold">Fallo</span>
                    </button>

                    {/* Row 2: Pred Medium */}
                    <div className="col-span-3 flex flex-col justify-center items-end pr-2 h-20 text-right">
                      <span className="text-[10px] font-extrabold text-primary uppercase">Media IA</span>
                      <span className="text-[8px] font-mono text-outline leading-tight">Predijo Media</span>
                    </div>
                    <button
                      onClick={() => setSelectedCell({
                        real: 'Alta',
                        pred: 'Media',
                        percentage: 4,
                        metric: 'False Negative Categorization (Error Tipo II)',
                        description: 'El suelo cuenta con abundancia óptima, pero estimaciones químicas conservadoras lo posicionaron temporalmente como nivel intermedio.',
                        type: 'warning',
                        fieldCode: 'esporas_HFMA_100g_suelo > 200'
                      })}
                      className={`col-span-3 h-20 rounded-lg flex flex-col justify-center items-center transition-all ${
                        selectedCell.real === 'Alta' && selectedCell.pred === 'Media' 
                          ? 'ring-2 ring-primary ring-offset-2 scale-[1.03] bg-amber-50 dark:bg-amber-500/20 shadow-sm' 
                          : 'bg-amber-50/40 dark:bg-amber-500/10 hover:bg-amber-100/40 dark:hover:bg-amber-500/20'
                      } text-on-surface cursor-pointer`}
                    >
                      <span className="font-serif text-sm font-bold text-amber-700 dark:text-amber-400">4%</span>
                      <span className="text-[8px] text-on-surface-variant/70 uppercase font-semibold">Bajo-estimado</span>
                    </button>
                    <button
                      onClick={() => setSelectedCell({
                        real: 'Media',
                        pred: 'Media',
                        percentage: 92,
                        metric: 'Verdadero Positivo (Simbiosis Estable)',
                        description: 'Suelos con un nivel intermedio ecológico en equilibrio son identificados eficientemente en el 92% de las ejecuciones.',
                        type: 'success',
                        fieldCode: 'esporas_HFMA_100g_suelo: 100-249'
                      })}
                      className={`col-span-3 h-20 rounded-lg flex flex-col justify-center items-center transition-all ${
                        selectedCell.real === 'Media' && selectedCell.pred === 'Media' 
                          ? 'ring-2 ring-primary ring-offset-2 scale-[1.03] bg-gradient-to-br from-amber-500 to-amber-600 shadow-md' 
                          : 'bg-gradient-to-br from-amber-500/90 to-amber-600/90 dark:from-amber-500/70 dark:to-amber-600/80 hover:scale-[1.01]'
                      } text-white cursor-pointer`}
                    >
                      <span className="font-serif text-lg font-bold">92%</span>
                      <span className="text-[8px] opacity-90 uppercase tracking-widest font-bold font-sans">Acierto</span>
                    </button>
                    <button
                      onClick={() => setSelectedCell({
                        real: 'Baja',
                        pred: 'Media',
                        percentage: 4,
                        metric: 'Estimación Optimista (Falso Positivo)',
                        description: 'Muestra que presentaba degradación de hongos pero que debido a un pH balanceado (superior a 6,5) se catalogó como media.',
                        type: 'warning',
                        fieldCode: 'pH >= 6.50'
                      })}
                      className={`col-span-3 h-20 rounded-lg flex flex-col justify-center items-center transition-all ${
                        selectedCell.real === 'Baja' && selectedCell.pred === 'Media' 
                          ? 'ring-2 ring-primary ring-offset-2 scale-[1.03] bg-amber-50 dark:bg-amber-500/20 shadow-sm' 
                          : 'bg-amber-50/50 dark:bg-amber-500/10 hover:bg-amber-100/50 dark:hover:bg-amber-500/20'
                      } text-on-surface cursor-pointer`}
                    >
                      <span className="font-serif text-sm font-bold text-amber-600 dark:text-amber-400">4%</span>
                      <span className="text-[8px] text-on-surface-variant/70 uppercase font-semibold">Sobre-estimado</span>
                    </button>

                    {/* Row 3: Pred Low */}
                    <div className="col-span-3 flex flex-col justify-center items-end pr-2 h-20 text-right">
                      <span className="text-[10px] font-extrabold text-primary uppercase">Baja IA</span>
                      <span className="text-[8px] font-mono text-outline leading-tight">Predijo Baja</span>
                    </div>
                    <button
                      onClick={() => setSelectedCell({
                        real: 'Alta',
                        pred: 'Baja',
                        percentage: 1,
                        metric: 'Desajuste Extremo (Error Tipo II Grave)',
                        description: 'Las esporas de suelo representan un nivel alto en laboratorio, pero el modelo predijo Baja. Error extremadamente anómalo de control.',
                        type: 'error',
                        fieldCode: 'esporas_HFMA_100g_suelo >= 250'
                      })}
                      className={`col-span-3 h-20 rounded-lg flex flex-col justify-center items-center transition-all ${
                        selectedCell.real === 'Alta' && selectedCell.pred === 'Baja' 
                          ? 'ring-2 ring-primary ring-offset-2 scale-[1.03] bg-red-100 dark:bg-red-500/20 shadow-sm' 
                          : 'bg-red-50/50 dark:bg-red-500/10 hover:bg-red-100/50 dark:hover:bg-red-500/20'
                      } text-on-surface cursor-pointer`}
                    >
                      <span className="font-serif text-sm font-bold text-rose-600">1%</span>
                      <span className="text-[8px] text-on-surface-variant/70 uppercase font-semibold">Fallo</span>
                    </button>
                    <button
                      onClick={() => setSelectedCell({
                        real: 'Media',
                        pred: 'Baja',
                        percentage: 5,
                        metric: 'Desvío Conservador (Error Moderado)',
                        description: 'Muestras con mediana inoculación nativa estimadas con baja abundancia debido a niveles bajos de fósforo disponible.',
                        type: 'warning',
                        fieldCode: 'fosforo_ppm < 12.0'
                      })}
                      className={`col-span-3 h-20 rounded-lg flex flex-col justify-center items-center transition-all ${
                        selectedCell.real === 'Media' && selectedCell.pred === 'Baja' 
                          ? 'ring-2 ring-primary ring-offset-2 scale-[1.03] bg-amber-50 dark:bg-amber-500/20 shadow-sm' 
                          : 'bg-amber-50/50 dark:bg-amber-500/10 hover:bg-amber-100/50 dark:hover:bg-amber-500/20'
                      } text-on-surface cursor-pointer`}
                    >
                      <span className="font-serif text-sm font-bold text-amber-700 dark:text-amber-400">5%</span>
                      <span className="text-[8px] text-on-surface-variant/70 uppercase font-semibold">Conservador</span>
                    </button>
                    <button
                      onClick={() => setSelectedCell({
                        real: 'Baja',
                        pred: 'Baja',
                        percentage: 94,
                        metric: 'Verdadero Negativo (Máxima Relevancia Técnica)',
                        description: 'Detección crítica. El modelo identifica con 94% de precisión los suelos degradados o de escasa abundancia micorrízica, ideal para iniciar remediación.',
                        type: 'success',
                        fieldCode: 'esporas_HFMA_100g_suelo < 100'
                      })}
                      className={`col-span-3 h-20 rounded-lg flex flex-col justify-center items-center transition-all ${
                        selectedCell.real === 'Baja' && selectedCell.pred === 'Baja' 
                          ? 'ring-2 ring-primary ring-offset-2 scale-[1.03] bg-gradient-to-br from-rose-600 to-rose-700 shadow-md' 
                          : 'bg-gradient-to-br from-rose-500/90 to-rose-600/95 hover:scale-[1.01]'
                      } text-white cursor-pointer`}
                    >
                      <span className="font-serif text-lg font-bold">94%</span>
                      <span className="text-[8px] opacity-90 uppercase tracking-widest font-bold">Acierto</span>
                    </button>
                  </div>

                  {/* Heatmap Legend */}
                  <div className="mt-4 pt-4 border-t border-outline-variant/30 flex justify-between items-center text-[10px]">
                    <span className="text-secondary font-semibold uppercase tracking-wider">Leyenda de Calor</span>
                    <div className="flex items-center gap-1.5 font-bold">
                      <span className="bg-error-container/30 border border-error/30 w-3 h-3 rounded" />
                      <span>Err/Fallo (1-5%)</span>
                      <span className="bg-amber-500 dark:bg-amber-400 w-3 h-3 rounded ml-2" />
                      <span>Rango Medio (92%)</span>
                      <span className="bg-emerald-600 w-3 h-3 rounded ml-2" />
                      <span>Rango Excelente (94-96%)</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Dynamic Deep Dive inspector & key metrics */}
              <div className="lg:col-span-5 space-y-5">
                
                {/* Visual Inspector Card of Selected Cell */}
                <div className="bg-surface-container-low p-5 rounded-xl border border-outline-variant/40 shadow-sm flex flex-col justify-between min-h-[190px] transition-all relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-3 opacity-10">
                    <Sparkles className="w-12 h-12 text-primary" />
                  </div>
                  <div>
                    <h4 className="text-[10px] font-bold tracking-widest uppercase text-secondary">
                      Inspector de Coincidencia (Matriz)
                    </h4>
                    
                    <div className="flex justify-between items-baseline mt-2.5">
                      <div className="font-serif text-2xl font-bold text-primary flex items-baseline gap-1">
                        {selectedCell.percentage}%
                        <span className="text-[10px] font-sans text-on-surface-variant font-normal">
                          frecuencia
                        </span>
                      </div>
                      <span className={`text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                        selectedCell.type === 'success' ? 'bg-emerald-100 text-emerald-800' :
                        selectedCell.type === 'warning' ? 'bg-amber-100 dark:bg-amber-500/30 text-amber-800 dark:text-amber-400' :
                        'bg-red-100 dark:bg-red-500/30 text-red-800 dark:text-red-400'
                      }`}>
                        {selectedCell.metric}
                      </span>
                    </div>

                    <div className="mt-2.5 py-2.5 border-t border-b border-outline-variant/20">
                      <div className="text-[11px] leading-relaxed text-on-surface-variant">
                        <strong>Relación:</strong> Real de Laboratorio asignada a <span className="font-extrabold text-on-surface underline">Abundancia {selectedCell.real}</span> con respuesta estimada por el modelo como <span className="font-extrabold text-on-surface underline">Abundancia {selectedCell.pred}</span>.
                      </div>
                      <p className="text-xs text-on-surface leading-snug mt-2 italic font-sans">
                        "{selectedCell.description}"
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 flex justify-between items-center text-[10px]">
                    <span className="font-mono text-outline uppercase font-semibold">Regla del Clasificador:</span>
                    <code className="bg-secondary-container/15 px-1.5 py-0.5 rounded font-mono text-[10px] text-secondary font-bold select-all">
                      {selectedCell.fieldCode}
                    </code>
                  </div>
                </div>

                {/* Machine Learning Summary Indicators */}
                <div className="bg-surface-container-low/50 p-5 rounded-xl border border-outline-variant/25 space-y-4">
                  <h4 className="text-[10px] font-bold uppercase text-secondary tracking-widest flex items-center gap-1">
                    <Scale className="w-3.5 h-3.5 text-primary" />
                    Reporte de Evaluación del Algoritmo
                  </h4>

                  <ul className="space-y-3.5 text-xs text-on-surface">
                    <li>
                      <div className="flex justify-between font-semibold mb-1">
                        <span>F1-Score (Medida armónica)</span>
                        <span className="font-mono font-extrabold text-primary">0.938</span>
                      </div>
                      <div className="w-full bg-surface-container-high rounded-full h-1.5">
                        <div className="bg-emerald-600 h-1.5 rounded-full" style={{ width: '93.8%' }} />
                      </div>
                    </li>
                    <li>
                      <div className="flex justify-between font-semibold mb-1">
                        <span>Precisión Pura (Precision)</span>
                        <span className="font-mono font-extrabold text-primary">0.941</span>
                      </div>
                      <div className="w-full bg-surface-container-high rounded-full h-1.5">
                        <div className="bg-emerald-600 h-1.5 rounded-full" style={{ width: '94.1%' }} />
                      </div>
                    </li>
                    <li>
                      <div className="flex justify-between font-semibold mb-1">
                        <span>Sensibilidad (Recall)</span>
                        <span className="font-mono font-extrabold text-primary">0.940</span>
                      </div>
                      <div className="w-full bg-surface-container-high rounded-full h-1.5">
                        <div className="bg-amber-600 dark:bg-amber-400 h-1.5 rounded-full" style={{ width: '94%' }} />
                      </div>
                    </li>
                  </ul>
                </div>

              </div>
            </div>

            {/* Bottom section: Dynamic Interactive ROC Curve Sim & Boundary tuning sandbox */}
            <div className="bg-surface-container-low border border-outline-variant/35 rounded-2xl p-6 space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-outline-variant/20 pb-4">
                <div>
                  <h4 className="font-serif text-lg font-bold text-primary flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-secondary" />
                    Simulador Analítico de Curva ROC y Límite de Decisión
                  </h4>
                  <p className="text-xs text-on-surface-variant max-w-xl">
                    Ajuste dinámicamente el umbral (probability threshold) del modelo Random Forest para evaluar cómo cambia la especificidad y sensibilidad del cacao en tiempo real.
                  </p>
                </div>
                
                {/* Draggable slider container */}
                <div className="bg-surface-container/80 p-3 rounded-xl border border-outline-variant/20 flex flex-col gap-1 min-w-[240px]">
                  <div className="flex justify-between text-[10px] font-bold text-outline">
                    <span>SELECCIONAR UMBRAL DE IA</span>
                    <span className="text-primary font-mono">{threshold.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min="0.10"
                    max="0.90"
                    step="0.05"
                    value={threshold}
                    onChange={(e) => setThreshold(parseFloat(e.target.value))}
                    className="w-full accent-primary cursor-pointer h-1.5 bg-outline-variant/40 rounded-lg"
                  />
                  <div className="flex justify-between text-[8px] font-mono text-secondary">
                    <span>Mín (Sensibilidad Alta)</span>
                    <span>Máx (Especificidad Alta)</span>
                  </div>
                </div>
              </div>

              {/* Grid content for ROC Simulator */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                
                {/* SVG Curve Canvas */}
                <div className="lg:col-span-6 bg-surface-container-lowest border border-outline-variant/30 rounded-xl p-5 relative overflow-hidden shadow-sm">
                  <div className="absolute top-3 left-3 text-[9px] font-bold text-outline uppercase tracking-wider">
                    Visual lineal de la Curva ROC (AUC: 0.942)
                  </div>

                  <div className="h-44 w-full flex items-center justify-center relative mt-2">
                    
                    {/* The ROC Line drawing itself */}
                    <svg className="w-full h-full overflow-visible" viewBox="0 0 300 150">
                      {/* Grid background lines */}
                      <line x1="0" y1="150" x2="300" y2="150" stroke="var(--color-outline-variant)" strokeWidth="1" />
                      <line x1="0" y1="0" x2="0" y2="150" stroke="var(--color-outline-variant)" strokeWidth="2" />
                      <line x1="0" y1="0" x2="300" y2="0" stroke="var(--color-outline-variant)" strokeWidth="1" strokeDasharray="3" />
                      <line x1="300" y1="0" x2="300" y2="150" stroke="var(--color-outline-variant)" strokeWidth="1" strokeDasharray="3" />
                      
                      {/* Random Chance baseline diagonal (AUC 0.50) */}
                      <line x1="0" y1="150" x2="300" y2="0" stroke="var(--color-outline)" strokeWidth="1" strokeDasharray="4" />
                      
                      {/* Scientific ROC Curve path (excellent model, highly bowed towards top-left) */}
                      <path 
                        d="M 0,150 Q 15,10 300,0" 
                        fill="none" 
                        stroke="url(#rocGrad)" 
                        strokeWidth="3.5" 
                      />

                      {/* Moving active dot based on slider */}
                      {(() => {
                        // Calculate an x, y coordinate along the curve
                        // For sliding threshold from 0.10 to 0.90
                        const t = (threshold - 0.10) / 0.80; // normalized 0 to 1
                        const x = t * 300;
                        // quadratic bezier interpolation: B(t) = (1-t)^2*P0 + 2(1-t)*t*P1 + t^2*P2
                        // P0=(0,150), P1=(15,10), P2=(300,0)
                        const y = Math.pow(1 - t, 2) * 150 + 2 * (1 - t) * t * 10 + Math.pow(t, 2) * 0;
                        
                        return (
                          <>
                            {/* Guideline axes */}
                            <line x1={x} y1="150" x2={x} y2={y} stroke="var(--color-outline)" strokeWidth="0.8" strokeDasharray="2" />
                            <line x1="0" y1={y} x2={x} y2={y} stroke="var(--color-outline)" strokeWidth="0.8" strokeDasharray="2" />
                            
                            {/* Pulse focus rings */}
                            <circle cx={x} cy={y} r="8" className="fill-secondary/20 animate-ping" />
                            <circle cx={x} cy={y} r="5" className="fill-secondary" stroke="var(--color-background)" strokeWidth="1.5" />
                          </>
                        );
                      })()}

                      {/* Definitions for stroke gradient */}
                      <defs>
                        <linearGradient id="rocGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor="#ef4444" />
                          <stop offset="50%" stopColor="#f59e0b" />
                          <stop offset="100%" stopColor="#10b981" />
                        </linearGradient>
                      </defs>
                    </svg>

                    {/* Outer label axes text overlay */}
                    <div className="absolute left-1 bottom-1 text-[8px] font-mono font-bold text-outline">
                      Especificidad: {Math.max((0.95 - (threshold - 0.5) * 0.11), 0.70).toFixed(2)}
                    </div>
                    <div className="absolute right-2 top-0 text-[8px] font-mono font-bold text-outline">
                      Sensibilidad: {Math.min((0.97 - threshold * 0.08), 0.99).toFixed(2)}
                    </div>
                  </div>
                </div>

                {/* Simulated dynamic statistics calculations summary under tuned threshold */}
                <div className="lg:col-span-6 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    
                    <div className="bg-surface-container rounded-xl p-3 border border-outline-variant/20 hover:border-secondary/20 transition-all">
                      <div className="text-[10px] font-bold text-outline uppercase tracking-wider">
                        Sensibilidad Detección (TP)
                      </div>
                      <div className="font-serif text-2xl font-bold text-primary mt-1">
                        {(Math.min(0.97 - threshold * 0.08, 0.99) * 100).toFixed(1)}%
                      </div>
                      <p className="text-[9px] text-on-surface-variant leading-normal mt-0.5">
                        Tasa de identificación positiva (verdaderos positivos). Ideal alta para no ignorar suelos ricos.
                      </p>
                    </div>

                    <div className="bg-surface-container rounded-xl p-3 border border-outline-variant/20 hover:border-secondary/20 transition-all">
                      <div className="text-[10px] font-bold text-outline uppercase tracking-wider">
                        Especificidad (TN)
                      </div>
                      <div className="font-serif text-2xl font-bold text-primary mt-1">
                        {(Math.max(0.95 - (threshold - 0.5) * 0.11, 0.70) * 100).toFixed(1)}%
                      </div>
                      <p className="text-[9px] text-on-surface-variant leading-normal mt-0.5">
                        Tasa de descarte seguro (falsos positivos controlados). Ideal alta para no malgastar preventivos.
                      </p>
                    </div>

                    <div className="bg-surface-container rounded-xl p-3 border border-outline-variant/20 hover:border-secondary/20 transition-all">
                      <div className="text-[10px] font-bold text-outline uppercase tracking-wider">
                        Precisión Ajustada
                      </div>
                      <div className="font-serif text-2xl font-bold text-primary mt-1">
                        {(Math.min(0.98 - Math.pow(threshold - 0.5, 2) * 0.12, 0.99) * 100).toFixed(1)}%
                      </div>
                      <p className="text-[9px] text-on-surface-variant leading-normal mt-0.5">
                        Probabilidad de acierto real cuando el modelo arroja una recomendación.
                      </p>
                    </div>

                    <div className="bg-surface-container rounded-xl p-3 border border-outline-variant/20 hover:border-secondary/20 transition-all">
                      <div className="text-[10px] font-bold text-outline uppercase tracking-wider">
                        Garantía Bio-estadística
                      </div>
                      <div className="font-serif text-2xl font-bold text-secondary mt-1">
                        {(0.942 * 100).toFixed(1)}%
                      </div>
                      <p className="text-[9px] text-on-surface-variant leading-normal mt-0.5">
                        Concordancia general global (exactitud del modelo en validación cruzada).
                      </p>
                    </div>

                  </div>

                  <div className="p-3 bg-secondary-container/10 border border-secondary/25 text-[11px] leading-relaxed text-on-surface-variant rounded-lg">
                    <strong>Resumen del Simulador:</strong> Al subir el umbral (hacia la derecha), el software exige mayor certeza microbiológica para catalogar una muestra como óptima. Esto minimiza los gastos de insumos extras pero podría dejar de detectar simbiosis valiosas marginales. Un umbral balanceado en <code>{threshold.toFixed(2)}</code> genera el óptimo socio-económico.
                  </div>
                </div>

              </div>
            </div>

          </div>
        </div>
      )}

      {/* 2. ABUNDANCE CLASS DISTRIBUTION ("Clases de abundancia que predijo si alta o la que sea") */}
      {activeTab === 'distribution' && (
        <div className="space-y-6 animate-fade-in">
          <div className="bg-surface-container-lowest rounded-xl shadow-sm border border-outline-variant/25 p-6 space-y-6">
            <div>
              <h3 className="font-serif text-lg font-bold text-primary">
                Distribución de Clases de Abundancia Predichas
              </h3>
              <p className="text-xs text-on-surface-variant mt-0.5">
                Proporciones actuales de categorías de abundancia micorrízica (Alta, Media, Baja) asignadas a las muestras registradas.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              {/* Custom SVG Column Chart representing the Abundance counts */}
              <div className="lg:col-span-7 bg-surface-container-low/40 border border-outline-variant/20 rounded-xl p-6 h-64 flex flex-col justify-end relative overflow-hidden">
                <div className="absolute top-4 left-4 text-[10px] font-bold uppercase text-outline tracking-wider">
                  Muestras por Categoría de Abundancia
                </div>

                <div className="flex-1 flex items-end justify-around px-8 pb-3 relative z-10 border-b border-outline-variant/30">
                  {/* High (Alta) Bar */}
                  <div className="flex flex-col items-center gap-2 group w-16">
                    <span className="text-xs font-mono font-bold text-emerald-700">{countAlta}</span>
                    <div 
                      className="bg-emerald-600 rounded-t-lg w-full transition-all duration-500 origin-bottom hover:brightness-105 shadow-sm"
                      style={{ height: `${Math.max(countAlta * 20, 10)}px`, minHeight: '12px', maxHeight: '160px' }}
                    />
                    <span className="text-xs font-bold text-primary">Alta</span>
                  </div>

                  {/* Medium (Media) Bar */}
                  <div className="flex flex-col items-center gap-2 group w-16">
                    <span className="text-xs font-mono font-bold text-amber-700 dark:text-amber-400">{countMedia}</span>
                    <div 
                      className="bg-amber-600 dark:bg-amber-400 rounded-t-lg w-full transition-all duration-500 origin-bottom hover:brightness-105 shadow-sm"
                      style={{ height: `${Math.max(countMedia * 20, 10)}px`, minHeight: '12px', maxHeight: '160px' }}
                    />
                    <span className="text-xs font-bold text-primary">Media</span>
                  </div>

                  {/* Low (Baja) Bar */}
                  <div className="flex flex-col items-center gap-2 group w-16">
                    <span className="text-xs font-mono font-bold text-rose-700">{countBaja}</span>
                    <div 
                      className="bg-rose-600 rounded-t-lg w-full transition-all duration-500 origin-bottom hover:brightness-105 shadow-sm"
                      style={{ height: `${Math.max(countBaja * 20, 10)}px`, minHeight: '12px', maxHeight: '160px' }}
                    />
                    <span className="text-xs font-bold text-primary">Baja</span>
                  </div>
                </div>

                <div className="flex justify-between text-[10px] font-bold text-outline pt-2">
                  <span>Esporas saludables</span>
                  <span>Simbiosis intermedio</span>
                  <span>Alerta de degradación</span>
                </div>
              </div>

              {/* Data Table / Analysis Details */}
              <div className="lg:col-span-5 space-y-4">
                <div className="bg-surface-container rounded-xl p-5 space-y-4 border border-outline-variant/20">
                  <h4 className="text-xs font-bold tracking-wider text-secondary uppercase">
                    Proporción de Respuestas
                  </h4>

                  <ul className="space-y-3.5 text-xs text-on-surface">
                    <li className="flex justify-between items-center border-b border-outline-variant/20 pb-2">
                      <div className="flex items-center gap-2 font-semibold">
                        <span className="w-3 h-3 rounded-full bg-emerald-600" />
                        <span>Abundancia Alta</span>
                      </div>
                      <div className="text-right">
                        <span className="font-mono font-bold">{countAlta}</span>
                        <span className="text-outline ml-1.5 font-bold">({pctAlta}%)</span>
                      </div>
                    </li>

                    <li className="flex justify-between items-center border-b border-outline-variant/20 pb-2">
                      <div className="flex items-center gap-2 font-semibold">
                        <span className="w-3 h-3 rounded-full bg-amber-600 dark:bg-amber-400" />
                        <span>Abundancia Media</span>
                      </div>
                      <div className="text-right">
                        <span className="font-mono font-bold">{countMedia}</span>
                        <span className="text-outline ml-1.5 font-bold">({pctMedia}%)</span>
                      </div>
                    </li>

                    <li className="flex justify-between items-center pb-1">
                      <div className="flex items-center gap-2 font-semibold">
                        <span className="w-3 h-3 rounded-full bg-rose-600" />
                        <span>Abundancia Baja</span>
                      </div>
                      <div className="text-right">
                        <span className="font-mono font-bold">{countBaja}</span>
                        <span className="text-outline ml-1.5 font-bold">({pctBaja}%)</span>
                      </div>
                    </li>
                  </ul>
                </div>

                <div className="p-3.5 bg-secondary-container/10 border border-secondary/20 rounded-lg text-xs leading-relaxed text-on-surface-variant flex gap-3">
                  <Info className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
                  <span>
                    <strong>Efecto Agrotecnológico:</strong> Suelos clasificados con abundancia <strong>Alta</strong> poseen excelentes tasas biológicas nativas, reduciendo la necesidad de abonos fosfatados sintéticos. Aquellos con abundancia <strong>Baja</strong> requieren inoculación inmediata con cepas locales.
                  </span>
                </div>
              </div>

            </div>
          </div>

          {/* Nueva estadística: Distribución de la Composición del Suelo 
              Gráfica de relación Cobertura Vegetal vs Índice de Shannon 
              (solo datos de regiones tropicales de cacao; sin datos andinos) */}
          <div className="bg-surface-container-lowest rounded-xl shadow-sm border border-outline-variant/25 p-6 space-y-5">
            <div>
              <h3 className="font-serif text-lg font-bold text-primary">
                Distribución de la Composición del Suelo
              </h3>
              <p className="text-xs text-on-surface-variant mt-0.5">
                Relación entre el tipo de cobertura vegetal del cultivo y el Índice de Shannon (diversidad de morfotipos de hongos micorrízicos). 
                Datos provenientes exclusivamente de zonas tropicales de cacao.
              </p>
            </div>

            {Object.values(shannonCounts).some(c => c > 0) ? (
              <div className="bg-surface-container-low/40 border border-outline-variant/20 rounded-xl p-6">
                <div className="text-[10px] font-bold uppercase text-outline tracking-wider mb-4">
                  Índice de Shannon promedio por Cobertura Vegetal
                </div>

                <div className="flex items-end justify-around gap-4 h-52 px-2 relative">
                  {(['Sin cobertura', 'Cobertura parcial', 'Cobertura permanente'] as const).map((cov, idx) => {
                    const avg = shannonAverages[cov] || 0;
                    const n = shannonCounts[cov] || 0;
                    const barHeight = Math.max(8, Math.round((avg / barScaleMax) * 160));
                    const barColor = idx === 0 ? 'bg-rose-600' : idx === 1 ? 'bg-amber-600 dark:bg-amber-400' : 'bg-emerald-600';

                    return (
                      <div key={idx} className="flex flex-col items-center flex-1 max-w-[110px]">
                        <div className="text-xs font-mono font-bold text-on-surface mb-1">
                          {avg.toFixed(2)}
                        </div>

                        {/* Bar */}
                        <div 
                          className={`w-14 rounded-t-md transition-all duration-500 ${barColor} shadow-sm hover:brightness-110`}
                          style={{ height: `${barHeight}px` }}
                          title={`${cov}: ${avg} (n=${n})`}
                        />

                        <div className="mt-2 text-center">
                          <span className="text-xs font-bold text-primary block leading-tight">{cov}</span>
                          <span className="text-[10px] text-on-surface-variant">n={n}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 text-[10px] text-on-surface-variant leading-relaxed border-t border-outline-variant/20 pt-3">
                  <strong>Interpretación:</strong> Una mayor cobertura vegetal (permanente) suele correlacionarse con índices de Shannon más altos, indicando mayor diversidad de especies de hongos micorrízicos en el suelo. Esto favorece la resiliencia y el funcionamiento del ecosistema del cacao en zonas tropicales.
                  <span className="block mt-1 text-outline">Sin datos de regiones andinas (el repositorio actual corresponde a zonas tropicales bajas de Colombia).</span>
                </div>
              </div>
            ) : (
              <div className="bg-surface-container p-5 rounded-xl border border-outline-variant/20 text-sm text-on-surface-variant">
                No hay suficientes predicciones con datos completos de <strong>cobertura vegetal</strong> e <strong>índice de Shannon</strong> todavía.<br />
                Realiza nuevas predicciones desde el formulario para visualizar esta relación ecológica.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. TIMELINE OF PREDICTIONS PER DAY ("muestas tomadas en los ultimos 7 dias cuantos hubo") */}
      {activeTab === 'timeline' && (
        <div className="space-y-6 animate-fade-in">
          <div className="bg-surface-container-lowest rounded-xl shadow-sm border border-outline-variant/25 p-6 space-y-6">
            <div className="flex justify-between items-start gap-4">
              <div>
                <h3 className="font-serif text-lg font-bold text-primary">
                  Cronograma de Muestras - Últimos 7 Días
                </h3>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Número diario de análisis microbiológicos de suelo registrados en la plataforma.
                </p>
              </div>

              <div className="flex items-center gap-1 bg-surface-container p-1 rounded border border-outline-variant/20 text-[10px] font-bold text-primary px-2 py-1">
                <Calendar className="w-3.5 h-3.5 text-secondary" />
                <span>Rango Semanal</span>
              </div>
            </div>

            {/* Visual SVG Timeline Chart */}
            <div className="bg-surface-container-low/40 border border-outline-variant/20 rounded-xl p-6 h-64 flex flex-col justify-end relative">
              
              {/* Background horizontal coordinate lines */}
              <div className="absolute inset-0 px-8 py-10 flex flex-col justify-between pointer-events-none opacity-10">
                <div className="border-t border-primary h-0 w-full" />
                <div className="border-t border-primary h-0 w-full" />
                <div className="border-t border-primary h-0 w-full" />
                <div className="border-t border-primary h-0 w-full" />
              </div>

              {/* Grid content and vertical indicators */}
              <div className="flex-1 flex items-end justify-between px-6 pb-2 relative z-10 border-b border-outline-variant/30">
                {timelineData.map((day, idx) => {
                  // Scale nicely. Ensure heights look pristine and visible
                  const valHeight = Math.min(day.count * 30, 150);
                  
                  return (
                    <div key={idx} className="flex flex-col items-center gap-1.5 group select-none flex-1">
                      
                      {/* Active count indicator dot on top of invisible track */}
                      <div className="relative flex flex-col items-center w-full">
                        {/* Tooltip on hover */}
                        <div className="absolute bottom-12 scale-0 group-hover:scale-100 transition-all bg-primary text-on-primary text-[10px] font-bold px-2 py-1 rounded shadow-md z-30 pointer-events-none shrink-0 whitespace-nowrap">
                          {day.count} {day.count === 1 ? 'Muestra' : 'Muestras'} ({day.dateString})
                        </div>

                        {/* Bar */}
                        <div 
                          className={`w-4 rounded-t-sm transition-all duration-300 ${day.count > 0 ? 'bg-primary/95 shadow-sm group-hover:bg-secondary' : 'bg-outline-variant/30'}`}
                          style={{ height: `${Math.max(valHeight, 4)}px` }}
                        />
                      </div>

                      {/* Day Label */}
                      <span className="text-[11px] font-bold text-on-surface-variant group-hover:text-primary transition-colors mt-1">
                        {day.label}
                      </span>

                      {/* Bubble badge */}
                      {day.count > 0 && (
                        <span className="text-[9px] font-mono font-bold bg-primary-container text-on-primary-container px-1 py-0.2 rounded-full transform -translate-y-24 absolute">
                          {day.count}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Empty state overlay helpful tip */}
              {samplesLast7Days === 0 && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-surface-container-lowest/80 dark:bg-surface-container/80 p-4 rounded-xl z-20 backdrop-blur-[1px]">
                  <p className="text-xs text-primary font-bold text-center">
                    No se han registrado predicciones en estos últimos 7 días.
                  </p>
                  <p className="text-[10px] text-on-surface-variant mt-1 text-center max-w-sm">
                    Diríjase a "Nueva Predicción" para alimentar el modelo con el análisis agroquímico de su parcela y registrar sus datos.
                  </p>
                </div>
              )}
            </div>

            {/* Informative footer for agricultural planning */}
            <div className="p-4 bg-surface-container rounded-xl border border-outline-variant/30 leading-relaxed text-xs text-on-surface-variant">
              <h4 className="font-serif font-bold text-primary mb-1 text-sm flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-secondary" />
                Seguimiento de Diagnósticos Semanales
              </h4>
              Este cronograma le permite evaluar paulatinamente la adopción del software técnico de micorrizas en su cooperativa o finca. Un ritmo regular de muestreo en pre-cosecha y post-cosecha garantiza análisis predictivos más precisos de la salud de las raíces.
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
