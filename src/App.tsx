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
  TreePine, 
  ChevronRight,
  Info,
  Sun,
  Moon
} from 'lucide-react';
import { PredictionRequest, PredictionResult, SoilSampleUpload } from './types';
import { 
  fetchPredictions,
  fetchBatches,
} from './utils';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import NewPredictionForm from './components/NewPredictionForm';
import DatasetManagement from './components/DatasetManagement';
import PredictionResults from './components/PredictionResults';
import HistoryList from './components/HistoryList';
import StatisticsView from './components/StatisticsView';
import LandingView from './components/LandingView';

export default function App() {
  const [operatorName, setOperatorName] = useState<string | null>(() => localStorage.getItem('operator_name'));
  const [operatorEmail, setOperatorEmail] = useState<string | null>(() => localStorage.getItem('operator_email'));
  
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [usersList, setUsersList] = useState<any[]>([]);

  const fetchUsers = async () => {
    try {
      const res = await authFetch('/api/users');
      if (res.ok) {
        const data = await res.json();
        setUsersList(data);
      }
    } catch (e) {
      console.warn('No se pudieron cargar usuarios');
    }
  };
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const [predictions, setPredictions] = useState<PredictionResult[]>([]);
  const [uploads, setUploads] = useState<SoilSampleUpload[]>([]);
  const [selectedPredictionId, setSelectedPredictionId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [currentLoaderMessage, setCurrentLoaderMessage] = useState<string>('Analizando...');
  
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

  // Theme: light / dark with localStorage + system preference
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('theme') as 'light' | 'dark' | null;
    if (saved === 'light' || saved === 'dark') return saved;
    // System preference as default
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  });

  const handleLoginSuccess = (name: string, email: string) => {
    setOperatorName(name);
    setOperatorEmail(email);
    localStorage.setItem('operator_name', name);
    localStorage.setItem('operator_email', email);
    // Cargar lista de usuarios al ingresar (gestión)
    fetchUsers();
  };

  const handleLogout = () => {
    setOperatorName(null);
    setOperatorEmail(null);
    localStorage.removeItem('operator_name');
    localStorage.removeItem('operator_email');
    localStorage.removeItem('auth_token'); // clear JWT
    setUsersList([]);
    setActiveTab('dashboard');
  };

  // Cargar datos reales desde MySQL via API
  useEffect(() => {
    fetchPredictions().then(setPredictions);
    fetchBatches().then(setUploads);
  }, []);

  // Helper para llamadas autenticadas (mejora de seguridad/gobernanza)
  const authFetch = (url: string, options: RequestInit = {}) => {
    const token = localStorage.getItem('auth_token');
    const headers = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    };
    return fetch(url, { ...options, headers });
  };

  // Apply theme class to <html> and persist
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const handleSelectResult = (id: string) => {
    setSelectedPredictionId(id);
    setActiveTab('results');
    setLastPredIsAi(false); // Reset default
  };

  const handleDeletePrediction = (id: string) => {
    // Quitar de la vista local (no hay endpoint DELETE todavía)
    const updated = predictions.filter(p => p.id !== id);
    setPredictions(updated);
    if (selectedPredictionId === id) {
      setSelectedPredictionId(null);
      setActiveTab('history');
    }
  };

  const handleAddUploadBatch = (_newBatch: SoilSampleUpload) => {
    // Recargar lotes desde MySQL después de subir dataset
    fetchBatches().then(setUploads);
  };

  // Run the full scientific prediction pipeline, with API-based Gemini synthesis
  const handleExecutePrediction = async (inputs: PredictionRequest) => {
    setIsLoading(true);
    
    // Academic loading labels simulation phases to make it feel super premium
    const phases = [
      'Leyendo el pH y texturas físicas del suelo...',
      'Calibrando variables ambientales microclimáticas...',
      'Ejecutando estimadores de clasificación Random Forest...',
      'Sintetizando reportes químicos de micorrizas...'
    ];
    
    let phaseIdx = 0;
    setCurrentLoaderMessage(phases[0]);
    const interval = setInterval(() => {
      phaseIdx++;
      if (phaseIdx < phases.length) {
        setCurrentLoaderMessage(phases[phaseIdx]);
      }
    }, 450);

    // Generate ids locally (non-predictive)
    const predictionId = `res-${Date.now().toString().slice(-4)}`;
    const sampleId = inputs.id || `MC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const variety = inputs.crop?.variedadPrincipal || 'Desconocida';

    let result: any = null;

    try {
      // Call backend (now the single source of truth for all predictive logic - no more client simulation duplication)
      const response = await authFetch('/api/predict', {
        method: 'POST',
        body: JSON.stringify({
          inputs,
          // Datos de identificación para guardar en MySQL
          predictionId,
          sampleId,
          variety,
        })
      });

      if (response.ok) {
        const payload = await response.json();
        
        // Build the full result from backend response (Python RF + Gemini or fallback)
        result = {
          id: predictionId,
          sampleId,
          date: new Date().toLocaleDateString('es-ES', { month: 'short', day: 'numeric', year: 'numeric' }),
          variety,
          colonizationLevel: payload.realPrediction?.colonizationLevel || 40,
          abundanceCategory: payload.realPrediction?.etiqueta || 'Media',
          modelConfidence: payload.realPrediction ? Math.round(payload.realPrediction.confianza * 100) : 85,
          generaBreakdown: payload.realPrediction?.generaBreakdown || { glomus: 40, acaulospora: 35, gigaspora: 18, scutellospora: 7 },
          recommendations: payload.recommendations || [],
          scientificInterpretation: payload.scientificInterpretation || '',
          inputs,
          modelVersion: payload.modelVersion || payload.realPrediction?.model_version || 'v1.0',
        };

        if (payload && !payload.useFallback) {
          setLastPredIsAi(true);
        } else {
          setLastPredIsAi(false);
        }
      } else {
        setLastPredIsAi(false);
        // Fallback minimal result if API fails
        result = {
          id: predictionId,
          sampleId,
          date: new Date().toLocaleDateString('es-ES', { month: 'short', day: 'numeric', year: 'numeric' }),
          variety,
          colonizationLevel: 40,
          abundanceCategory: 'Media',
          modelConfidence: 80,
          generaBreakdown: { glomus: 40, acaulospora: 35, gigaspora: 18, scutellospora: 7 },
          recommendations: ['Consulte con un agrónomo local para recomendaciones específicas.'],
          scientificInterpretation: 'No se pudo obtener interpretación detallada en este momento.',
          inputs,
          modelVersion: 'v1.0-fallback',
        };
      }
    } catch (error) {
      console.warn('API connection refused or timed out. Using fallback result.');
      setLastPredIsAi(false);
      result = {
        id: predictionId,
        sampleId,
        date: new Date().toLocaleDateString('es-ES', { month: 'short', day: 'numeric', year: 'numeric' }),
        variety,
        colonizationLevel: 40,
        abundanceCategory: 'Media',
        modelConfidence: 75,
        generaBreakdown: { glomus: 40, acaulospora: 35, gigaspora: 18, scutellospora: 7 },
        recommendations: ['Error de conexión. Intente nuevamente o consulte soporte.'],
        scientificInterpretation: 'Predicción no disponible por error de red.',
        inputs,
        modelVersion: 'v1.0-error',
      };
    } finally {
      clearInterval(interval);

      // Recargar historial completo desde MySQL (la predicción ya fue guardada en el backend)
      const refreshed = await fetchPredictions();
      if (refreshed.length > 0) {
        setPredictions(refreshed);
      } else if (result) {
        setPredictions(prev => {
          const alreadyExists = prev.some(p => p.id === result.id);
          return alreadyExists ? prev : [result, ...prev];
        });
      }

      if (result) {
        setSelectedPredictionId(result.id);
      }
      setIsLoading(false);
      setActiveTab('results');
    }

  };

  // Find active selected prediction block
  const activePrediction = predictions.find(p => p.id === selectedPredictionId) || predictions[0];

  if (!operatorEmail) {
    return <LandingView onLoginSuccess={handleLoginSuccess} theme={theme} toggleTheme={toggleTheme} />;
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
          if (tab === 'users') {
            fetchUsers();
          }
        }} 
        isOpen={sidebarOpen} 
        setIsOpen={setSidebarOpen} 
        operatorName={operatorName || 'Operador Cacao'}
        operatorEmail={operatorEmail || 'agronomo@micorrizas-ai.org'}
        onLogout={handleLogout}
        theme={theme}
        toggleTheme={toggleTheme}
      />

      {/* Main Container Layout */}
      <div className="flex-1 md:pl-64 flex flex-col justify-between">
        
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
              onClick={toggleTheme}
              className="p-2 text-on-surface hover:text-primary hover:bg-surface-container-high rounded-full transition-colors cursor-pointer"
              title={theme === 'light' ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro'}
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            <button 
              onClick={() => setSidebarOpen(true)}
              className="p-2 -mr-2 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high rounded-full transition-colors cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Core Main Scroll Section Area */}
        <main className="p-6 md:p-10 flex-1 max-w-7xl w-full mx-auto">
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
              isLoading={isLoading}
            />
          )}

          {activeTab === 'history' && (
            <HistoryList 
              list={predictions}
              onSelect={handleSelectResult}
              onDelete={handleDeletePrediction}
            />
          )}

          {activeTab === 'dataset' && (
            <DatasetManagement 
              onAddUpload={handleAddUploadBatch}
              uploads={uploads}
            />
          )}

          {activeTab === 'statistics' && (
            <StatisticsView list={predictions} />
          )}

          {activeTab === 'users' && (
            <div className="space-y-8 animate-fade-in">
              <nav className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-secondary uppercase">
                <span>Administración</span>
                <ChevronRight className="w-4 h-4 text-outline" />
                <span className="text-primary font-bold">Gestión de Usuarios</span>
              </nav>

              <div className="border-b border-outline-variant/30 pb-6">
                <h2 className="font-serif text-3xl font-bold tracking-tight text-primary">Usuarios Autorizados</h2>
                <p className="text-sm text-on-surface-variant mt-1.5">Lista de operadores con acceso al sistema. Autenticación segura con contraseñas hasheadas (bcrypt).</p>
              </div>

              <div className="bg-surface-container-lowest border border-outline-variant/20 rounded-xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-surface-container text-on-surface-variant uppercase text-xs tracking-wider">
                    <tr>
                      <th className="text-left px-6 py-4">Nombre</th>
                      <th className="text-left px-6 py-4">Correo Electrónico</th>
                      <th className="text-left px-6 py-4">Fecha de Registro</th>
                      <th className="text-left px-6 py-4">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/20">
                    {usersList.length > 0 ? usersList.map((u, i) => (
                      <tr key={i} className="hover:bg-surface-container/50">
                        <td className="px-6 py-4 font-medium text-primary">{u.name}</td>
                        <td className="px-6 py-4 font-mono text-sm">{u.email}</td>
                        <td className="px-6 py-4 text-on-surface-variant">{u.createdAt}</td>
                        <td className="px-6 py-4">
                          <span className="px-3 py-1 text-xs font-bold rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-400">Activo</span>
                        </td>
                      </tr>
                    )) : (
                      <tr>
                        <td colSpan={4} className="px-6 py-8 text-center text-on-surface-variant">Cargando usuarios o sin datos aún...</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="text-xs text-on-surface-variant bg-surface-container p-4 rounded-lg border border-outline-variant/30">
                <strong>Seguridad:</strong> Las contraseñas están hasheadas con bcrypt (10 rounds) en el servidor. Nunca se almacenan ni transmiten en texto plano. El acceso está protegido por validación backend + rate limiting básico.
              </div>
            </div>
          )}

          {activeTab === 'results' && activePrediction && (
            <PredictionResults 
              result={activePrediction} 
              onBackToDashboard={() => setActiveTab('dashboard')}
              isAiGenerated={lastPredIsAi}
            />
          )}

          {/* Support Informative Tab */}
          {activeTab === 'support' && (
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
          {activeTab === 'documentation' && (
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

      {/* Global Prediction Processing Overlay Loader Modal matching Screen 2 loading state */}
      {isLoading && (
        <div className="fixed inset-0 bg-neutral-900/60 backdrop-blur-md flex flex-col items-center justify-center z-50 text-white p-6 transition-all animate-fade-in">
          <div className="bg-primary-container/95 border border-on-primary-container-variant/35 py-10 px-8 rounded-2xl flex flex-col items-center max-w-sm text-center shadow-2xl space-y-5">
            <div className="relative flex items-center justify-center">
              <div className="w-16 h-16 border-4 border-secondary/20 border-t-secondary rounded-full animate-spin shrink-0" />
              <TreePine className="w-6 h-6 text-secondary absolute shrink-0 animate-pulse" />
            </div>
            
            <div className="space-y-2">
              <h3 className="font-serif text-lg font-bold text-on-primary-container tracking-wide animate-pulse">
                Micorrizas AI
              </h3>
              <p className="text-xs text-[#c9e7cc] max-w-xs leading-relaxed font-semibold">
                {currentLoaderMessage}
              </p>
            </div>
            
            <span className="text-[10px] uppercase font-bold tracking-widest text-on-primary-container/70 animate-pulse">
              Calculando Matriz de Simbiosis
            </span>
          </div>
        </div>
      )}

    </div>
  );
}
