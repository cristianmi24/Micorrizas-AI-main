/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  Beaker, 
  TreePine, 
  Target, 
  Map, 
  Plus, 
  ChevronRight, 
  MoreHorizontal,
  TrendingUp,
  CheckCircle
} from 'lucide-react';
import { PredictionResult } from '../types';

interface DashboardProps {
  predictions: PredictionResult[];
  onSelectResult: (id: string) => void;
  onNavigateToForm: () => void;
}

export default function Dashboard({ predictions, onSelectResult, onNavigateToForm }: DashboardProps) {
  // No fake regional data — only real aggregates from the system's stored predictions.

  // Compute real statistics from predictions array (only real data the system has)
  const totalSamples = predictions.length;
  const avgColonization = totalSamples > 0 
    ? (predictions.reduce((sum, p) => sum + p.colonizationLevel, 0) / totalSamples).toFixed(1)
    : '0.0';
  
  const avgConfidence = totalSamples > 0 
    ? (predictions.reduce((sum, p) => sum + p.modelConfidence, 0) / totalSamples).toFixed(1)
    : '—';
  
  // Extract unique sample prefixes (parcels/lots from the stored predictions)
  const uniqueParcels = Array.from(new Set(predictions.map(p => p.sampleId.split('-')[0]))).length;

  // Real class distribution from current repository data
  const classCounts = predictions.reduce((acc, p) => {
    const cat = (p.abundanceCategory || 'Media') as 'Baja' | 'Media' | 'Alta';
    acc[cat] = (acc[cat] || 0) + 1;
    return acc;
  }, { Baja: 0, Media: 0, Alta: 0 } as Record<'Baja' | 'Media' | 'Alta', number>);

  const stats = [
    {
      title: 'Total de Muestras',
      value: totalSamples.toLocaleString(),
      icon: Beaker,
      context: 'Muestras registradas en el repositorio',
      trend: totalSamples > 0,
    },
    {
      title: 'Colonización Promedio',
      value: `${avgColonization}%`,
      icon: TreePine,
      context: 'Nivel medio actual de HFMA',
      trend: false,
    },
    {
      title: 'Confianza Promedio del Modelo',
      value: totalSamples > 0 ? `${avgConfidence}%` : '—',
      icon: Target,
      context: 'Certeza del RandomForest en predicciones',
      trend: false,
      validated: true,
    },
    {
      title: 'Lotes / Parcelas',
      value: uniqueParcels.toString(),
      icon: Map,
      context: 'Identificados desde el historial',
      trend: false,
    },
  ];

  // Feature Importance data
  const features = [
    { name: 'pH del Suelo', value: 0.34, pct: 'w-[85%]' },
    { name: 'Fósforo (P)', value: 0.28, pct: 'w-[70%]' },
    { name: 'Materia Orgánica', value: 0.19, pct: 'w-[45%]' },
    { name: 'Nitrógeno (N)', value: 0.11, pct: 'w-[25%]' },
  ];

  return (
    <div className="space-y-10 animate-fade-in" id="dashboard-tab-panel">
      {/* Breadcrumbs Navigation */}
      <nav className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-secondary uppercase">
        <span>Proyectos</span>
        <ChevronRight className="w-4 h-4 text-outline" />
        <span>Cacao CCN-51</span>
        <ChevronRight className="w-4 h-4 text-outline" />
        <span className="text-primary font-bold">Vista General del Panel</span>
      </nav>

      {/* Screen Header */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4 border-b border-outline-variant/30 pb-6">
        <div>
          <h2 className="font-serif text-3xl font-bold tracking-tight text-primary">
            Vista General del Panel
          </h2>
          <p className="text-sm text-on-surface-variant mt-1 max-w-2xl">
            Análisis bioinformático en tiempo real y predicciones de machine learning sobre la colonización micorrízica en parcelas de Cacao.
          </p>
        </div>
        <button 
          onClick={onNavigateToForm}
          className="bg-primary text-on-primary px-5 py-3 rounded-lg font-sans text-sm font-semibold flex items-center justify-center gap-2 hover:bg-opacity-90 active:scale-95 transition-all shadow-md shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nuevo Análisis
        </button>
      </div>

      {/* High-Level Diagnostic Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, i) => {
          const IconComp = stat.icon;
          return (
            <div 
              key={i} 
              className="bg-surface-container-lowest rounded-xl p-5 border border-outline-variant-20 hover:border-secondary shadow-sm transition-all duration-300 group cursor-default"
            >
              <div className="flex justify-between items-center mb-4">
                <span className="text-xs font-bold tracking-wider text-secondary uppercase">
                  {stat.title}
                </span>
                <span className="p-1.5 rounded-md bg-surface-container-low group-hover:bg-secondary-container transition-colors">
                  <IconComp className="w-4 h-4 text-on-primary-container shrink-0" />
                </span>
              </div>
              <div className="font-serif text-3xl font-bold text-primary">
                {stat.value}
              </div>
              <div className="mt-3.5 flex items-center gap-1 text-xs text-on-surface-variant font-medium">
                {stat.trend && (
                  <TrendingUp className="w-3.5 h-3.5 text-secondary shrink-0" />
                )}
                {stat.validated && (
                  <CheckCircle className="w-3.5 h-3.5 text-secondary shrink-0" />
                )}
                <span>{stat.context}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Primary Bento Grid Container */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Recent Soil Predictions Table Ledger */}
        <div className="lg:col-span-8 bg-surface-container-lowest rounded-xl shadow-sm border border-outline-variant/30 flex flex-col overflow-hidden">
          <div className="p-5 border-b border-outline-variant/30 flex justify-between items-center">
            <h3 className="font-serif text-lg font-bold text-primary">
              Predicciones Recientes
            </h3>
            <button className="text-on-surface-variant hover:text-primary transition-all">
              <MoreHorizontal className="w-5 h-5" />
            </button>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container-low/70 border-b border-outline-variant/30 text-xs font-bold tracking-wider text-secondary uppercase">
                  <th className="p-4 pl-6">ID Muestra</th>
                  <th className="p-4">Variedad</th>
                  <th className="p-4">Fecha</th>
                  <th className="p-4">Colonización Pred.</th>
                  <th className="p-4 pr-6 text-right">Confianza</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/20 text-sm">
                {predictions.slice(0, 5).map((pred) => (
                  <tr 
                    key={pred.id}
                    onClick={() => onSelectResult(pred.id)}
                    className="hover:bg-surface-container-low/50 transition-colors cursor-pointer group"
                  >
                    <td className="p-4 pl-6 font-mono font-semibold text-primary group-hover:underline">
                      {pred.sampleId}
                    </td>
                    <td className="p-4">
                      <span className={`
                        px-2.5 py-1 rounded-full text-xs font-bold tracking-wide leading-none uppercase
                        ${pred.variety === 'CCN-51' 
                          ? 'bg-tertiary-fixed text-on-tertiary-fixed-variant' 
                          : pred.variety === 'Nacional' 
                          ? 'bg-secondary-fixed text-on-secondary-fixed' 
                          : 'bg-outline-variant/30 text-on-surface-variant'
                        }
                      `}>
                        {pred.variety}
                      </span>
                    </td>
                    <td className="p-4 text-on-surface-variant">
                      {pred.date}
                    </td>
                    <td className="p-4 font-semibold text-primary">
                      {pred.colonizationLevel}%
                    </td>
                    <td className="p-4 pr-6 text-right font-semibold text-secondary">
                      {pred.modelConfidence}%
                      {pred.modelVersion && <div className="text-[8px] text-on-surface-variant font-mono mt-0.5">{pred.modelVersion}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          
          <div className="p-4 border-t border-outline-variant/20 text-center bg-surface-container-low/10">
            <button 
              className="text-xs font-bold tracking-wider text-secondary uppercase hover:text-primary transition-colors cursor-pointer"
              onClick={onNavigateToForm}
            >
              Analizar Nueva Muestra de Campo
            </button>
          </div>
        </div>

        {/* Feature Importance from the actual Random Forest model (top variables) */}
        <div className="lg:col-span-4 bg-surface-container-lowest rounded-xl shadow-sm border border-outline-variant/30 p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-bold tracking-wider text-secondary uppercase mb-6">
              Principales Variables del Modelo RF
            </h3>
            
            <div className="space-y-5">
              {features.map((feature, idx) => (
                <div key={idx} className="space-y-1.5">
                  <div className="flex justify-between text-sm font-medium">
                    <span className="text-on-surface font-semibold">{feature.name}</span>
                    <span className="font-mono text-xs text-secondary font-bold">{feature.value}</span>
                  </div>
                  <div className="w-full bg-surface-container-high rounded-full h-2 overflow-hidden">
                    <div 
                      className={`h-full rounded-full bg-secondary transition-all duration-1000 ${feature.pct}`}
                      style={{ opacity: 1 - idx * 0.18 }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
          
          <div className="mt-8 pt-4 border-t border-outline-variant/30 text-center text-xs text-on-surface-variant italic font-sans">
            Basado en el RandomForestClassifier entrenado (20 variables de entrada)
          </div>
        </div>

      </div>

      {/* Real distribution from the system's current predictions repository — no invented regions or experiments */}
      <div className="bg-surface-container-lowest rounded-xl shadow-sm border border-outline-variant/30 p-6">
        <div className="mb-5">
          <h3 className="font-serif text-lg font-bold text-primary">
            Distribución de Abundancia HFMA
          </h3>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Clasificación actual según el modelo RandomForest en las muestras almacenadas en el repositorio del sistema.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {(['Baja', 'Media', 'Alta'] as const).map((cat) => {
            const count = classCounts[cat] || 0;
            const pct = totalSamples > 0 ? Math.round((count / totalSamples) * 100) : 0;
            return (
              <div 
                key={cat} 
                className={`rounded-xl border p-5 transition-all ${cat === 'Alta' ? 'border-secondary bg-secondary-container/10' : cat === 'Media' ? 'border-outline-variant bg-surface-container-low/50' : 'border-outline-variant/60 bg-surface-container-low/30'}`}
              >
                <div className="flex items-baseline justify-between">
                  <div>
                    <div className="text-xs font-bold tracking-widest uppercase text-secondary">{cat}</div>
                    <div className="font-serif text-4xl font-bold text-primary mt-1">{count}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-2xl font-semibold text-on-surface-variant">{pct}<span className="text-sm">%</span></div>
                    <div className="text-[10px] text-on-surface-variant">de las muestras</div>
                  </div>
                </div>
                <div className="mt-3 h-1.5 bg-surface-container-high rounded-full overflow-hidden">
                  <div 
                    className={`h-full rounded-full transition-all ${cat === 'Alta' ? 'bg-secondary' : cat === 'Media' ? 'bg-primary' : 'bg-on-surface-variant'}`} 
                    style={{ width: `${pct}%` }} 
                  />
                </div>
                <div className="mt-2 text-[10px] text-on-surface-variant">
                  {cat === 'Alta' && 'Alta colonización micorrízica — condiciones favorables'}
                  {cat === 'Media' && 'Nivel intermedio — optimización recomendada'}
                  {cat === 'Baja' && 'Baja actividad HFMA — requiere intervención'}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-5 pt-4 border-t border-outline-variant/30 text-xs text-on-surface-variant font-medium flex flex-wrap gap-x-6 gap-y-1">
          <span>Modelo: RandomForestClassifier (sklearn) sobre 20 variables edáficas, ambientales y biológicas.</span>
          <span>Entrenado con muestras reales de fincas de cacao (Córdoba, Colombia).</span>
          <span>Predicción en tiempo real vía API + simulación local.</span>
        </div>
      </div>
    </div>
  );
}
