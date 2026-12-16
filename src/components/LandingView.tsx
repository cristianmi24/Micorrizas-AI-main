/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  Activity, ArrowLeft, ArrowRight, BarChart3, ClipboardList, Database, FileDown, FlaskConical,
  Network, SlidersHorizontal, Sprout, X,
} from 'lucide-react';
import type { SessionUser } from '../types';
import PasswordInput from './PasswordInput';
import ThemeSelector from './ThemeSelector';
import './LandingView.css';

const sections = ['Inicio', 'Características', 'Cómo funciona', 'Créditos'];

const features = [
  { icon: ClipboardList, title: 'Muestras de campo', text: 'Registra las mediciones de suelo, clima, cultivo y colonización de cada muestra.' },
  { icon: Network, title: 'Predicción Random Forest', text: 'Estima si la abundancia micorrízica es baja, media o alta y consulta la confianza del modelo.' },
  { icon: BarChart3, title: 'Panel de resultados', text: 'Explora la distribución de las categorías y compara los resultados de tus muestras.' },
  { icon: FileDown, title: 'Reportes descargables', text: 'Exporta resultados y consulta recomendaciones agronómicas cuando la interpretación con Gemini esté habilitada.' },
  { icon: Database, title: 'Historial de análisis', text: 'Recupera las mediciones ingresadas y la versión del modelo usada en cada predicción.' },
  { icon: FlaskConical, title: 'Gestión del modelo', text: 'El administrador puede cargar lotes, reentrenar el modelo y consultar las métricas de cada versión.' },
];

const steps = [
  { icon: ClipboardList, title: 'Registra una muestra', text: 'Completa el formulario con las mediciones obtenidas en campo o laboratorio.' },
  { icon: SlidersHorizontal, title: 'Preparamos las variables', text: 'El predictor transforma las mediciones y codifica las categorías para el modelo.' },
  { icon: Activity, title: 'Obtén una estimación', text: 'Random Forest clasifica la abundancia y calcula la confianza de la predicción.' },
  { icon: FileDown, title: 'Consulta el reporte', text: 'Revisa y descarga el resultado junto con las mediciones que lo originaron.' },
];

const team = [
  {
    name: 'Manuel Fernando Caro Piñeres',
    role: 'Director de Investigación y Asesor del Proyecto',
    initials: 'MFC',
    photo: '/MANUEL.png',
    description: 'Director de investigación, asesor del proyecto y miembro del Grupo de Investigación EDUTLAN. Responsable de la dirección científica, la supervisión metodológica y la validación del enfoque interdisciplinario del estudio sobre la simbiosis micorrízica arbuscular en cultivos de cacao (Theobroma cacao).',
  },
  {
    name: 'Cristian Miguel Peñata Andrades',
    role: 'Desarrollador Principal del Sistema',
    initials: 'CMP',
    photo: '/cristian.jpeg',
    description: 'Responsable del desarrollo integral de Micorrizas AI, incluyendo la arquitectura full-stack, el backend con Express y TypeScript, la integración del modelo Random Forest, la persistencia en PostgreSQL y el despliegue en Vercel y Docker.',
  },
  {
    name: 'Daniela Cogollo Roldán',
    role: 'Investigadora y Desarrolladora del Sistema de Predicción',
    initials: 'DCR',
    photo: '/daniela.jpeg',
    description: 'Encargada de la recolección, procesamiento y curación de los datos de campo provenientes de fincas de cacao. Colaboradora en el desarrollo del sistema de predicción y en la preparación del dataset para el entrenamiento, validación y optimización del modelo de aprendizaje automático.',
  },
];

interface LandingViewProps {
  onLoginSuccess: (user: SessionUser) => void;
}

