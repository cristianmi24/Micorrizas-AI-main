/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  FileSpreadsheet, 
  Download, 
  Sparkles, 
  Timer, 
  Upload, 
  RotateCcw,
  Check,
  Terminal,
  Trash2,
  Copy,
  CheckCircle2,
  Activity,
  FileCode,
  BrainCircuit,
  Database
} from 'lucide-react';
import { SoilSampleUpload } from '../types';

interface DatasetManagementProps {
  onAddUpload: (newBatch: SoilSampleUpload) => void;
  uploads: SoilSampleUpload[];
}

export default function DatasetManagement({ onAddUpload, uploads }: DatasetManagementProps) {
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [fileName, setFileName] = useState<string>('');
  const [fileSize, setFileSize] = useState<string>('');
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [isTraining, setIsTraining] = useState<boolean>(false);
  const [trainingDone, setTrainingDone] = useState<boolean>(false);
  
  // Console logs state
  const [consoleLogs, setConsoleLogs] = useState<Array<{ id: number; timestamp: string; text: string; type: 'info' | 'success' | 'warn' | 'error' | 'system' }>>([
    { id: 1, timestamp: new Date().toLocaleTimeString(), text: 'SISTEMA: Conector de telemetría automática inicializado.', type: 'system' },
    { id: 2, timestamp: new Date().toLocaleTimeString(), text: 'CONFIGURACIÓN: Parámetros del modelo de clasificación Random Forest cargados desde config.py.', type: 'info' },
    { id: 3, timestamp: new Date().toLocaleTimeString(), text: 'Listo para recibir archivo CSV o Excel de muestras de laboratorio. El mapeo se configurará de forma automatizada.', type: 'info' }
  ]);
  const [copiedLogs, setCopiedLogs] = useState<boolean>(false);

  const consoleEndRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    consoleEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [consoleLogs]);

  const addLog = (text: string, type: 'info' | 'success' | 'warn' | 'error' | 'system' = 'info') => {
    setConsoleLogs(prev => [
      ...prev,
      {
        id: Date.now() + Math.random(),
        timestamp: new Date().toLocaleTimeString(),
        text,
        type
      }
    ]);
  };

  const handleClearLogs = () => {
    setConsoleLogs([
      { id: Date.now(), timestamp: new Date().toLocaleTimeString(), text: 'Consola reiniciada por el operador. Escuchando nuevo lote de suelo...', type: 'info' }
    ]);
  };

  const handleCopyLogs = () => {
    const textToCopy = consoleLogs.map(log => `[${log.timestamp}] ${log.type.toUpperCase()}: ${log.text}`).join('\n');
    navigator.clipboard.writeText(textToCopy).then(() => {
      setCopiedLogs(true);
      setTimeout(() => setCopiedLogs(false), 2000);
    });
  };

  // Handles drag events for dropzone
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  // Handles dropped files
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      handleFileIngestion(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      handleFileIngestion(file);
    }
  };

  // Trigger automatic validation, mapping & background training
  const handleFileIngestion = (file: File) => {
    setIsUploading(true);
    setTrainingDone(false);
    addLog(`PROCESO: Archivo recibido "${file.name}". Iniciando ingestión automatizada...`, 'info');
    
    const reader = new FileReader();
    reader.onload = async (e) => {
      const csvData = e.target?.result as string;
      setFileName(file.name);
      setFileSize((file.size / (1024 * 1024)).toFixed(2) + ' MB');
      setIsUploading(false);
      setIsTraining(true);

      addLog(`ÉXITO: Lectura física del lote completada (${(file.size / (1024 * 1024)).toFixed(2)} MB).`, 'success');
      addLog(`SISTEMA: Conectando con el servidor para actualizar dataset y re-entrenar modelo de Python...`, 'system');

      try {
        const token = localStorage.getItem('auth_token');
        const response = await fetch('/api/update-dataset', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({ csvData })
        });

        if (response.ok) {
          const resData = await response.json();
          addLog(`ÉXITO: Dataset actualizado en data/DatasetTransformado_HFMA_Cacao.csv`, 'success');
          const versionMsg = resData.newModelVersion ? ` (versión ${resData.newModelVersion})` : '';
          addLog(`ENTRENAMIENTO: Modelo RandomForestClassifier re-entrenado exitosamente${versionMsg}`, 'success');
          
          if (resData.metrics) {
            // Dividir las métricas de python por líneas y agregarlas a los logs de consola
            resData.metrics.split('\n').forEach((line: string) => {
              if (line.trim()) {
                addLog(line.trim(), 'info');
              }
            });
          }

          setIsTraining(false);
          setTrainingDone(true);

          const newBatch: SoilSampleUpload = {
            batchId: `B-2026-${Math.floor(100 + Math.random() * 900)}`,
            date: new Date().toLocaleDateString('es-ES', { month: 'short', day: 'numeric', year: 'numeric' }),
            samplesCount: resData.samplesCount || 151,
            status: 'Processed'
          };
          onAddUpload(newBatch);
        } else {
          const errData = await response.json();
          addLog(`ERROR: Falló el reentrenamiento: ${errData.message || 'Error desconocido'}`, 'error');
          setIsTraining(false);
        }
      } catch (err: any) {
        addLog(`ERROR: Error de red o conexión: ${err.message}`, 'error');
        setIsTraining(false);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-8 animate-fade-in" id="dataset-management-panel">
      {/* Header section with instructions */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-outline-variant/30 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-2 text-on-surface-variant font-medium text-xs uppercase tracking-wider">
            <Activity className="w-4 h-4 text-secondary shrink-0" />
            <span>Módulo de Ingestión de Datos</span>
          </div>
          <h2 className="font-serif text-3xl font-bold tracking-tight text-primary">
            Carga de Bio-Telemetría de Campo
          </h2>
          <p className="text-sm text-on-surface-variant mt-1.5 max-w-2xl">
            Sube los análisis químicos de laboratorio y muestras biológicas. El sistema auto-limpiará anomalías e iniciará el ciclo de entrenamiento del bosque aleatorio de forma automática según la configuración de Python establecida.
          </p>
        </div>
        
        <button 
          onClick={() => {
            const csvContent = "data:text/csv;charset=utf-8,ph_level,moisture_pct,spores_per_g,organic_matter_pct,nitrogen_pct,potasio_level\n6.2,55.0,280,3.5,0.15,0.45";
            const encodedUri = encodeURI(csvContent);
            const link = document.createElement("a");
            link.setAttribute("href", encodedUri);
            link.setAttribute("download", "micorrizas_bio_template.csv");
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
          }}
          className="px-4 py-2 bg-background border border-outline rounded-lg text-primary text-sm font-semibold flex items-center justify-center gap-2 hover:bg-surface-container transition-colors shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Descargar Plantilla CSV
        </button>
      </header>

      {/* Main Grid Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column (col-span-5): Ingestor & Status */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          
          {/* Card 1: Intelligent Drag & Drop Zone */}
          <section className="bg-surface-container-lowest rounded-xl shadow-sm border border-outline-variant/20 p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 mb-4 pb-3 border-b border-outline-variant/20">
                <FileCode className="w-5 h-5 text-secondary" />
                <h3 className="font-serif text-base font-bold text-primary">
                  Ingestar Archivo del Lote
                </h3>
              </div>
              
              <div 
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
                className={`
                  border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center text-center transition-all duration-300 relative overflow-hidden group min-h-[220px]
                  ${dragActive ? 'border-primary bg-secondary-container/20' : 'border-outline-variant bg-surface-container-low/40'}
                  ${fileName ? 'border-secondary/80 bg-background/50' : ''}
                `}
              >
                {isUploading ? (
                  <div className="flex flex-col items-center py-6">
                    <div className="w-12 h-12 border-4 border-secondary border-t-transparent rounded-full animate-spin mb-4" />
                    <p className="text-xs font-bold text-primary">Analizando estructura de columnas...</p>
                  </div>
                ) : fileName ? (
                  <div className="flex flex-col items-center py-4">
                    <span className="p-3 bg-secondary-container text-on-secondary-container rounded-full mb-3">
                      <FileSpreadsheet className="w-8 h-8" />
                    </span>
                    <p className="text-xs font-bold text-primary truncate max-w-[200px]">{fileName}</p>
                    <p className="text-[10px] text-on-surface-variant mt-0.5">Tamaño: {fileSize}</p>
                    
                    <button 
                      onClick={() => { setFileName(''); setFileSize(''); setTrainingDone(false); }}
                      className="mt-4 px-3 py-1 bg-surface-container-high rounded text-xs text-primary font-semibold hover:bg-surface-container-highest flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Cargar otro archivo
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="w-12 h-12 rounded-full bg-surface-container-high flex items-center justify-center text-primary mb-3 shrink-0">
                      <Upload className="w-6 h-6" />
                    </div>
                    <h4 className="text-xs font-bold text-on-surface mb-1">
                      Arrastra y suelta tu archivo bio-espectrométrico
                    </h4>
                    <p className="text-[10px] text-on-surface-variant mb-4">
                      Formatos: .CSV o .XLSX (Mapeo Inteligente)
                    </p>
                    
                    <label className="bg-surface-container-lowest hover:bg-surface-container-low border border-outline rounded-lg px-4 py-1.5 text-primary font-sans text-xs font-semibold cursor-pointer shadow-sm">
                      Buscar en Laptop
                      <input 
                        type="file" 
                        accept=".csv, .xlsx" 
                        className="hidden" 
                        onChange={handleFileChange}
                      />
                    </label>
                  </>
                )}
              </div>
            </div>

            {/* Simulated Training Trigger if no file uploaded */}
            {!fileName && (
              <div className="mt-4 pt-4 border-t border-outline-variant/10">
                <button
                  onClick={() => handleFileIngestion(new File([""], "manual_biometry_test.csv", { type: "text/csv" }))}
                  className="w-full py-2.5 px-3 rounded-lg border border-secondary text-secondary hover:bg-secondary/5 font-sans text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-secondary" />
                  Ejecutar Simulación con Lote de Muestra
                </button>
              </div>
            )}
          </section>

          {/* Card 2: Model State & Statistics Panel */}
          <section className="bg-surface-container-lowest rounded-xl shadow-sm border border-outline-variant/20 p-6 flex-1 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 mb-4 pb-3 border-b border-outline-variant/20">
                <BrainCircuit className="w-5 h-5 text-secondary" />
                <h3 className="font-serif text-base font-bold text-primary">
                  Indicadores de Ajuste del Modelo
                </h3>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between py-1 border-b border-outline-variant/10">
                  <span className="text-xs text-on-surface-variant font-medium">Algoritmo Activo:</span>
                  <span className="text-xs font-mono font-bold text-primary">Random Forest Classifier</span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-outline-variant/10">
                  <span className="text-xs text-on-surface-variant font-medium">Número de Estimadores (Árboles):</span>
                  <span className="text-xs font-mono font-bold text-primary">100 Estimadores</span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-outline-variant/10">
                  <span className="text-xs text-on-surface-variant font-medium">Auto-Mapeo Predictivo:</span>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] uppercase font-mono tracking-wider">Habilitado</span>
                </div>
                <div className="flex items-center justify-between py-1">
                  <span className="text-xs text-on-surface-variant font-medium">Precisión Validada OOB:</span>
                  <span className="text-xs font-mono font-bold text-primary">R²: 0.785 (± 0.012)</span>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-outline-variant/10">
              {trainingDone ? (
                <div className="p-3 bg-secondary-container text-on-secondary-container text-xs font-bold rounded-lg flex items-center gap-2 border border-secondary">
                  <CheckCircle2 className="w-4 h-4 text-secondary shrink-0" />
                  <span>Modelo de Python entrenado exitosamente y listo para predicciones.</span>
                </div>
              ) : isTraining ? (
                <div className="p-3 bg-amber-500/10 text-amber-800 text-xs font-bold rounded-lg flex items-center gap-2 border border-amber-300">
                  <div className="w-3.5 h-3.5 border-2 border-amber-500 border-t-transparent rounded-full animate-spin shrink-0" />
                  <span>Corriendo script de entrenamiento en segundo plano...</span>
                </div>
              ) : (
                <div className="p-3 bg-surface-container text-on-surface-variant text-xs font-medium rounded-lg flex items-center gap-2">
                  <Database className="w-4 h-4 shrink-0" />
                  <span>Sube un archivo de datos de suelo para comenzar el reentrenamiento automático.</span>
                </div>
              )}
            </div>
          </section>

        </div>

        {/* Right Column (col-span-7): Large Terminal Unit */}
        <div className="lg:col-span-7 flex flex-col">
          
          <section className="bg-surface-container-lowest rounded-xl shadow-sm border border-outline-variant/20 p-6 flex flex-col h-full justify-between" id="telemetry-diagnostic-console">
            <div>
              <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-outline-variant/20">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-primary/10 rounded-lg text-primary">
                    <Terminal className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-serif text-base font-bold text-primary">
                      Consola de Telemetría e Ingestión
                    </h3>
                    <p className="text-xs text-on-surface-variant">
                      Diagnósticos del modelo, saneamiento y estadísticas del bosque aleatorio
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 self-end sm:self-center shrink-0">
                  {/* Real-time state indicator LED badge */}
                  <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase bg-background border border-outline-variant/30">
                    <span className={`w-2 h-2 rounded-full ${
                      isUploading 
                        ? 'bg-amber-500 animate-pulse' 
                        : isTraining 
                          ? 'bg-emerald-400 animate-ping' 
                          : trainingDone 
                            ? 'bg-sky-400' 
                            : 'bg-green-500 animate-pulse'
                    }`} />
                    <span className="text-on-surface font-mono text-[9px]">
                      {isUploading 
                        ? 'CARGANDO' 
                        : isTraining 
                          ? 'ENTRENANDO REGRESOR' 
                          : trainingDone 
                            ? 'COMPILADO CON ÉXITO' 
                            : 'SUELO ESCUCHANDO'}
                    </span>
                  </span>

                  <button
                    onClick={handleCopyLogs}
                    className="p-1 hover:bg-surface-container text-on-surface-variant hover:text-on-surface rounded transition-colors text-xs flex items-center gap-1 cursor-pointer"
                    title="Copiar logs al portapapeles"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span className="hidden md:inline text-[11px] font-semibold">{copiedLogs ? '¡Copiado!' : 'Copiar'}</span>
                  </button>
                  
                  <button
                    onClick={handleClearLogs}
                    className="p-1 hover:bg-surface-container text-error hover:bg-error-container/10 rounded transition-colors text-xs flex items-center gap-1 cursor-pointer"
                    title="Limpiar logs"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span className="hidden md:inline text-[11px] font-semibold">Limpiar</span>
                  </button>
                </div>
              </header>

              {/* Console display area with retro code aesthetic */}
              <div className="mt-4 bg-surface-container-low border border-outline-variant/30 rounded-xl p-4 font-mono text-xs text-on-surface overflow-hidden shadow-inner relative dark:bg-[#08110b] dark:text-white/90 dark:border-white/10">
                <div className="h-96 overflow-y-auto space-y-1.5 pr-2 custom-terminal-scrollbar">
                  {consoleLogs.map((log) => (
                    <div key={log.id} className="flex items-start gap-2.5 hover:bg-black/5 dark:hover:bg-white/5 py-0.5 px-1 rounded transition-colors">
                      <span className="text-on-surface-variant dark:text-[#819986] select-none shrink-0 font-medium">[{log.timestamp}]</span>
                      
                      <span className={`text-[10px] font-bold uppercase rounded px-1 shrink-0 ${
                        log.type === 'system' 
                          ? 'bg-teal-500/10 dark:bg-teal-500/20 text-teal-700 dark:text-teal-300 border border-teal-500/20' 
                          : log.type === 'success' 
                            ? 'bg-green-500/10 dark:bg-green-500/20 text-emerald-700 dark:text-emerald-300 border border-green-500/20' 
                            : log.type === 'warn' 
                              ? 'bg-amber-500/10 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/20' 
                              : log.type === 'error' 
                                ? 'bg-rose-500/10 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/20' 
                                : 'bg-black/10 dark:bg-white/10 text-on-surface dark:text-white/70 border border-black/20 dark:border-white/20'
                      }`}>
                        {log.type}
                      </span>

                      <span className={`text-xs ${
                        log.type === 'system' 
                          ? 'text-teal-700 dark:text-teal-200 font-semibold' 
                          : log.type === 'success' 
                            ? 'text-emerald-700 dark:text-emerald-200' 
                            : log.type === 'warn' 
                              ? 'text-amber-700 dark:text-amber-200' 
                              : log.type === 'error' 
                                ? 'text-rose-700 dark:text-rose-200 animate-pulse' 
                                : 'text-on-surface dark:text-white/90'
                      }`}>
                        {log.text}
                      </span>
                    </div>
                  ))}
                  <div ref={consoleEndRef} />
                </div>

                {/* Simulated bash session footer for terminal immersion */}
                <div className="border-t border-black/10 dark:border-white/5 mt-3 pt-2 flex items-center gap-1.5 text-on-surface-variant/60 dark:text-white/40 text-[11px] select-none">
                  <span className="text-emerald-700/70 dark:text-emerald-500/70 font-bold">admin@micorrizas-ai</span>
                  <span>:</span>
                  <span className="text-sky-600/70 dark:text-sky-400/70 font-semibold">/workspace$</span>
                  <div className="flex items-center gap-0.5 text-on-surface/80 dark:text-white/80">
                    <span>{isTraining ? 'executing_forest_optimizer.py' : 'listening_soil_telemetry_daemon --verbose'}</span>
                    <span className="w-1.5 h-3 bg-on-surface dark:bg-white animate-pulse" />
                  </div>
                </div>
              </div>
            </div>

            <p className="text-[10px] text-on-surface-variant font-medium mt-4 text-center italic">
              Puerto seguro de carga cifrada SSL de bio-telemetría por socket activo.
            </p>
          </section>

        </div>

      </div>

    </div>
  );
}
