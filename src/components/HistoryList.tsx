/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  ChevronRight, 
  Search, 
  Trash2, 
  Eye, 
  TrendingUp, 
  TrendingDown, 
  ArrowUpDown, 
  Filter 
} from 'lucide-react';
import { PredictionResult } from '../types';

interface HistoryListProps {
  list: PredictionResult[];
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
}

export default function HistoryList({ list, onSelect, onDelete }: HistoryListProps) {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [varietyFilter, setVarietyFilter] = useState<string>('all');
  const [abundanceFilter, setAbundanceFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'date' | 'colonization' | 'confidence'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Multi-criteria filter logs
  const filteredList = list.filter((item) => {
    const matchesSearch = item.sampleId.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          item.id.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesVariety = varietyFilter === 'all' || item.variety.toLowerCase() === varietyFilter.toLowerCase();
    
    const matchesAbundance = abundanceFilter === 'all' || item.abundanceCategory.toLowerCase() === abundanceFilter.toLowerCase();
    
    return matchesSearch && matchesVariety && matchesAbundance;
  });

  // Multi-criteria sort logs
  const sortedList = [...filteredList].sort((a, b) => {
    let comp = 0;
    if (sortBy === 'date') {
      comp = new Date(a.date).getTime() - new Date(b.date).getTime();
    } else if (sortBy === 'colonization') {
      comp = a.colonizationLevel - b.colonizationLevel;
    } else {
      comp = a.modelConfidence - b.modelConfidence;
    }
    return sortOrder === 'desc' ? -comp : comp;
  });

  const toggleSort = (col: 'date' | 'colonization' | 'confidence') => {
    if (sortBy === col) {
      setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc');
    } else {
      setSortBy(col);
      setSortOrder('desc');
    }
  };

  return (
    <div className="space-y-8 animate-fade-in" id="history-panel-component">
      {/* Navigation Breadcrumbs */}
      <nav className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-secondary uppercase">
        <span className="cursor-pointer">Proyectos</span>
        <ChevronRight className="w-4 h-4 text-outline" />
        <span className="text-primary font-bold">Historial de Predicciones</span>
      </nav>

      {/* Page Header */}
      <div className="border-b border-outline-variant/30 pb-6">
        <h2 className="font-serif text-3xl font-bold tracking-tight text-primary">
          Historial de Predicciones
        </h2>
        <p className="text-sm text-on-surface-variant mt-1.5 max-w-2xl">
          Registro completo y listo para auditoría de todos los análisis predictivos ejecutados. Busque, filtre e inspeccione interpretaciones botánicas detalladas.
        </p>
      </div>

      {/* Live Search and Filters Toolbar Panel */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-5 bg-surface-container-lowest rounded-xl shadow-sm border border-outline-variant/30 items-center">
        
        {/* Search Input block */}
        <div className="relative md:col-span-2">
          <Search className="w-4 h-4 text-outline absolute left-3 top-3.5" />
          <input 
            type="text"
            placeholder="Buscar por ID de Muestra..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-background border border-outline-variant rounded-lg pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:border-secondary transition-all"
          />
        </div>

        {/* Variety Selection Filter */}
        <div>
          <select 
            value={varietyFilter}
            onChange={(e) => setVarietyFilter(e.target.value)}
            className="w-full bg-background border border-outline-variant/80 rounded-lg p-2.5 text-sm focus:outline-none focus:border-secondary shadow-sm"
          >
            <option value="all">Todas las Variedades</option>
            <option value="ccn-51">CCN-51</option>
            <option value="nacional">Nacional</option>
            <option value="trinitario">Trinitario</option>
          </select>
        </div>

        {/* Abundancia Classification Filter */}
        <div>
          <select 
            value={abundanceFilter}
            onChange={(e) => setAbundanceFilter(e.target.value)}
            className="w-full bg-background border border-outline-variant/80 rounded-lg p-2.5 text-sm focus:outline-none focus:border-secondary shadow-sm"
          >
            <option value="all">Todas las Abundancias</option>
            <option value="alta">Alta (&gt; 45%)</option>
            <option value="media">Media (25% - 45%)</option>
            <option value="baja">Baja (&lt; 25%)</option>
          </select>
        </div>

      </div>

      {/* Main Table Ledger */}
      <div className="bg-surface-container-lowest rounded-xl shadow-sm border border-outline-variant/30 overflow-hidden">
        
        {sortedList.length === 0 ? (
          <div className="p-12 text-center text-on-surface-variant font-medium">
            <p>No hay predicciones históricas que coincidan con los filtros de búsqueda actuales.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container-low border-b border-outline-variant/30 text-xs font-bold tracking-wider text-secondary uppercase selection:none select-none">
                  
                  {/* Sorting columns columns header */}
                  <th className="p-4 pl-6">ID de Muestra</th>
                  <th className="p-4">Variedad</th>
                  
                  <th 
                    className="p-4 cursor-pointer hover:bg-surface-container-high transition-colors text-left"
                    onClick={() => toggleSort('date')}
                  >
                    <span className="flex items-center gap-1">
                      Fecha
                      <ArrowUpDown className="w-3.5 h-3.5 text-secondary" />
                    </span>
                  </th>
                  
                  <th 
                    className="p-4 cursor-pointer hover:bg-surface-container-high transition-colors"
                    onClick={() => toggleSort('colonization')}
                  >
                    <span className="flex items-center gap-1">
                      Colonización
                      <ArrowUpDown className="w-3.5 h-3.5 text-secondary" />
                    </span>
                  </th>
                  
                  <th className="p-4">Abundancia</th>
                  
                  <th 
                    className="p-4 cursor-pointer hover:bg-surface-container-high transition-colors"
                    onClick={() => toggleSort('confidence')}
                  >
                    <span className="flex items-center gap-1">
                      Confianza
                      <ArrowUpDown className="w-3.5 h-3.5 text-secondary" />
                    </span>
                  </th>
                  
                  <th className="p-4 pr-6 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/20 text-sm">
                {sortedList.map((item) => (
                  <tr 
                    key={item.id}
                    className="hover:bg-surface-container-high/20 transition-all cursor-pointer group"
                    onClick={() => onSelect(item.id)}
                  >
                    <td className="p-4 pl-6 font-mono font-semibold text-primary group-hover:underline">
                      {item.sampleId}
                    </td>
                    <td className="p-4">
                      <span className={`
                        px-2.5 py-1 rounded-full text-xs font-bold leading-none uppercase
                        ${item.variety === 'CCN-51' 
                          ? 'bg-tertiary-fixed text-on-tertiary-fixed-variant' 
                          : item.variety === 'Nacional' 
                          ? 'bg-secondary-fixed text-on-secondary-fixed' 
                          : 'bg-outline-variant/30 text-on-surface-variant'
                        }
                      `}>
                        {item.variety}
                      </span>
                    </td>
                    <td className="p-4 text-on-surface-variant font-medium">
                      {item.date}
                    </td>
                    <td className="p-4 font-extrabold text-primary">
                      {item.colonizationLevel}%
                    </td>
                    <td className="p-4">
                      <span className={`
                        px-2.5 py-1 rounded text-xs font-bold leading-none uppercase
                        ${item.abundanceCategory === 'Alta' 
                          ? 'bg-secondary-container text-on-secondary-container' 
                          : item.abundanceCategory === 'Media' 
                          ? 'bg-surface-container-high text-primary' 
                          : 'bg-error-container/20 text-error'
                        }
                      `}>
                        {item.abundanceCategory}
                      </span>
                    </td>
                    <td className="p-4 font-bold text-secondary">
                      {item.modelConfidence}%
                    </td>
                    <td className="p-4 pr-6 text-right font-semibold text-secondary" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-3.5">
                        <button 
                          onClick={() => onSelect(item.id)}
                          className="p-1.5 hover:bg-surface-container-high rounded text-secondary hover:text-primary transition-all cursor-pointer shadow-sm"
                          title="Revisar detalles del reporte"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        
                        <button 
                          onClick={() => onDelete(item.id)}
                          className="p-1.5 hover:bg-error-container/20 rounded text-outline hover:text-error transition-all cursor-pointer shadow-sm"
                          title="Eliminar registro"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      </div>
    </div>
  );
}