function SectionPages({ page, total, label, onChange }: {
  page: number;
  total: number;
  label: string;
  onChange: (value: number) => void;
}) {
  if (total < 2) return null;
  return (
    <nav className="portal-pages" aria-label={`Navegación de ${label}`}>
      <button type="button" className="portal-button portal-button-outline" disabled={page === 0} onClick={() => onChange(page - 1)}>
        <ArrowLeft size={16} aria-hidden="true" /> Anterior
      </button>
      <span aria-live="polite">{page + 1} de {total}</span>
      <button type="button" className="portal-button portal-button-outline" disabled={page === total - 1} onClick={() => onChange(page + 1)}>
        Siguiente <ArrowRight size={16} aria-hidden="true" />
      </button>
    </nav>
  );
}

export default function LandingView({ onLoginSuccess }: LandingViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [name, setName] = useState('');
  const [errorText, setErrorText] = useState('');
  const [statusText, setStatusText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activePage, setActivePage] = useState(0);
  const [featurePage, setFeaturePage] = useState(0);
  const [stepPage, setStepPage] = useState(0);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const contentArea = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const isRegister = mode === 'register';
  const pageSize = viewport.width < 340 ? 1 : viewport.width >= 960
    ? (viewport.height >= 710 ? 6 : 3)
    : (viewport.width >= 620 && viewport.height >= 600 ? 4 : 2);
  const featurePages = Math.ceil(features.length / pageSize);
  const visibleFeaturePage = Math.min(featurePage, featurePages - 1);
  const allStepsFit = viewport.width >= 900 && viewport.height >= 640;

  useLayoutEffect(() => {
    const main = contentArea.current;
    if (!main) return;
    const measure = () => setViewport({ width: main.clientWidth, height: main.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(main);
    return () => observer.disconnect();
  }, []);

  const changeMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setLoginPass('');
    setConfirmation('');
    setErrorText('');
    setStatusText('');
  };

  const openAccess = (nextMode: 'login' | 'register') => {
    changeMode(nextMode);
    dialog.current?.showModal();
  };

  const submitAccess = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorText('');
    if (isRegister && loginPass !== confirmation) {
      setErrorText('Las contraseñas deben coincidir.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(isRegister ? '/api/register' : '/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginEmail.trim(), password: loginPass, name, confirmation,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) throw new Error(data?.error || 'No se pudo completar la solicitud.');
      if (isRegister) {
        changeMode('login');
        setStatusText(data.message);
      } else {
        dialog.current?.close();
        onLoginSuccess(data.user);
      }
    } catch (error) {
      setErrorText(error instanceof Error ? error.message : 'No se pudo conectar con el servidor.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const changeSectionWithKeyboard = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const destinations: Record<string, number> = {
      ArrowLeft: (index + 3) % 4,
      ArrowRight: (index + 1) % 4,
      Home: 0,
      End: 3,
    };
    const destination = destinations[event.key];
    if (destination === undefined) return;
    event.preventDefault();
    setActivePage(destination);
    document.getElementById(`portal-tab-${destination}`)?.focus();
  };

  return (
    <div className="site-portal">
      <div className="portal-shell">
        <header className="portal-header">
          <button className="portal-brand" type="button" onClick={() => setActivePage(0)} aria-label="Micorrizas AI · Inicio">
            <img src="/logo.png" width="42" height="42" alt="" />
            <span>Micorrizas <strong>AI</strong></span>
          </button>
          <nav className="portal-nav" aria-label="Secciones del sitio">
            <div className="portal-tabs" role="tablist" aria-label="Secciones de Micorrizas AI">
              {sections.map((section, index) => (
                <button key={section} id={`portal-tab-${index}`} type="button" role="tab"
                  aria-selected={activePage === index} tabIndex={activePage === index ? 0 : -1}
                  aria-controls="portal-section" onClick={() => setActivePage(index)}
                  onKeyDown={(event) => changeSectionWithKeyboard(event, index)}>
                  {section}
                </button>
              ))}
            </div>
          </nav>
          <div className="portal-header-actions">
            <ThemeSelector />
            <button type="button" className="portal-button portal-button-outline portal-enter" onClick={() => openAccess('login')}>
              Entrar <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </header>

        <main ref={contentArea} className={activePage === 3 ? 'portal-main portal-main-credits' : 'portal-main'}
          style={{ '--portal-available-height': `${viewport.height}px` } as React.CSSProperties}>
          <div key={activePage} className="portal-panel" id="portal-section" role="tabpanel"
            aria-labelledby={`portal-tab-${activePage}`} tabIndex={activePage === 0 ? -1 : 0}>
            {activePage === 0 && (
              <section className="portal-hero">
                <div className="portal-hero-image" aria-hidden="true" />
                <div className="portal-hero-content">
                  <p className="portal-hero-kicker"><Sprout size={17} aria-hidden="true" /> Bioinformática agrícola</p>
                  <h1>Predicción de <em>micorrizas</em> en cacao</h1>
                  <p className="portal-hero-summary">Estima la abundancia en tus cultivos a partir de mediciones del suelo, el ambiente y la planta.</p>
                  <div className="portal-hero-actions">
                    <button type="button" className="portal-button portal-hero-primary" onClick={() => openAccess('register')}>
                      Crear cuenta <ArrowRight size={18} aria-hidden="true" />
                    </button>
                    <button type="button" className="portal-button portal-hero-secondary" onClick={() => openAccess('login')}>Iniciar sesión</button>
                  </div>
                </div>
                <dl className="portal-hero-stats">
                  <div><dt>Variables por muestra</dt><dd>20</dd></div>
                  <div><dt>Muestras de entrenamiento</dt><dd>150</dd></div>
                  <div><dt>Categorías de abundancia</dt><dd>3</dd></div>
                </dl>
              </section>
            )}

            {activePage === 1 && (
              <section className="portal-section portal-features" data-paged={featurePages > 1}>
                <div className="portal-section-intro">
                  <h1>Características</h1>
                  <p>Registra muestras de cacao, analiza la abundancia micorrízica y consulta cada resultado desde tu cuenta.</p>
                </div>
                <div className="portal-feature-grid" data-page-size={pageSize}>
                  {features.slice(visibleFeaturePage * pageSize, (visibleFeaturePage + 1) * pageSize)
                    .map(({ icon: Icon, title, text }) => (
                    <article className="portal-feature" key={title}>
                      <div className="portal-card-icon"><Icon size={22} aria-hidden="true" /></div>
                      <h2>{title}</h2>
                      <p>{text}</p>
                    </article>
                  ))}
                </div>
                <SectionPages page={visibleFeaturePage} total={featurePages} label="características" onChange={setFeaturePage} />
              </section>
            )}

            {activePage === 2 && (
              <section className="portal-section portal-process" data-paged={!allStepsFit}>
                <div className="portal-section-intro">
                  <h1>Cómo funciona</h1>
                  <p>De las mediciones de campo a un reporte de abundancia micorrízica.</p>
                </div>
                <div className="portal-process-layout">
                  <div>
                    <ol className="portal-steps" start={allStepsFit ? 1 : stepPage + 1}>
                      {(allStepsFit ? steps : [steps[stepPage]]).map(({ icon: Icon, title, text }) => (
                        <li key={title}>
                          <span className="portal-card-icon"><Icon size={20} aria-hidden="true" /></span>
                          <div><h2>{title}</h2><p>{text}</p></div>
                        </li>
                      ))}
                    </ol>
                    {!allStepsFit && <SectionPages page={stepPage} total={steps.length} label="pasos" onChange={setStepPage} />}
                  </div>
                  <figure className="portal-illustration">
                    <a href="/image.png" target="_blank" rel="noopener"
                      aria-label="Abrir la ilustración del intercambio de nutrientes en una pestaña nueva">
                      <img src="/image.png" width="722" height="721" alt="Esquema del intercambio de agua, minerales y carbohidratos entre las raíces y los hongos del suelo." loading="lazy" />
                    </a>
                    <figcaption>Intercambio de nutrientes entre raíces y hongos del suelo.</figcaption>
                  </figure>
                </div>
              </section>
            )}

            {activePage === 3 && (
              <section className="portal-section portal-credits">
                <div className="portal-section-intro">
                  <h1>Créditos</h1>
                  <p>Equipo interdisciplinario de la Unidad de Bioinformática Agrícola.</p>
                </div>
                <div className="portal-team-grid">
                  {team.map(person => (
                    <article className="portal-person" key={person.name}>
                      <div className="portal-portrait">
                        <span aria-hidden="true">{person.initials}</span>
                        <img src={person.photo} alt="" width="104" height="104" loading="lazy" onError={(event) => { event.currentTarget.hidden = true; }} />
                      </div>
                      <h2>{person.name}</h2>
                      <p>{person.role}</p>
                      <details>
                        <summary>Ver contribución</summary>
                        <p>{person.description}</p>
                      </details>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </div>
        </main>

        <footer className="portal-footer">
          <span>Unidad de Bioinformática Agrícola</span>
          <span>© 2026 Micorrizas AI</span>
        </footer>
      </div>

      <dialog ref={dialog} className="portal-dialog" aria-labelledby="access-title"
        onCancel={(event) => { if (isSubmitting) event.preventDefault(); }}
        onClose={() => changeMode('login')}>
        <div className="portal-dialog-header">
          <img src="/logo.png" alt="" className="w-9 h-9 shrink-0 object-contain" />
          <h2 id="access-title" className="portal-dialog-title">
            {isRegister ? 'Crear cuenta' : 'Iniciar sesión'}
          </h2>
          <button type="button" className="portal-icon-button" aria-label="Cerrar"
            disabled={isSubmitting} onClick={() => dialog.current?.close()}><X size={20} aria-hidden="true" /></button>
        </div>
        <form onSubmit={submitAccess} className="portal-form">
          {isRegister && (
            <div className="portal-field">
              <label htmlFor="access-name">Nombre</label>
              <input id="access-name" autoComplete="name" value={name}
                onChange={(event) => setName(event.target.value)} required maxLength={100} />
            </div>
          )}
          <div className="portal-field">
            <label htmlFor="access-email">Correo electrónico</label>
            <input id="access-email" type="email" value={loginEmail}
              onChange={(event) => setLoginEmail(event.target.value)} required maxLength={254} autoComplete="username" />
          </div>
          <div className="portal-field">
            <label htmlFor="access-password">
              {isRegister ? 'Contraseña (mínimo 15 caracteres)' : 'Contraseña'}
            </label>
            <PasswordInput id="access-password" key={mode} value={loginPass}
              onChange={(event) => setLoginPass(event.target.value)}
              required minLength={isRegister ? 15 : undefined} maxLength={128}
              autoComplete={isRegister ? 'new-password' : 'current-password'} />
          </div>
          {isRegister && (
            <div className="portal-field">
              <label htmlFor="access-confirmation">Confirmar contraseña</label>
              <PasswordInput id="access-confirmation" value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)} required maxLength={128}
                autoComplete="new-password" visibilityLabel="confirmación de contraseña" />
            </div>
          )}
          {errorText && <div className="portal-error" role="alert">{errorText}</div>}
          {statusText && <div role="status" className="portal-form-status">{statusText}</div>}
          <button type="submit" className="portal-button portal-button-primary portal-form-submit" disabled={isSubmitting}>
            {isSubmitting ? 'Enviando…' : isRegister ? 'Crear cuenta' : 'Iniciar sesión'}
          </button>
          <button type="button" className="portal-form-link" disabled={isSubmitting}
            onClick={() => changeMode(isRegister ? 'login' : 'register')}>
            {isRegister ? 'Ya tengo cuenta' : 'Crear una cuenta'}
          </button>
        </form>
      </dialog>
    </div>
  );
}
