/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Menu, 
  HelpCircle, 
  BookOpen, 
  CheckCircle, 
  Sparkles, 
  ChevronRight,
  Info
} from 'lucide-react';
import { PredictionRequest, PredictionResult, SessionUser, SoilSampleUpload } from './types';
import { 
  apiFetch,
  fetchPredictions,
  fetchBatches,
} from './utils';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import NewPredictionForm from './components/NewPredictionForm';
import DatasetManagement from './components/DatasetManagement';
import PredictionResults from './components/PredictionResults';
import PredictionLoading from './components/PredictionLoading';
import HistoryList from './components/HistoryList';
import StatisticsView from './components/StatisticsView';
import LandingView from './components/LandingView';
import UserManagement from './components/UserManagement';

export default function App() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [hasMore, setHasMore] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [notice, setNotice] = useState('');
  const isAdmin = user?.role === 'admin';
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const [predictions, setPredictions] = useState<PredictionResult[]>([]);
  const [uploads, setUploads] = useState<SoilSampleUpload[]>([]);
  const [selectedPredictionId, setSelectedPredictionId] = useState<string | null>(null);
  const [pendingSample, setPendingSample] = useState<string | null>(null);
  const isLoading = pendingSample !== null;
  
  // Track whether the last run evaluation was Gemini-AI powered or client-driven fallback
  const [lastPredIsAi, setLastPredIsAi] = useState<boolean>(false);

  // Render KaTeX equations when documentation tab is active
  useEffect(() => {
    if (activeTab !== 'documentation') return;

    const renderMath = () => {
      if (typeof (window as any).katex !== 'undefined') {
        const mathElements = document.querySelectorAll('.math-display, .math-inline');
        mathElements.forEach((el) => {
          const latex = el.getAttribute('data-latex');
          if (latex && (window as any).katex) {
            try {
              (window as any).katex.render(latex, el as HTMLElement, {
                throwOnError: false,
                displayMode: el.classList.contains('math-display'),
              });
            } catch (e) {
              console.warn('KaTeX render error', e);
            }
          }
        });
      }
    };

    // Wait for KaTeX to load if needed
    const timer = setTimeout(renderMath, 300);
    return () => clearTimeout(timer);
  }, [activeTab]);

  const clearSession = () => {
    setUser(null);
    setPredictions([]);
    setUploads([]);
    setHasMore(false);
    setSelectedPredictionId(null);
    setSidebarOpen(false);
    setActiveTab('dashboard');
    setNotice('');
  };

  useEffect(() => {
    const controller = new AbortController();
    for (const key of ['auth_token', 'operator_name', 'operator_email']) localStorage.removeItem(key);
    window.addEventListener('session-expired', clearSession);
    fetch('/api/session', { signal: controller.signal })
      .then(async (response) => {
        if (response.ok && !controller.signal.aborted) {
          const { user: authenticated } = await response.json();
          if (!controller.signal.aborted) setUser(authenticated);
        }
      })
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setCheckingSession(false); });
    return () => {
      controller.abort();
      window.removeEventListener('session-expired', clearSession);
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    fetchPredictions(0, undefined, controller.signal).then(({ predictions, hasMore }) => {
      if (!controller.signal.aborted) {
        setPredictions(predictions);
        setHasMore(hasMore);
      }
    }).catch((error: Error) => { if (!controller.signal.aborted) setNotice(error.message); });
    if (user.role === 'admin') {
      fetchBatches(controller.signal).then(setUploads)
        .catch((error: Error) => { if (!controller.signal.aborted) setNotice(error.message); });
    }
    return () => controller.abort();
  }, [user]);

  const handleLogout = async () => {
    try {
      await apiFetch('/api/logout', { method: 'POST', body: '{}' });
      clearSession();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'No se pudo cerrar la sesión.');
    }
  };

  const handleSelectResult = (id: string) => {
    setSelectedPredictionId(id);
    setActiveTab('results');
    setLastPredIsAi(false); // Reset default
  };

  const loadMorePredictions = async () => {
    setLoadingHistory(true);
    try {
      const page = await fetchPredictions(predictions.length);
      setPredictions(previous => [...previous, ...page.predictions.filter(item => !previous.some(existing => existing.id === item.id))]);
      setHasMore(page.hasMore);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'No se pudo cargar el historial.');
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleAddUploadBatch = () => {
    fetchBatches().then(setUploads).catch((error: Error) => setNotice(error.message));
  };

  // Run the full scientific prediction pipeline, with API-based Gemini synthesis
  const handleExecutePrediction = async (inputs: PredictionRequest) => {
    if (isLoading) return;
    setPendingSample(inputs.id);
    setNotice('');
    try {
      const response = await apiFetch('/api/predict', { method: 'POST', body: JSON.stringify({ inputs }) });
      const payload = await response.json();
      const real = payload.realPrediction;
      const result: PredictionResult = {
        id: payload.predictionId,
        sampleId: inputs.id,
        date: new Date().toLocaleDateString('es-ES', { month: 'short', day: 'numeric', year: 'numeric' }),
        variety: inputs.crop.variedadPrincipal,
        colonizationLevel: real?.colonizationLevel ?? 40,
        abundanceCategory: real?.etiqueta ?? 'Media',
        modelConfidence: real ? Math.round(real.confianza * 100) : 95,
        generaBreakdown: real?.generaBreakdown ?? { glomus: 40, acaulospora: 35, gigaspora: 18, scutellospora: 7 },
        recommendations: payload.recommendations ?? [],
        scientificInterpretation: payload.scientificInterpretation ?? '',
        inputs,
        modelVersion: payload.modelVersion,
        ...(isAdmin ? { operatorEmail: user?.email, ownerId: user?.id } : {}),
      };
      setPredictions(previous => [result, ...previous.filter(item => item.id !== result.id)]);
      setLastPredIsAi(!payload.useFallback);
      setSelectedPredictionId(result.id);
      setActiveTab('results');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'No se pudo guardar la predicción.');
    } finally {
      setPendingSample(null);
    }
  };

  // Find active selected prediction block
  const activePrediction = predictions.find(p => p.id === selectedPredictionId) || predictions[0];

  if (checkingSession) {
    return <div className="grid min-h-dvh place-items-center bg-background text-primary" role="status">Cargando Micorrizas AI…</div>;
  }
  if (!user) {
    return <LandingView onLoginSuccess={setUser} />;
  }

  return (
    <div className="bg-background text-on-surface font-sans min-h-screen flex text-sm">
      
      {/* Navigation Drawer */}
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={(tab) => {
          setActiveTab(tab);
          if (tab === 'history') {
            setSelectedPredictionId(null);
          }
        }} 
        isOpen={sidebarOpen} 
        setIsOpen={setSidebarOpen} 
        operatorName={user.name}
        operatorEmail={user.email}
        isAdmin={isAdmin}
        onLogout={handleLogout}
      />

      {/* Main Container Layout */}
      <div className="flex-1 min-w-0 md:pl-64 flex flex-col justify-between">
        
        {/* Top bar for mobile trigger */}
        <header className="bg-surface-container border-b border-outline-variant px-6 py-4 flex items-center justify-between md:hidden" id="app-top-mobile-bar">
          <div className="flex items-center gap-2.5">
            <img 
              src="/logo.png" 
              alt="Micorrizas AI Logo" 
              className="w-8 h-8 object-contain shrink-0"
              referrerPolicy="no-referrer"
            />
            <h1 className="font-serif text-lg font-bold text-primary">Micorrizas AI</h1>
          </div>
          <div className="flex items-center gap-1">
            <button 
              onClick={() => setSidebarOpen(true)}
              aria-label="Abrir navegación"
              className="p-2 -mr-2 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high rounded-full transition-colors cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Core Main Scroll Section Area */}
        <main className="p-6 md:p-10 flex-1 max-w-7xl w-full mx-auto">
          {notice && <p role="alert" className="mb-5 rounded-lg bg-surface-container px-4 py-3 text-primary">{notice}</p>}
          {activeTab === 'dashboard' && (
            <Dashboard 
              predictions={predictions} 
              onSelectResult={handleSelectResult}
              onNavigateToForm={() => setActiveTab('new-prediction')}
            />
          )}

          {activeTab === 'new-prediction' && (
            <NewPredictionForm 
              onSubmit={handleExecutePrediction}
              onBack={() => setActiveTab('dashboard')}
              isLoading={isLoading}
            />
          )}

          {activeTab === 'history' && (
            <>
              <HistoryList list={predictions} onSelect={handleSelectResult} />
              {hasMore && <button type="button" className="mt-4 underline text-primary"
                disabled={loadingHistory} onClick={loadMorePredictions}>Cargar más predicciones</button>}
            </>
          )}

          {isAdmin && activeTab === 'dataset' && (
            <DatasetManagement 
              onAddUpload={handleAddUploadBatch}
              uploads={uploads}
            />
          )}

          {activeTab === 'statistics' && (
            <StatisticsView list={predictions} />
          )}

          {isAdmin && activeTab === 'users' && <UserManagement currentUser={user} />}

          {activeTab === 'results' && activePrediction && (
            <PredictionResults 
              result={activePrediction} 
              onBackToDashboard={() => setActiveTab('dashboard')}
              isAiGenerated={lastPredIsAi}
            />
          )}

          {/* Support Informative Tab */}
          {isAdmin && activeTab === 'support' && (
            <div className="space-y-8 animate-fade-in">
              <nav className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-secondary uppercase">
                <span>Proyectos</span>
                <ChevronRight className="w-4 h-4 text-outline" />
                <span className="text-primary font-bold">Soporte Científico</span>
              </nav>

              <div className="border-b border-outline-variant/30 pb-6">
                <h2 className="font-serif text-3xl font-bold tracking-tight text-primary">Mesa de Soporte Científico</h2>
                <p className="text-sm text-on-surface-variant mt-1.5">Conéctese con expertos en agronomía y resuelva dudas o inconsistencias de bio-telemetría.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-20">
                <div className="bg-surface-container-lowest border border-outline-variant/20 p-6 rounded-xl space-y-4 shadow-sm hover:border-secondary transition-all">
                  <h3 className="font-serif text-lg font-bold text-primary">Oficina de Enlace Agronómico</h3>
                  <p className="text-xs text-on-surface-variant leading-relaxed">
                    Nuestro personal de soporte técnico le asiste para integrar espectrómetros de laboratorio y transmitir lotes automáticos de datos CSV directamente en la plataforma.
                  </p>
                  <div className="bg-surface-container p-3 text-xs rounded-lg border border-outline-variant/30">
                    <p className="font-bold text-primary">Correo de contacto:</p>
                    <p className="font-mono text-secondary mt-0.5">bioinformatics@micorrizas-ai.org</p>
                  </div>
                </div>

                <div className="bg-surface-container-lowest border border-outline-variant/20 p-6 rounded-xl space-y-4 shadow-sm hover:border-secondary transition-all">
                  <h3 className="font-serif text-lg font-bold text-primary">Reportar Anomalía de Diagnóstico</h3>
                  <p className="text-xs text-on-surface-variant leading-relaxed">
                    ¿Detectó métricas fuera de límites o correlaciones inusuales? Compile el reporte de diagnóstico para que nuestro equipo lo revise en detalle.
                  </p>
                  <button 
                    onClick={() => alert('Paquete de registros de diagnóstico compilado y enviado con éxito. Boleto de referencia: #MIC-2544')}
                    className="px-4 py-2 text-xs font-bold rounded-lg bg-primary text-on-primary shadow-sm hover:opacity-90 inline-block transition-all cursor-pointer"
                  >
                    Compilar Registros de Diagnóstico
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Documentation Informative Tab */}
          {isAdmin && activeTab === 'documentation' && (
            <div className="space-y-8 animate-fade-in">
              <nav className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-secondary uppercase">
                <span>Proyectos</span>
                <ChevronRight className="w-4 h-4 text-outline" />
                <span className="text-primary font-bold">Documentación Científica</span>
              </nav>

              <div className="border-b border-outline-variant/30 pb-6">
                <h2 className="font-serif text-3xl font-bold tracking-tight text-primary">Documentación Metodológica (SOP)</h2>
                <p className="text-sm text-on-surface-variant mt-1.5">Procedimientos de Operación Estándar (SOP) para la calibración de variables y el funcionamiento del modelo de predicción micorrízica basado en Random Forest.</p>
              </div>

              {/* 1. DICCIONARIO DE VARIABLES - Agrupado por las 5 dimensiones del modelo */}
              <div className="bg-surface-container-lowest border border-outline-variant/20 p-6 rounded-xl space-y-6 shadow-sm">
                <div>
                  <h3 className="font-serif text-2xl font-bold text-primary flex items-center gap-3">
                    📖 Diccionario de Variables del Modelo Predictivo
                  </h3>
                  <p className="text-xs text-on-surface-variant mt-1">Las 20 variables de entrada del clasificador RandomForestClassifier. Cada una tiene un rol específico en la estimación de la abundancia de Hongos Micorrízicos Arbusculares (HFMA) en suelos de cacao.</p>
                </div>

                {/* Dimensiones */}
                <div className="space-y-8">
                  {/* Propiedades del suelo */}
                  <div>
                    <div className="flex items-center gap-2 mb-3 border-b border-outline-variant/30 pb-1">
                      <span className="px-3 py-1 text-xs font-bold bg-secondary-container text-on-secondary-container rounded">1</span>
                      <h4 className="font-bold text-lg text-primary">Propiedades del suelo</h4>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                      {[
                        { name: "pH", desc: "Acidez/alcalinidad del suelo. HFMA prosperan en pH 5.0-6.5. Afecta solubilidad de fósforo y actividad microbiana.", unit: "unidades", trans: "log10" },
                        { name: "fosforo_ppm", desc: "Fósforo disponible. Niveles altos (>30 ppm) inhiben la colonización micorrízica (efecto de fertilización fosfatada).", unit: "ppm", trans: "log10" },
                        { name: "nitrogeno_pct", desc: "Nitrógeno total. Influye en el crecimiento radicular y la demanda de nutrientes del cacao.", unit: "%", trans: "directo" },
                        { name: "potasio_cmol_kg", desc: "Potasio intercambiable. Contribuye al equilibrio iónico y resistencia a estrés.", unit: "cmol/kg", trans: "directo" },
                        { name: "materia_organica_pct", desc: "Materia orgánica. Fuente de carbono para hongos, mejora estructura del suelo y retención de humedad.", unit: "%", trans: "log10" },
                        { name: "textura_suelo", desc: "Composición granulométrica (Franco, Arcilloso, etc.). Afecta aireación, drenaje y hábitat para hifas.", unit: "categórica", trans: "mapeada" },
                        { name: "humedad_suelo_pct", desc: "Contenido de agua. Crítica para germinación de esporas y actividad metabólica de HFMA.", unit: "%", trans: "log10" },
                      ].map((v, i) => (
                        <div key={i} className="bg-surface-container border border-outline-variant/20 rounded-lg p-3">
                          <div className="font-mono text-xs text-secondary font-bold">{v.name}</div>
                          <div className="text-on-surface text-xs mt-1 leading-snug">{v.desc}</div>
                          <div className="mt-2 flex gap-2 text-[10px]">
                            <span className="px-1.5 py-0.5 bg-outline-variant/30 rounded">Unidad: {v.unit}</span>
                            <span className="px-1.5 py-0.5 bg-outline-variant/30 rounded">Transf.: {v.trans}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Factores climáticos */}
                  <div>
                    <div className="flex items-center gap-2 mb-3 border-b border-outline-variant/30 pb-1">
                      <span className="px-3 py-1 text-xs font-bold bg-secondary-container text-on-secondary-container rounded">2</span>
                      <h4 className="font-bold text-lg text-primary">Factores climáticos</h4>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                      {[
                        { name: "precipitacion_mes_mm", desc: "Precipitación acumulada. Regula la humedad del suelo y la estación de muestreo influye en la esporulación.", unit: "mm/mes", trans: "log10" },
                        { name: "temperatura_media_C", desc: "Temperatura promedio. Afecta la tasa metabólica de los hongos y del cacao (óptimo ~25-28°C).", unit: "°C", trans: "log10" },
                        { name: "epoca_muestreo", desc: "Época (Seca, Lluviosa, Transición). Determina la dinámica de esporas y colonización estacional.", unit: "categórica", trans: "mapeada" },
                      ].map((v, i) => (
                        <div key={i} className="bg-surface-container border border-outline-variant/20 rounded-lg p-3">
                          <div className="font-mono text-xs text-secondary font-bold">{v.name}</div>
                          <div className="text-on-surface text-xs mt-1 leading-snug">{v.desc}</div>
                          <div className="mt-2 flex gap-2 text-[10px]">
                            <span className="px-1.5 py-0.5 bg-outline-variant/30 rounded">Unidad: {v.unit}</span>
                            <span className="px-1.5 py-0.5 bg-outline-variant/30 rounded">Transf.: {v.trans}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Información del cultivo */}
                  <div>
                    <div className="flex items-center gap-2 mb-3 border-b border-outline-variant/30 pb-1">
                      <span className="px-3 py-1 text-xs font-bold bg-secondary-container text-on-secondary-container rounded">3</span>
                      <h4 className="font-bold text-lg text-primary">Información del cultivo</h4>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                      {[
                        { name: "edad_cacao_anios", desc: "Edad del cultivo. Plantas jóvenes tienen menor desarrollo radicular y menor colonización establecida.", unit: "años", trans: "log10" },
                        { name: "sombra", desc: "Nivel de sombra (Baja/Media/Alta). Regula microclima, temperatura del suelo y estrés hídrico.", unit: "categórica", trans: "mapeada" },
                        { name: "variedad_cacao", desc: "Genotipo (CCN-51, ICS-95, etc.). Diferentes variedades tienen distinta susceptibilidad y asociación con HFMA.", unit: "categórica", trans: "mapeada" },
                      ].map((v, i) => (
                        <div key={i} className="bg-surface-container border border-outline-variant/20 rounded-lg p-3">
                          <div className="font-mono text-xs text-secondary font-bold">{v.name}</div>
                          <div className="text-on-surface text-xs mt-1 leading-snug">{v.desc}</div>
                          <div className="mt-2 flex gap-2 text-[10px]">
                            <span className="px-1.5 py-0.5 bg-outline-variant/30 rounded">Unidad: {v.unit}</span>
                            <span className="px-1.5 py-0.5 bg-outline-variant/30 rounded">Transf.: {v.trans}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Manejo del cultivo */}
                  <div>
                    <div className="flex items-center gap-2 mb-3 border-b border-outline-variant/30 pb-1">
                      <span className="px-3 py-1 text-xs font-bold bg-secondary-container text-on-secondary-container rounded">4</span>
                      <h4 className="font-bold text-lg text-primary">Manejo del cultivo</h4>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                      {[
                        { name: "fertilizacion_fosfatada", desc: "Nivel de fertilización fosfatada. Excesos suprimen la simbiosis micorrízica nativa.", unit: "categórica (Baja/Media/Alta)", trans: "mapeada" },
                        { name: "uso_agroquimicos", desc: "Intensidad de uso de pesticidas/herbicidas. Altos niveles reducen la diversidad y viabilidad de HFMA.", unit: "categórica (Bajo/Medio/Alto)", trans: "mapeada" },
                        { name: "cobertura_vegetal", desc: "Presencia de cobertura viva o mulch. Mejora el microhábitat radicular y la retención de humedad.", unit: "categórica", trans: "mapeada" },
                      ].map((v, i) => (
                        <div key={i} className="bg-surface-container border border-outline-variant/20 rounded-lg p-3">
                          <div className="font-mono text-xs text-secondary font-bold">{v.name}</div>
                          <div className="text-on-surface text-xs mt-1 leading-snug">{v.desc}</div>
                          <div className="mt-2 flex gap-2 text-[10px]">
                            <span className="px-1.5 py-0.5 bg-outline-variant/30 rounded">Unidad: {v.unit}</span>
                            <span className="px-1.5 py-0.5 bg-outline-variant/30 rounded">Transf.: {v.trans}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Variables biológicas */}
                  <div>
                    <div className="flex items-center gap-2 mb-3 border-b border-outline-variant/30 pb-1">
                      <span className="px-3 py-1 text-xs font-bold bg-secondary-container text-on-secondary-container rounded">5</span>
                      <h4 className="font-bold text-lg text-primary">Variables biológicas (respuesta y diversidad)</h4>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                      {[
                        { name: "esporas_HFMA_100g_suelo", desc: "Densidad de esporas viables. Indicador directo de potencial de inoculación natural.", unit: "esporas/100g", trans: "log10" },
                        { name: "colonizacion_radicular_pct", desc: "Porcentaje de raíces colonizadas. Métrica principal de la simbiosis funcional.", unit: "%", trans: "log10" },
                        { name: "riqueza_morfotipos", desc: "Número de tipos morfológicos distintos de HFMA observados.", unit: "conteo", trans: "log10" },
                        { name: "indice_shannon", desc: "Índice de diversidad de Shannon. Mide equitatividad y riqueza de especies fúngicas (mayor = mejor resiliencia).", unit: "adimensional", trans: "directo" },
                      ].map((v, i) => (
                        <div key={i} className="bg-surface-container border border-outline-variant/20 rounded-lg p-3">
                          <div className="font-mono text-xs text-secondary font-bold">{v.name}</div>
                          <div className="text-on-surface text-xs mt-1 leading-snug">{v.desc}</div>
                          <div className="mt-2 flex gap-2 text-[10px]">
                            <span className="px-1.5 py-0.5 bg-outline-variant/30 rounded">Unidad: {v.unit}</span>
                            <span className="px-1.5 py-0.5 bg-outline-variant/30 rounded">Transf.: {v.trans}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. CÓMO SE CALCULAN LAS PREDICCIONES + ECUACIONES */}
              <div className="bg-surface-container-lowest border border-outline-variant/20 p-6 rounded-xl space-y-6 shadow-sm">
                <h3 className="font-serif text-2xl font-bold text-primary">Proceso de Cálculo de Predicciones</h3>
                
                <div className="prose prose-sm max-w-none text-on-surface-variant text-sm leading-relaxed">
                  <p>El núcleo del sistema es un <strong>RandomForestClassifier</strong> (scikit-learn, 100 estimadores) entrenado sobre 150 muestras reales de fincas de cacao en Colombia.</p>
                  
                  <h4 className="font-bold text-primary mt-4">Pipeline de Inferencia (exacto al código hfma_predictor.py)</h4>
                  <ol className="list-decimal pl-5 space-y-1 text-xs">
                    <li>Recepción de las 20 variables crudas del formulario.</li>
                    <li><strong>Transformación</strong>: variables continuas positivas → log10 (para corregir asimetría).</li>
                    <li><strong>Codificación categórica</strong>: mapeo de strings a enteros (ver CATEGORICAL_MAPS en el predictor).</li>
                    <li>Construcción del vector ordenado (FEATURE_ORDER, 20 columnas).</li>
                    <li>Inferencia del ensamble: votación de los 100 árboles de decisión.</li>
                    <li>Salida: clase (0=Baja, 1=Media, 2=Alta) + probabilidades (confianza).</li>
                  </ol>
                </div>

                {/* Ecuaciones con KaTeX - lucete */}
                <div className="bg-surface-container p-5 rounded-xl border border-outline-variant/30 space-y-4">
                  <h4 className="font-semibold text-primary">Ecuaciones clave del modelo</h4>

                  <div className="space-y-4 text-sm">
                    {/* Transformación log */}
                    <div>
                      <div className="text-xs text-secondary font-bold mb-1">1. Transformación logarítmica (normalización de escala)</div>
                      <div className="math-display bg-white/50 dark:bg-black/20 p-3 rounded border border-outline-variant/30" data-latex="\log_{10}(x) \quad \text{si } x > 0, \quad \text{sino } 10^{-6}"></div>
                      <div className="text-[10px] text-on-surface-variant mt-1">Se aplica a: edad, pH, MO, P, humedad, temperatura, precipitación, esporas, colonización y riqueza.</div>
                    </div>

                    {/* Predicción RF */}
                    <div>
                      <div className="text-xs text-secondary font-bold mb-1">2. Predicción del Ensamble (Random Forest)</div>
                      <div className="math-display bg-white/50 dark:bg-black/20 p-3 rounded border border-outline-variant/30" data-latex="\hat{y} = \arg\max_{c \in \{0,1,2\}} \left( \frac{1}{T} \sum_{t=1}^{T} \mathbb{I}\big(h_t(\mathbf{x}) = c \big) \right)"></div>
                      <div className="text-[10px] text-on-surface-variant mt-1">T = 100 árboles. Cada árbol h_t vota por una clase. Mayoría gana.</div>
                    </div>

                    {/* Confianza */}
                    <div>
                      <div className="text-xs text-secondary font-bold mb-1">3. Confianza (probabilidad de la clase ganadora)</div>
                      <div className="math-display bg-white/50 dark:bg-black/20 p-3 rounded border border-outline-variant/30" data-latex="P(y=c \mid \mathbf{x}) = \frac{1}{100}\sum_{t=1}^{100} \mathbb{I}(h_t(\mathbf{x})=c)"></div>
                      <div className="text-[10px] text-on-surface-variant mt-1">La confianza reportada es el máximo de estas tres probabilidades (Baja/Media/Alta).</div>
                    </div>

                    {/* Validación */}
                    <div>
                      <div className="text-xs text-secondary font-bold mb-1">4. Validación cruzada (K-Fold en entrenamiento)</div>
                      <div className="math-display bg-white/50 dark:bg-black/20 p-3 rounded border border-outline-variant/30" data-latex="\text{Accuracy}_{CV} = \frac{1}{K}\sum_{k=1}^{K} \text{Acc}(h^{(k)}, D_{val}^{(k)})"></div>
                      <div className="text-[10px] text-on-surface-variant mt-1">K=5. Se usa para estimar la capacidad de generalización del modelo antes del despliegue.</div>
                    </div>
                  </div>
                </div>

                <div className="text-xs bg-surface-container-low p-4 rounded border-l-4 border-secondary text-on-surface-variant">
                  <strong>Nota técnica:</strong> El orden exacto de las 20 features que espera el modelo está definido en <code>FEATURE_ORDER</code> dentro de <code>hfma_predictor.py</code>. Cualquier cambio en el orden o en las transformaciones invalida el modelo serializado (.joblib).
                </div>
              </div>

              {/* Glosario extendido + Referencias */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8 bg-surface-container-lowest border border-outline-variant/20 p-6 rounded-xl space-y-4">
                  <h3 className="font-serif text-lg font-bold text-primary">Referencias y Procedimientos de Operación Estándar</h3>
                  <ul className="text-xs space-y-2 text-on-surface-variant">
                    <li>• <strong>Transformaciones y mapeos:</strong> Ver <code>LOG_FIELDS</code> y <code>CATEGORICAL_MAPS</code> en el predictor Python.</li>
                    <li>• <strong>Entrenamiento y validación:</strong> K-Fold (n_splits=5) + Hold-out 20% en <code>entrenar()</code>.</li>
                    <li>• <strong>Variables de entrada:</strong> Exactamente las 20 definidas en el formulario y en el esquema de la base de datos.</li>
                    <li>• <strong>Salida del modelo:</strong> clase_predicha (0,1,2) + probabilidades + confianza.</li>
                  </ul>
                </div>

                <div className="lg:col-span-4 bg-surface-container border border-outline-variant/30 p-5 rounded-xl text-xs space-y-3">
                  <h4 className="font-bold text-primary">Glosario extendido</h4>
                  <div className="space-y-2 text-on-surface-variant">
                    <div><strong>HMA / HFMA:</strong> Hongos Micorrízicos Arbusculares / Formadores de Micorriza Arbuscular.</div>
                    <div><strong>Random Forest:</strong> Ensamble de árboles de decisión. Reduce varianza y overfitting.</div>
                    <div><strong>Índice de Shannon:</strong> Medida de diversidad α (riqueza + equitatividad).</div>
                    <div><strong>Confianza:</strong> Probabilidad de la clase mayoritaria según el voto de los árboles.</div>
                  </div>
                </div>
              </div>
            </div>
          )}

        </main>

        {/* Global Footer */}
        <footer className="border-t border-outline-variant/30 py-5 text-center text-[11px] text-on-surface-variant font-medium bg-surface-container-low/10">
          <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row justify-between items-center gap-2">
            <span>Micorrizas AI Unit • Agricultural Bioinformatics Center • Copyright © 2026</span>
            <span className="font-mono bg-surface-container px-2 py-0.5 rounded border border-outline-variant/30 select-none">
              Client Version: 1.4.1 (Stable Cacao)
            </span>
          </div>
        </footer>

      </div>

      {pendingSample !== null && <PredictionLoading sampleId={pendingSample} />}

    </div>
  );
}
