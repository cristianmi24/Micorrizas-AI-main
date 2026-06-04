/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Sprout, 
  Terminal as TerminalIcon, 
  ArrowRight, 
  Dna, 
  Layers, 
  Cpu, 
  Database, 
  MapPin, 
  Activity, 
  X,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  FileCode,
  ShieldCheck,
  Sun,
  Moon
} from 'lucide-react';

interface LandingViewProps {
  onLoginSuccess: (operatorName: string, operatorEmail: string) => void;
  theme?: 'light' | 'dark';
  toggleTheme?: () => void;
}

export default function LandingView({ onLoginSuccess, theme = 'light', toggleTheme }: LandingViewProps) {
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [loginEmail, setLoginEmail] = useState<string>('');
  const [loginPass, setLoginPass] = useState<string>('');
  const [errorText, setErrorText] = useState<string>('');
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);

  // Carousel slide state: 0 = Hero/Inicio, 1 = Características, 2 = Cómo funciona, 3 = Iniciar/Acerca de
  const [activeSlide, setActiveSlide] = useState<number>(0);

  // Biological loading transition states
  const [showLoadingAnimation, setShowLoadingAnimation] = useState<boolean>(false);
  const [loadingPercent, setLoadingPercent] = useState<number>(0);
  const [loadingMessage, setLoadingMessage] = useState<string>('Inicializando sistema...');

  const messages = [
    "Inicializando sistema...",
    "Conectando con la base de datos...",
    "Cargando dataset de cacao (150 muestras)...",
    "Analizando características edáficas...",
    "Inicializando estimador RandomForestClassifier...",
    "Sincronizando hiperparámetros...",
    "Estabilizando consorcios microbiológicos...",
    "Carga completada exitosamente...",
  ];

  // Load the fonts required by the mockup design
  useEffect(() => {
    const link = document.createElement('link');
    link.href = 'https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Mono:wght@300;400;500&family=Lora:ital,wght@0,400;0,600;1,400&display=swap';
    link.rel = 'stylesheet';
    document.head.appendChild(link);
    return () => {
      document.head.removeChild(link);
    };
  }, []);

  // 30 seconds slide auto-rotation logic
  useEffect(() => {
    const interval = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % 4);
    }, 30000); // 30 seconds per slide
    return () => clearInterval(interval);
  }, []);

  // Control the progress bar increments and messaging lifecycle during the transition
  useEffect(() => {
    if (!showLoadingAnimation) return;

    let currentPercent = 0;
    const intervalTime = 35; // ~3.5 seconds total
    const interval = setInterval(() => {
      currentPercent += 1;
      if (currentPercent >= 100) {
        setLoadingPercent(100);
        clearInterval(interval);
        
        // Finalize login on completion - usa datos reales del backend
        const delayTimeout = setTimeout(() => {
          setIsModalOpen(false);
          setIsLoggingIn(false);
          setShowLoadingAnimation(false);
          const pending = (window as any).__pendingLoginUser;
          if (pending) {
            onLoginSuccess(pending.name, pending.email);
            delete (window as any).__pendingLoginUser;
          } else {
            // Fallback seguro (no debería ocurrir)
            onLoginSuccess('Operador', loginEmail);
          }
          setLoginEmail('');
          setLoginPass('');
        }, 400);
        return () => clearTimeout(delayTimeout);
      } else {
        setLoadingPercent(currentPercent);
      }
    }, intervalTime);

    let msgIndex = 0;
    const msgInterval = setInterval(() => {
      msgIndex++;
      if (msgIndex < messages.length) {
        setLoadingMessage(messages[msgIndex]);
      }
    }, 450);

    return () => {
      clearInterval(interval);
      clearInterval(msgInterval);
    };
  }, [showLoadingAnimation, loginEmail, onLoginSuccess]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPass.trim()) {
      setErrorText('Por favor ingresa correo electrónico y contraseña.');
      return;
    }
    setIsLoggingIn(true);
    setErrorText('');

    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail.trim(), password: loginPass }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setErrorText(data.error || 'Credenciales inválidas. Verifique su correo y clave.');
        setIsLoggingIn(false);
        return;
      }

      // Credenciales válidas - iniciar animación de carga (UX premium)
      setShowLoadingAnimation(true);
      setLoadingPercent(0);
      setLoadingMessage(messages[0]);
      // Guardar datos reales + token JWT para el resto de la sesión (seguridad)
      (window as any).__pendingLoginUser = data.user;
      if (data.token) {
        localStorage.setItem('auth_token', data.token);
      }
    } catch (err) {
      setErrorText('Error de conexión con el servidor. Intente nuevamente.');
      setIsLoggingIn(false);
    }
  };

  const nextSlide = () => {
    setActiveSlide((prev) => (prev + 1) % 4);
  };

  const prevSlide = () => {
    setActiveSlide((prev) => (prev - 1 + 4) % 4);
  };

  return (
    <div className="landing-portal-container">
      
      {/* Scope-contained custom CSS to reproduce the exact style, gradients, neon glow, sizes, and layout of the mockup */}
      <style>{`
        .landing-portal-container {
          --bg: #060c04;
          --surface: #0d1a09;
          --surface2: #132212;
          --green-bright: #7cfc3a;
          --green-mid: #4a9e1a;
          --green-dark: #2a5c0f;
          --green-muted: #1e3d0d;
          --amber: #d4a843;
          --amber-light: #f0c96b;
          --cream: #f5eed8;
          --text-primary: #e8f0d8;
          --text-secondary: #8aaa6a;
          --text-muted: #4a6a30;
          --border: rgba(124,252,58,0.12);
          --border-bright: rgba(124,252,58,0.35);

          background: var(--bg);
          color: var(--text-primary);
          font-family: 'Lora', Georgia, serif;
          overflow-x: hidden;
          position: relative;
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
        }

        /* ── GRID BACKGROUND ── */
        .landing-portal-container::before {
          content:'';
          position:absolute;
          inset:0;
          background-image:
            linear-gradient(rgba(124,252,58,0.03) 1px, transparent 1px),
            linear-gradient(90deg, rgba(124,252,58,0.03) 1px, transparent 1px);
          background-size: 48px 48px;
          pointer-events:none;
          z-index:0;
        }

        /* ── RADIAL GLOW ── */
        .landing-portal-container .glow-orb-local {
          position:absolute;
          border-radius:50%;
          filter:blur(80px);
          pointer-events:none;
          z-index:0;
        }
        .landing-portal-container .glow-orb-local.a { width:500px; height:500px; background:rgba(74,158,26,0.12); top:-100px; right:-100px; animation: drift-a-local 18s ease-in-out infinite alternate; }
        .landing-portal-container .glow-orb-local.b { width:350px; height:350px; background:rgba(212,168,67,0.07); bottom:100px; left:-80px; animation: drift-b-local 22s ease-in-out infinite alternate; }
        .landing-portal-container .glow-orb-local.c { width:250px; height:250px; background:rgba(124,252,58,0.08); top:50%; left:40%; animation: drift-c-local 14s ease-in-out infinite alternate; }

        @keyframes drift-a-local { from{transform:translate(0,0) scale(1)} to{transform:translate(-60px,80px) scale(1.2)} }
        @keyframes drift-b-local { from{transform:translate(0,0)} to{transform:translate(80px,-60px) scale(1.15)} }
        @keyframes drift-c-local { from{transform:translate(0,0) scale(1)} to{transform:translate(-40px,60px) scale(0.85)} }

        /* ── NAV ── */
        .landing-portal-container nav {
          position:relative; z-index:40;
          display:flex; align-items:center; justify-content:space-between;
          padding: 20px 60px;
          border-bottom: 1px solid var(--border);
          background: rgba(6,12,4,0.85);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
        }

        .landing-portal-container .nav-logo {
          display:flex; align-items:center; gap:14px;
        }
        .landing-portal-container .nav-logo-text {
          font-family:'Syne',sans-serif; font-weight:800; font-size:18px;
          color:var(--text-primary); letter-spacing:-0.02em;
        }
        .landing-portal-container .nav-logo-text span { color:var(--green-bright); }

        .landing-portal-container .nav-links { display:flex; align-items:center; gap:36px; }
        .landing-portal-container .nav-links button {
          font-family:'DM Mono', monospace; font-size:12px; font-weight:400;
          color:var(--text-secondary); text-decoration:none; letter-spacing:0.08em;
          text-transform:uppercase; transition: color 0.2s; background: none; border: none; cursor: pointer;
        }
        .landing-portal-container .nav-links button:hover,
        .landing-portal-container .nav-links button.active { color:var(--green-bright); }

        .landing-portal-container .nav-cta {
          font-family:'Syne',sans-serif; font-size:13px; font-weight:600;
          background:var(--green-bright); color:#060c04;
          border:none; padding:10px 24px; border-radius:2px;
          cursor:pointer; letter-spacing:0.04em; transition: all 0.2s;
        }
        .landing-portal-container .nav-cta:hover { background:var(--amber-light); transform:translateY(-1px); }

        /* Theme toggle button in nav (dark default) */
        .landing-portal-container .theme-toggle-local {
          border-color: rgba(255,255,255,0.25);
          color: rgba(255,255,255,0.85);
          background: rgba(255,255,255,0.04);
        }
        .landing-portal-container .theme-toggle-local:hover {
          background: rgba(255,255,255,0.12);
          color: #fff;
          border-color: rgba(255,255,255,0.4);
        }

        @media (max-width: 768px) {
          .landing-portal-container nav {
            padding: 12px 20px;
          }
          .landing-portal-container .nav-links {
            display: none;
          }
          .landing-portal-container .nav-logo-text {
            font-size: 16px;
          }
          .landing-portal-container .nav-cta {
            padding: 8px 16px;
            font-size: 11px;
          }
        }

        /* ── CAROUSEL WRAPPER ── */
        .landing-carousel-viewport {
          position: relative;
          flex-grow: 1;
          display: flex;
          align-items: center;
          width: 100%;
          min-height: calc(100vh - 160px);
          z-index: 10;
        }
        .landing-slide {
          width: 100%;
          transition: all 0.5s ease-in-out;
        }

        /* ── HERO ── */
        .landing-portal-container .hero {
          display:grid;
          grid-template-columns: 1.1fr 0.9fr;
          align-items:center;
          padding: 40px 60px;
          gap:40px;
        }

        @media (max-width: 1024px) {
          .landing-portal-container .hero {
            grid-template-columns: 1fr;
            padding: 40px 24px;
            gap: 40px;
            text-align: center;
          }
          .landing-portal-container .hero-left {
            align-items: center;
          }
          .landing-portal-container .hero-actions {
            justify-content: center;
          }
          .landing-portal-container .hero-stats {
            justify-content: center;
          }
        }

        .landing-portal-container .hero-left { display:flex; flex-direction:column; gap:24px; }

        .landing-portal-container .hero-badge {
          display:inline-flex; align-items:center; gap:8px;
          font-family:'DM Mono',monospace; font-size:11px; letter-spacing:0.12em;
          color:var(--green-bright); text-transform:uppercase;
          border:1px solid var(--border-bright);
          padding: 6px 14px; border-radius:2px;
          width:fit-content;
        }
        .landing-portal-container .hero-badge::before {
          content:''; width:6px; height:6px; border-radius:50%;
          background:var(--green-bright); animation: blink 1.5s infinite;
        }

        .landing-portal-container .hero-title {
          font-family:'Syne',sans-serif; font-weight:800;
          font-size:clamp(36px, 4.2vw, 64px); line-height:0.95;
          letter-spacing:-0.03em;
          text-align: left;
        }
        @media (max-width: 1024px) {
          .landing-portal-container .hero-title {
            text-align: center;
          }
        }
        .landing-portal-container .hero-title .line-accent { color:var(--green-bright); font-style:italic; font-family:'Lora',serif; font-weight:600; }
        .landing-portal-container .hero-title .line-amber { color:var(--amber); }

        .landing-portal-container .hero-desc {
          font-family:'Lora',serif; font-size:16px; line-height:1.75;
          color:var(--text-secondary); max-width:520px;
          text-align: left;
        }
        @media (max-width: 1024px) {
          .landing-portal-container .hero-desc {
            text-align: center;
            max-width: 100%;
          }
        }

        .landing-portal-container .hero-actions {
          display:flex; gap:20px;
          flex-wrap: wrap;
        }

        .landing-portal-container .btn-primary-local {
          font-family:'Syne',sans-serif; font-size:15px; font-weight:700;
          background:var(--green-bright); color:#060c04;
          border:none; padding:16px 36px; border-radius:2px;
          cursor:pointer; letter-spacing:0.03em;
          transition: all 0.25s; position:relative; overflow:hidden;
          display: inline-flex;
          align-items: center;
        }
        .landing-portal-container .btn-primary-local::after {
          content:'→'; margin-left:8px; display:inline-block;
          transition: transform 0.2s;
        }
        .landing-portal-container .btn-primary-local:hover { background:var(--amber-light); transform:translateY(-2px); box-shadow:0 12px 40px rgba(124,252,58,0.25); }
        .landing-portal-container .btn-primary-local:hover::after { transform:translateX(4px); }

        .landing-portal-container .btn-ghost-local {
          font-family:'DM Mono',monospace; font-size:13px;
          color:var(--text-secondary); background:none;
          border:1px solid var(--border); padding:15px 28px;
          border-radius:2px; cursor:pointer; letter-spacing:0.06em;
          transition: all 0.2s;
        }
        .landing-portal-container .btn-ghost-local:hover { border-color:var(--border-bright); color:var(--text-primary); }

        .landing-portal-container .hero-stats {
          display:flex; gap:40px;
          padding-top: 8px;
          flex-wrap: wrap;
        }
        .landing-portal-container .stat { display:flex; flex-direction:column; gap:4px; text-align: left; }
        .landing-portal-container .stat-val { font-family:'Syne',sans-serif; font-size:28px; font-weight:800; color:var(--text-primary); }
        .landing-portal-container .stat-val span { color:var(--green-bright); }
        .landing-portal-container .stat-label { font-family:'DM Mono',monospace; font-size:10px; letter-spacing:0.1em; color:var(--text-muted); text-transform:uppercase; }

        /* ── HERO RIGHT ── */
        .landing-portal-container .hero-visual {
          position:relative;
          display:flex; align-items:center; justify-content:center;
          z-index: 10;
        }

        .landing-portal-container .mycorrhiza-diagram {
          position:relative;
          width:400px; height:400px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .landing-portal-container .diagram-ring {
          position:absolute; border-radius:50%; border:1px solid var(--border);
          animation: spin-slow-local linear infinite;
        }
        .landing-portal-container .diagram-ring.r1 { width:400px; height:400px; border-color:rgba(124,252,58,0.06); animation-duration:40s; }
        .landing-portal-container .diagram-ring.r2 { width:300px; height:300px; border-color:rgba(124,252,58,0.1); animation-duration:28s; border-style:dashed; }
        .landing-portal-container .diagram-ring.r3 { width:180px; height:180px; border-color:rgba(212,168,67,0.15); animation-duration:18s; animation-direction:reverse; }

        @keyframes spin-slow-local { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }

        .landing-portal-container .logo-center-local {
          position:absolute;
          width:150px; height:150px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(13, 26, 9, 0.9);
          border: 1px solid var(--border-bright);
          border-radius: 50%;
          box-shadow: 0 0 40px rgba(124, 252, 58, 0.25);
          animation: float-local 5s ease-in-out infinite;
        }
        @keyframes float-local { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-12px)} }

        .landing-portal-container .data-node {
          position:absolute;
          background: var(--surface2);
          border:1px solid var(--border-bright);
          border-radius:4px;
          padding:10px 14px;
          font-family:'DM Mono',monospace;
          font-size:11px;
          color:var(--green-bright);
          white-space:nowrap;
          z-index: 20;
          text-align: left;
        }
        .landing-portal-container .data-node::before { content:''; position:absolute; width:40px; height:1px; background:var(--border-bright); }
        .landing-portal-container .data-node.n1 { top:30px; right:-20px; }
        .landing-portal-container .data-node.n1::before { left:-41px; top:50%; }
        .landing-portal-container .data-node.n2 { bottom:70px; right:-30px; }
        .landing-portal-container .data-node.n2::before { left:-41px; top:50%; }
        .landing-portal-container .data-node.n3 { bottom:50px; left:-30px; }
        .landing-portal-container .data-node.n3::before { right:-41px; top:50%; }
        .landing-portal-container .data-node.n4 { top:50px; left:-40px; }
        .landing-portal-container .data-node.n4::before { right:-41px; top:50%; }
        .landing-portal-container .node-label { color:var(--text-muted); font-size:9px; letter-spacing:0.08em; text-transform:uppercase; margin-bottom:3px; }
        .landing-portal-container .node-val { color:var(--green-bright); font-size:14px; font-weight:500; }

        /* ── SECTION SHARED ── */
        .landing-portal-container section { position:relative; z-index:1; }

        .landing-portal-container .section-tag {
          font-family:'DM Mono',monospace; font-size:11px; letter-spacing:0.14em;
          color:var(--green-mid); text-transform:uppercase;
          display:flex; align-items:center; gap:8px; margin-bottom:16px;
        }
        .landing-portal-container .section-tag::before { content:''; width:24px; height:1px; background:var(--green-mid); }

        /* ── FEATURES ── */
        .landing-portal-container .features {
          padding: 40px 60px;
        }

        .landing-portal-container .features-header { display: flex; flex-direction: column; align-items: center; text-align:center; margin-bottom:40px; }
        .landing-portal-container .features-title {
          font-family:'Syne',sans-serif; font-weight:800;
          font-size:clamp(26px,3.5vw,46px); letter-spacing:-0.03em;
          margin-bottom:12px;
        }
        .landing-portal-container .features-sub { font-family:'Lora',serif; font-size:15px; color:var(--text-secondary); max-width:600px; margin:0 auto; line-height:1.6; }

        .landing-portal-container .features-grid {
          display:grid;
          grid-template-columns: repeat(3, 1fr);
          gap:20px;
        }

        @media (max-width: 1024px) {
          .landing-portal-container .features-grid {
            grid-template-columns: 1fr;
          }
          .landing-portal-container .features {
            padding: 24px;
          }
        }

        .landing-portal-container .feature-card {
          background: var(--surface2);
          padding:24px 30px;
          border:1px solid var(--border);
          position:relative; overflow:hidden;
          transition: all 0.3s;
          cursor:default;
          text-align: left;
        }
        .landing-portal-container .feature-card::before {
          content:''; position:absolute; inset:0;
          background: linear-gradient(135deg, rgba(124,252,58,0.04), transparent);
          opacity:0; transition:opacity 0.3s;
        }
        .landing-portal-container .feature-card:hover { border-color:var(--border-bright); }
        .landing-portal-container .feature-card:hover::before { opacity:1; }

        .landing-portal-container .feature-num {
          font-family:'Syne',sans-serif; font-size:44px; font-weight:800;
          color:rgba(124,252,58,0.07); line-height:1;
          margin-bottom:12px;
          user-select:none;
        }
        .landing-portal-container .feature-icon-wrapper {
          width:40px; height:40px; margin-bottom:12px;
          background: var(--green-muted);
          border:1px solid var(--border-bright);
          border-radius:4px;
          display:flex; align-items:center; justify-content:center;
          font-size:18px;
        }
        .landing-portal-container .feature-icon-wrapper svg {
          color: #f1f5f0;
        }
        }
        .landing-portal-container .feature-title {
          font-family:'Syne',sans-serif; font-weight:700; font-size:16px;
          margin-bottom:8px; color:var(--text-primary);
        }
        .landing-portal-container .feature-desc {
          font-family:'Lora',serif; font-size:13px; line-height:1.6;
          color:var(--text-secondary);
        }
        .landing-portal-container .feature-tag {
          margin-top:16px; display:inline-block;
          font-family:'DM Mono',monospace; font-size:9px; letter-spacing:0.1em;
          color:var(--green-bright); text-transform:uppercase;
          border:1px solid var(--border-bright); padding:4px 10px; border-radius:2px;
        }

        /* ── HOW IT WORKS ── */
        .landing-portal-container .how {
          padding: 40px 60px;
          display:grid; grid-template-columns:1fr 1.1fr;
          gap:60px; align-items:center;
        }

        @media (max-width: 1024px) {
          .landing-portal-container .how {
            grid-template-columns: 1fr;
            padding: 24px;
            gap: 40px;
          }
        }

        .landing-portal-container .how-title {
          font-family:'Syne',sans-serif; font-weight:800;
          font-size:clamp(26px,3.2vw,44px); letter-spacing:-0.03em;
          margin-bottom:18px;
          text-align: left;
        }
        .landing-portal-container .how-desc { font-family:'Lora',serif; font-size:15px; line-height:1.7; color:var(--text-secondary); margin-bottom:30px; text-align: left; }

        .landing-portal-container .steps { display:flex; flex-direction:column; gap:0; }
        .landing-portal-container .step {
          display:flex; gap:20px; padding:18px 0;
          border-bottom:1px solid var(--border);
          transition: all 0.2s;
          text-align: left;
        }
        .landing-portal-container .step:hover .step-num { background:var(--green-bright); color:#060c04; }
        .landing-portal-container .step-num {
          font-family:'Syne',sans-serif; font-weight:800; font-size:12px;
          width:32px; height:32px; flex-shrink:0;
          border:1px solid var(--border-bright); border-radius:2px;
          display:flex; align-items:center; justify-content:center;
          color:var(--green-bright); transition: all 0.2s;
        }
        .landing-portal-container .step-content { display:flex; flex-direction:column; gap:4px; }
        .landing-portal-container .step-title { font-family:'Syne',sans-serif; font-weight:700; font-size:14px; color:var(--text-primary); }
        .landing-portal-container .step-desc { font-family:'Lora',serif; font-size:13px; line-height:1.5; color:var(--text-muted); }

        /* ── TERMINAL ── */
        .landing-portal-container .terminal-local {
          background:var(--surface2); border:1px solid var(--border);
          border-radius:4px; overflow:hidden;
          font-family:'DM Mono',monospace;
          box-shadow: 0 10px 30px rgba(0,0,0,0.4);
        }
        .landing-portal-container .terminal-bar-local {
          background:var(--surface); padding:10px 16px;
          display:flex; align-items:center; gap:8px;
          border-bottom:1px solid var(--border);
        }
        .landing-portal-container .dot-local { width:10px; height:10px; border-radius:50%; }
        .landing-portal-container .dot-local.r { background:#ff5f57; } 
        .landing-portal-container .dot-local.y { background:#febc2e; } 
        .landing-portal-container .dot-local.g { background:#28c840; }
        .landing-portal-container .terminal-title-local { font-size:11px; color:var(--text-muted); margin-left:8px; letter-spacing:0.06em; }
        .landing-portal-container .terminal-body-local { padding:24px; font-size:12px; line-height:1.8; color:var(--text-secondary); text-align: left; }
        .landing-portal-container .t-prompt { color:var(--green-bright); }
        .landing-portal-container .t-cmd { color:var(--text-primary); }
        .landing-portal-container .t-output { color:var(--text-muted); }
        .landing-portal-container .t-val { color:var(--amber); }
        .landing-portal-container .t-success { color:var(--green-bright); }
        .landing-portal-container .cursor-local { display:inline-block; width:8px; height:14px; background:var(--green-bright); vertical-align:middle; animation:blink 1s infinite; }

        /* ── CTA BOTTOM ── */
        .landing-portal-container .cta-section-local {
          padding: 80px 60px;
          text-align:center;
          background: radial-gradient(ellipse at 50% 0%, rgba(124,252,58,0.07) 0%, transparent 60%);
        }
        .landing-portal-container .cta-title-local {
          font-family:'Syne',sans-serif; font-weight:800;
          font-size:clamp(28px,3.8vw,52px); letter-spacing:-0.03em; margin-bottom:16px;
        }
        .landing-portal-container .cta-sub-local { font-family:'Lora',serif; font-size:16px; color:var(--text-secondary); margin-bottom:30px; }
        .landing-portal-container .cta-version-local {
          font-family:'DM Mono',monospace; font-size:11px; color:var(--text-muted);
          letter-spacing:0.08em; margin-top:20px;
        }

        /* ── FOOTER ── */
        .landing-portal-container footer {
          border-top:1px solid var(--border);
          padding:24px 60px;
          display:flex; justify-content:space-between; align-items:center;
          background: rgba(6,12,4,0.9);
          z-index: 10;
        }
        @media (max-width: 640px) {
          .landing-portal-container footer {
            flex-direction: column;
            gap: 16px;
            padding: 24px;
          }
        }
        .landing-portal-container .footer-logo-local { font-family:'Syne',sans-serif; font-weight:700; font-size:14px; color:var(--text-muted); }
        .landing-portal-container .footer-logo-local span { color:var(--green-bright); }
        .landing-portal-container .footer-copy-local { font-family:'DM Mono',monospace; font-size:11px; color:var(--text-muted); letter-spacing:0.06em; }

        /* ── MODAL LOGIN ── */
        .landing-portal-container .modal-overlay-local {
          position:fixed; inset:0; z-index:1000;
          background:rgba(6,12,4,0.88);
          backdrop-filter:blur(12px);
          -webkit-backdrop-filter:blur(12px);
          display:flex; align-items:center; justify-content:center;
          opacity:0; pointer-events:none;
          transition: opacity 0.3s;
        }
        .landing-portal-container .modal-overlay-local.open { opacity:1; pointer-events:all; }

        .landing-portal-container .modal-local {
          background:var(--surface);
          border:1px solid var(--border-bright);
          border-radius:4px;
          width:420px;
          max-width: 90vw;
          overflow:hidden;
          transform:translateY(30px) scale(0.97);
          transition: transform 0.35s cubic-bezier(0.34,1.56,0.64,1);
        }
        .landing-portal-container .modal-overlay-local.open .modal-local { transform:translateY(0) scale(1); }

        .landing-portal-container .modal-header-local {
          padding:28px 32px 20px;
          border-bottom:1px solid var(--border);
          display:flex; align-items:center; gap:16px;
        }
        .landing-portal-container .modal-header-text-local { display:flex; flex-direction:column; gap:3px; text-align: left; }
        .landing-portal-container .modal-sys-local { font-family:'DM Mono',monospace; font-size:10px; color:var(--text-secondary); letter-spacing:0.1em; text-transform:uppercase; }
        .landing-portal-container .modal-htitle-local { font-family:'Syne',sans-serif; font-weight:700; font-size:18px; color:var(--text-primary); }
        .landing-portal-container .modal-close-local {
          margin-left:auto; background:none; border:none;
          color:var(--text-muted); font-size:16px; cursor:pointer;
          padding:6px; transition:color 0.2s; line-height:1;
        }
        .landing-portal-container .modal-close-local:hover { color:var(--text-primary); }

        .landing-portal-container .modal-body-local { padding:28px 32px 32px; display:flex; flex-direction:column; gap:20px; }

        .landing-portal-container .field-local { display:flex; flex-direction:column; gap:8px; text-align: left; }
        .landing-portal-container .field-local label {
          font-family:'DM Mono',monospace; font-size:10px; letter-spacing:0.12em;
          color:var(--text-secondary); text-transform:uppercase;
        }
        .landing-portal-container .field-local input {
          background:var(--surface2); border:1px solid var(--border);
          border-radius:2px; padding:12px 16px;
          font-family:'DM Mono',monospace; font-size:13px;
          color:var(--text-primary); outline:none;
          transition: border-color 0.2s;
          width:100%;
        }
        .landing-portal-container .field-local input::placeholder { color:var(--text-muted); }
        .landing-portal-container .field-local input:focus { border-color:var(--border-bright); }

        .landing-portal-container .modal-error-local {
          font-family:'DM Mono',monospace; font-size:11px;
          color:#ff6b5a; text-align:center;
          padding:8px; border:1px solid rgba(255,107,90,0.3); border-radius:2px;
          background:rgba(255,107,90,0.05);
        }

        .landing-portal-container .btn-login-local {
          background:var(--green-bright); color:#060c04;
          font-family:'Syne',sans-serif; font-weight:700; font-size:15px;
          border:none; padding:15px; border-radius:2px;
          cursor:pointer; letter-spacing:0.04em;
          transition: all 0.2s; width:100%;
        }
        .landing-portal-container .btn-login-local:hover { background:var(--amber-light); }
        .landing-portal-container .btn-login-local:disabled { opacity:0.5; cursor:not-allowed; }

        .landing-portal-container .modal-hint-local { font-family:'DM Mono',monospace; font-size:10px; color:var(--text-muted); text-align:center; letter-spacing:0.04em; }
        .landing-portal-container .modal-hint-local span { color:var(--green-bright); text-decoration:none; cursor: pointer; }
        .landing-portal-container .modal-hint-local span:hover { color:var(--amber-light); }

        /* ── LOADING SCREEN ── */
        .landing-portal-container .loading-overlay-screen-local {
          position: fixed;
          inset: 0;
          background: #060c04;
          z-index: 5000;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          color: var(--text-primary);
          opacity: 0;
          pointer-events: none;
          transition: opacity 0.4s ease-out;
          padding: 24px;
        }
        .landing-portal-container .loading-overlay-screen-local.visible {
          opacity: 1;
          pointer-events: all;
        }

        /* ── SLIDER CONTROLS ── */
        .slider-controls-container {
          position: absolute;
          bottom: 24px;
          left: 50%;
          transform: translateX(-50%);
          display: flex;
          align-items: center;
          gap: 16px;
          z-index: 30;
        }
        .slider-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: rgba(124, 252, 58, 0.2);
          border: 1px solid rgba(124, 252, 58, 0.4);
          cursor: pointer;
          transition: all 0.3s;
          padding: 0;
        }
        .slider-dot.active {
          background: var(--green-bright);
          transform: scale(1.3);
          box-shadow: 0 0 8px var(--green-bright);
        }
        .slider-arrow {
          background: var(--surface2);
          border: 1px solid var(--border);
          color: var(--text-secondary);
          width: 36px;
          height: 36px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.2s;
        }
        .slider-arrow:hover {
          border-color: var(--green-bright);
          color: var(--green-bright);
          box-shadow: 0 0 10px rgba(124, 252, 58, 0.2);
        }

        /* Light theme variant for the landing portal (when global theme=light) */
        html:not(.dark) .landing-portal-container {
          --bg: #f8f5ee;
          --surface: #f1ede3;
          --surface2: #e9e4d9;
          --green-bright: #166534;
          --green-mid: #14532d;
          --green-dark: #052e16;
          --green-muted: #274d2e;
          --amber: #b38a3a;
          --amber-light: #d4a843;
          --cream: #f5eed8;
          --text-primary: #1a2119;
          --text-secondary: #3f5139;
          --text-muted: #5f6f55;
          --border: rgba(6, 27, 14, 0.12);
          --border-bright: rgba(6, 27, 14, 0.25);
          background: var(--bg);
          color: var(--text-primary);
        }
        html:not(.dark) .landing-portal-container .nav-cta {
          background: var(--green-bright);
          color: #f8f5ee;
        }
        html:not(.dark) .landing-portal-container .nav-cta:hover {
          background: var(--amber);
          color: #1a2119;
        }
        html:not(.dark) .landing-portal-container nav {
          background: rgba(248, 245, 238, 0.92);
          border-bottom-color: rgba(6,27,14,0.1);
        }
        html:not(.dark) .landing-portal-container .loading-overlay-screen-local {
          background: #f4f0e6; /* warm cream, structured and not stark white */
          color: #1a2119;
        }
        html:not(.dark) .landing-portal-container .loading-overlay-screen-local .slider-arrow {
          border-color: rgba(0,0,0,0.2);
          color: #1a2119;
        }
        html:not(.dark) .landing-portal-container .theme-toggle-local {
          border-color: rgba(0,0,0,0.18);
          color: #1a2119;
          background: rgba(0,0,0,0.035);
        }
        html:not(.dark) .landing-portal-container .theme-toggle-local:hover {
          background: rgba(0,0,0,0.08);
          color: #000;
          border-color: rgba(0,0,0,0.3);
        }
        html:not(.dark) .landing-portal-container .slider-dot {
          background: rgba(22, 101, 52, 0.18);
          border-color: rgba(22, 101, 52, 0.35);
        }
        html:not(.dark) .landing-portal-container .slider-dot.active {
          box-shadow: 0 0 8px var(--green-bright);
        }
        html:not(.dark) .landing-portal-container .feature-num {
          color: rgba(20, 83, 45, 0.09);
        }
        /* Keep elegant dark portal frame for video in light theme (premium structured look) */
        html:not(.dark) .landing-portal-container .loading-overlay-screen-local > div[style*='background: #040803'] {
          background: #1f2a22 !important; /* rich warm dark for contrast with video */
          border-color: rgba(22,101,52,0.45) !important;
          box-shadow: 0 10px 40px rgba(0,0,0,0.12) !important;
        }

        /* Structured pretty telemetry panel in light theme */
        html:not(.dark) .landing-portal-container .loading-telemetry-panel {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 14px;
          padding: 20px 24px;
          box-shadow: 0 8px 32px rgba(0,0,0,0.08);
        }
        html:not(.dark) .landing-portal-container .loading-telemetry-panel > div[style*='color: #8aaa6a'] {
          color: var(--text-secondary) !important;
        }
        /* Progress track in light */
        html:not(.dark) .landing-portal-container .loading-overlay-screen-local .loading-telemetry-panel > div[style*='background: rgba(124, 252, 58, 0.08)'] {
          background: var(--surface-container-high) !important;
          border-color: var(--border) !important;
        }

        /* Spore dots nicer in light theme (structured, not overpowering neon) */
        html:not(.dark) .landing-portal-container .loading-overlay-screen-local > div[style*='width: 100%'][style*='height: 100%'] span[style*='background: #7cfc3a'] {
          background: var(--green-bright) !important;
          box-shadow: 0 0 6px rgba(22,101,52,0.4) !important;
        }
        html:not(.dark) .landing-portal-container .loading-overlay-screen-local > div[style*='width: 100%'][style*='height: 100%'] span[style*='background: #d4a843'] {
          background: var(--amber) !important;
          box-shadow: 0 0 6px rgba(179,138,58,0.4) !important;
        }
      `}</style>

      {/* Glow Orbs */}
      <div className="glow-orb-local a"></div>
      <div className="glow-orb-local b"></div>
      <div className="glow-orb-local c"></div>

      {/* ── NAVIGATION ── */}
      <nav>
        <div className="nav-logo">
          <img 
            src="/logo.png" 
            alt="Micorrizas AI Logo"
            className="w-10 h-10 shrink-0 object-contain"
            style={{ 
              filter: 'drop-shadow(0 0 8px rgba(124, 252, 58, 0.4))' 
            }} 
          />
          <span className="nav-logo-text">Micorrizas<span> AI</span></span>
        </div>
        <div className="nav-links">
          <button className={activeSlide === 0 ? 'active' : ''} onClick={() => setActiveSlide(0)}>Inicio</button>
          <button className={activeSlide === 1 ? 'active' : ''} onClick={() => setActiveSlide(1)}>Características</button>
          <button className={activeSlide === 2 ? 'active' : ''} onClick={() => setActiveSlide(2)}>Cómo funciona</button>
          <button className={activeSlide === 3 ? 'active' : ''} onClick={() => setActiveSlide(3)}>Ingreso</button>
        </div>
        <div className="flex items-center gap-3">
          {toggleTheme && (
            <button
              onClick={toggleTheme}
              className="theme-toggle-local flex items-center justify-center w-9 h-9 rounded-md border transition-colors"
              title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          )}
          <button className="nav-cta" onClick={() => setIsModalOpen(true)}>Ingresar al sistema</button>
        </div>
      </nav>

      {/* ── CAROUSEL VIEWPORT ── */}
      <div className="landing-carousel-viewport">
        
        {/* SLIDE 0: HERO / INICIO */}
        {activeSlide === 0 && (
          <header className="hero landing-slide animate-fade-in">
            <div className="hero-left">
              <div className="hero-badge">Ensamble Random Forest — Activo</div>
              <h1 className="hero-title">
                Predicción<br />
                <span className="line-accent">inteligente</span><br />
                de <span className="line-amber">micorrizas</span>
              </h1>
              <p className="hero-desc">
                Plataforma de bioinformática agrícola para cacao. Analiza datos físicos, 
                químicos y biológicos del suelo para predecir la abundancia de hongos micorrízicos 
                arbusculares (HMA) de forma verídica y con rigor científico.
              </p>
              <div className="hero-actions">
                <button className="btn-primary-local text-[#060c04]" onClick={() => setIsModalOpen(true)}>
                  Entrar al sistema
                </button>
                <button 
                  className="btn-ghost-local" 
                  onClick={() => setActiveSlide(1)}
                >
                  Ver características
                </button>
              </div>
              <div className="hero-stats">
                <div className="stat">
                  <span className="stat-val">94.0<span>%</span></span>
                  <span className="stat-label">Precisión K-Fold CV</span>
                </div>
                <div className="stat">
                  <span className="stat-val">150<span></span></span>
                  <span className="stat-label">Muestras reales en BD</span>
                </div>
                <div className="stat">
                  <span className="stat-val">20<span>+</span></span>
                  <span className="stat-label">Parámetros del suelo</span>
                </div>
              </div>
            </div>

            <div className="hero-visual">
              <div className="mycorrhiza-diagram">
                <div className="diagram-ring r1"></div>
                <div className="diagram-ring r2"></div>
                <div className="diagram-ring r3"></div>
                
                <div className="logo-center-local" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <img 
                    src="/logo.png" 
                    alt="Micorrizas AI Logo" 
                    className="w-24 h-24 shrink-0 object-contain"
                    style={{ 
                      filter: 'drop-shadow(0 0 15px rgba(124, 252, 58, 0.455))'
                    }} 
                  />
                </div>
                
                <div className="data-node n1">
                  <div className="node-label">Materia Orgánica</div>
                  <div className="node-val">3.5%</div>
                </div>
                <div className="data-node n2">
                  <div className="node-label">Certeza RandomForest</div>
                  <div className="node-val">Variable</div>
                </div>
                <div className="data-node n3">
                  <div className="node-label">pH Suelo</div>
                  <div className="node-val">5.8 pH</div>
                </div>
                <div className="data-node n4">
                  <div className="node-label">Fósforo (P)</div>
                  <div className="node-val">15 ppm</div>
                </div>
              </div>
            </div>
          </header>
        )}

        {/* SLIDE 1: CARACTERÍSTICAS REALES DEL SISTEMA */}
        {activeSlide === 1 && (
          <section className="features landing-slide animate-fade-in w-full">
            <div className="features-header">
              <div className="section-tag">Componentes del sistema</div>
              <h2 className="features-title">Lo que realmente implementa</h2>
              <p className="features-sub">Funcionalidades del sistema de predicción de abundancia de HFMA en cacao usando Random Forest sobre datos reales de campo.</p>
            </div>
            <div className="features-grid">
              
              <div className="feature-card">
                <div className="feature-num">01</div>
                <div className="feature-icon-wrapper">
                  <Activity className="w-5 h-5 shrink-0" />
                </div>
                <h3 className="feature-title">Clasificador Random Forest</h3>
                <p className="feature-desc">Modelo entrenado con 150 registros completos de laboratorio. Clasifica la abundancia fúngica en categorías reales: Alta, Media y Baja.</p>
                <span className="feature-tag">100 Estimadores · Ensamble</span>
              </div>

              <div className="feature-card">
                <div className="feature-num">02</div>
                <div className="feature-icon-wrapper">
                  <FileCode className="w-5 h-5 shrink-0" />
                </div>
                <h3 className="feature-title">Registro de Muestras y Datasets</h3>
                <p className="feature-desc">Ingresa los 20 parámetros medidos en fincas vía formulario o carga archivos con lotes de muestras. Se almacenan en el repositorio para historial y consultas posteriores.</p>
                <span className="feature-tag">20 Variables · Historial MySQL</span>
              </div>

              <div className="feature-card">
                <div className="feature-num">03</div>
                <div className="feature-icon-wrapper">
                  <Database className="w-5 h-5 shrink-0" />
                </div>
                <h3 className="feature-title">Panel de Control y Estadísticas</h3>
                <p className="feature-desc">Muestra resúmenes de predicciones almacenadas, distribución de categorías de abundancia HFMA y la importancia relativa de las variables en el clasificador Random Forest.</p>
                <span className="feature-tag">Datos del Repositorio</span>
              </div>

              <div className="feature-card">
                <div className="feature-num">04</div>
                <div className="feature-icon-wrapper">
                  <Dna className="w-5 h-5 shrink-0" />
                </div>
                <h3 className="feature-title">Interpretación y Reportes</h3>
                <p className="feature-desc">El modelo Random Forest predice la categoría (Alta/Media/Baja) y genera certeza. Opcionalmente usa Gemini para sintetizar interpretación científica y recomendaciones agronómicas basadas en los resultados.</p>
                <span className="feature-tag">RF + IA · Export TXT</span>
              </div>

              <div className="feature-card">
                <div className="feature-num">05</div>
                <div className="feature-icon-wrapper">
                  <Layers className="w-5 h-5 shrink-0" />
                </div>
                <h3 className="feature-title">Historial y Trazabilidad</h3>
                <p className="feature-desc">Registra y consulta todas las predicciones realizadas. Permite revisar detalles, comparaciones y generar reportes exportables de las muestras procesadas.</p>
                <span className="feature-tag">Historial · Export</span>
              </div>

              <div className="feature-card">
                <div className="feature-num">06</div>
                <div className="feature-icon-wrapper">
                  <ShieldCheck className="w-5 h-5 shrink-0" />
                </div>
                <h3 className="feature-title">Estadísticas y Validación del Modelo</h3>
                <p className="feature-desc">Incluye herramientas para visualizar el rendimiento del clasificador, como curvas de validación y distribuciones de acierto sobre los datos del repositorio.</p>
                <span className="feature-tag">Validación · Métricas</span>
              </div>

            </div>
          </section>
        )}

        {/* SLIDE 2: CÓMO FUNCIONA (FLUJO REAL) */}
        {activeSlide === 2 && (
          <section className="how landing-slide animate-fade-in w-full">
            <div>
              <div className="section-tag">Flujo de trabajo</div>
              <h2 className="how-title">¿Cómo funciona el sistema?</h2>
              <p className="how-desc">El sistema ingresa los parámetros de suelo y ambiente medidos en campo, ejecuta el clasificador Random Forest (entrenado con muestras reales) para predecir la categoría de abundancia de HFMA (Alta, Media o Baja) y opcionalmente genera un reporte interpretativo.</p>
              <div className="steps">
                
                <div className="step">
                  <div className="step-num">01</div>
                  <div className="step-content">
                    <div className="step-title">Ingreso de variables del lote</div>
                    <div className="step-desc">Se capturan 20+ variables (pH, Materia Orgánica, Fósforo, Nitrógeno, Potasio, Humedad, Sombra, Época de muestreo, entre otros).</div>
                  </div>
                </div>

                <div className="step">
                  <div className="step-num">02</div>
                  <div className="step-content">
                    <div className="step-title">Transformación de entradas</div>
                    <div className="step-desc">El predictor en Python aplica transformaciones (log10 en variables continuas) y mapeo de categorías para preparar el vector de 20 features que espera el modelo.</div>
                  </div>
                </div>

                <div className="step">
                  <div className="step-num">03</div>
                  <div className="step-content">
                    <div className="step-title">Inferencia y consenso del Ensamble</div>
                    <div className="step-desc">El modelo RandomForestClassifier predice la clase (Alta, Media, Baja) y calcula la certeza dinámica según los árboles del bosque.</div>
                  </div>
                </div>

                <div className="step">
                  <div className="step-num">04</div>
                  <div className="step-content">
                    <div className="step-title">Generación del reporte científico</div>
                    <div className="step-desc">Gemini AI sintetiza la interpretación del análisis físico-químico y produce recomendaciones detalladas sin inventar géneros fúngicos.</div>
                  </div>
                </div>

              </div>
            </div>

            <div className="terminal-local">
              <div className="terminal-bar-local">
                <div className="dot-local r"></div>
                <div className="dot-local y"></div>
                <div className="dot-local g"></div>
                <span className="terminal-title-local">micorrizas-engine v2.4.1</span>
              </div>
              <div className="terminal-body-local">
                <div><span className="t-prompt">$</span> <span className="t-cmd">python hfma_predictor.py --predict</span></div>
                <div className="t-output">→ Cargando modelo: <span className="t-val">data/hfma_model.joblib</span></div>
                <div className="t-output">→ Entradas: <span className="t-val">pH=5.8, MO=3.5%, P=15.2ppm, variedad=CCN-51</span></div>
                <div className="t-output">→ Ejecutando inferencia del clasificador Random Forest...</div>
                <div>&nbsp;</div>
                <div className="t-success">✓ Predicción completada en <span className="t-val">0.08s</span></div>
                <div className="t-success">✓ Categoría asignada: <span style={{ color: 'var(--green-bright)', fontWeight: 'bold' }}>ALTA</span></div>
                <div className="t-success">✓ Consenso de certeza del Ensamble: <span style={{ color: '#f0c96b', fontWeight: 'bold' }}>86.0%</span></div>
                <div>&nbsp;</div>
                <div><span className="t-prompt">$</span> <span className="cursor-local"></span></div>
              </div>
            </div>
          </section>
        )}

        {/* SLIDE 3: ACCESO AL SISTEMA / CTA */}
        {activeSlide === 3 && (
          <section className="cta-section-local landing-slide animate-fade-in w-full">
            <div className="section-tag justify-center">Acceso seguro</div>
            <h2 className="cta-title-local font-serif">Bioinformática en Cacao</h2>
            <p className="cta-sub-local">Inicia sesión como operador autorizado para registrar muestras,<br />subir datasets y generar diagnósticos de simbiosis micorrízica.</p>
            <button className="btn-primary-local text-[#060c04] text-[16px] px-12 py-5" onClick={() => setIsModalOpen(true)}>
              Entrar al sistema
            </button>
            <div className="cta-version-local">Micorrizas AI Unit • RandomForest Classifier • Dataset: 150 Muestras Reales</div>
          </section>
        )}

        {/* ── CAROUSEL CONTROLS ── */}
        <div className="slider-controls-container">
          <button className="slider-arrow" onClick={prevSlide}>
            <ChevronLeft className="w-5 h-5" />
          </button>
          
          <div className="flex gap-2">
            {[0, 1, 2, 3].map((idx) => (
              <button 
                key={idx}
                className={`slider-dot ${activeSlide === idx ? 'active' : ''}`}
                onClick={() => setActiveSlide(idx)}
                title={`Ir a diapositiva ${idx + 1}`}
              />
            ))}
          </div>

          <button className="slider-arrow" onClick={nextSlide}>
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

      </div>

      {/* ── FOOTER ── */}
      <footer>
        <div className="footer-logo-local">Micorrizas<span> AI</span> — Sistema Agrario de Predicción</div>
        <div className="footer-copy-local">© 2026 — Todos los derechos reservados</div>
      </footer>

      {/* ── MODAL LOGIN OVERLAY ── */}
      <div 
        className={`modal-overlay-local ${isModalOpen ? 'open' : ''}`} 
        onClick={(e) => { if (e.target === e.currentTarget) setIsModalOpen(false); }}
      >
        <div className="modal-local">
          <div className="modal-header-local">
            <img 
              src="/logo.png" 
              alt="Micorrizas AI Logo" 
              className="w-11 h-11 shrink-0 object-contain"
              style={{ 
                filter: 'drop-shadow(0 0 6px rgba(124,252,58,0.3))'
              }} 
            />
            <div className="modal-header-text-local">
              <span className="modal-sys-local">Sistema Agrario · Micorrizas</span>
              <span className="modal-htitle-local">Iniciar sesión</span>
            </div>
            <button className="modal-close-local" onClick={() => setIsModalOpen(false)}>✕</button>
          </div>
          
          <form onSubmit={handleLogin} className="modal-body-local">
            <div className="field-local">
              <label>Correo electrónico</label>
              <input 
                type="email" 
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="usuario@ejemplo.com" 
                required 
                autoComplete="username"
              />
            </div>
            <div className="field-local">
              <label>Contraseña</label>
              <input 
                type="password" 
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                placeholder="••••••••" 
                required 
                autoComplete="current-password"
              />
            </div>
            
            {errorText && (
              <div className="modal-error-local">{errorText}</div>
            )}
            
            <button 
              type="submit" 
              className="btn-login-local text-[#060c04]"
              disabled={isLoggingIn}
            >
              {isLoggingIn ? 'Verificando...' : 'Acceder al sistema →'}
            </button>
            
            <div className="modal-hint-local">
              Acceso restringido. Solo usuarios autorizados del sistema Micorrizas AI.
            </div>
          </form>
        </div>
      </div>

      {/* ── BIOLOGICAL SYSTEM COUPLING / TRANSITION SCREEN ── */}
      <div className={`loading-overlay-screen-local ${showLoadingAnimation ? 'visible' : ''}`}>
        <div style={{ position: 'relative', width: '340px', height: '340px', marginBottom: '2rem' }}>
          {/* Rotating Rings with different directions and speeds */}
          <svg style={{ position: 'absolute', width: '100%', height: '100%', transform: 'rotate(-45deg)' }}>
            <circle 
              cx="170" 
              cy="170" 
              r="110" 
              stroke="rgba(124, 252, 58, 0.4)" 
              strokeWidth="3" 
              fill="none" 
              strokeDasharray="10 5" 
              style={{ transformOrigin: '170px 170px', animation: 'rotate-ring 4s linear infinite' }} 
            />
            <circle 
              cx="170" 
              cy="170" 
              r="90" 
              stroke="rgba(124, 252, 58, 0.15)" 
              strokeWidth="1.5" 
              fill="none" 
              style={{ transformOrigin: '170px 170px', animation: 'rotate-ring-rev 6s linear infinite' }} 
            />
          </svg>
          
          {/* Dynamic Spin Dash path */}
          <svg style={{ position: 'absolute', width: '100%', height: '100%', transform: 'rotate(180deg)' }} viewBox="0 0 340 340">
            <circle 
              cx="170" 
              cy="170" 
              r="135" 
              stroke="rgba(124, 252, 58, 0.6)" 
              strokeWidth="2.5" 
              fill="none" 
              style={{ 
                transformOrigin: '170px 170px', 
                animation: 'spin-dash 3s ease-in-out infinite, rotate-ring 8s linear infinite' 
              }} 
            />
          </svg>

          {/* Bioluminescent fungal spore dots */}
          <div style={{ position: 'absolute', width: '100%', height: '100%' }}>
            <span style={{ position: 'absolute', top: '40px', left: '170px', width: '6px', height: '6px', borderRadius: '50%', background: '#7cfc3a', animation: 'fade-dot 1.2s infinite', animationDelay: '0.1s' }}></span>
            <span style={{ position: 'absolute', top: '170px', right: '40px', width: '6px', height: '6px', borderRadius: '50%', background: '#d4a843', animation: 'fade-dot 1.2s infinite', animationDelay: '0.4s' }}></span>
            <span style={{ position: 'absolute', bottom: '40px', left: '170px', width: '6px', height: '6px', borderRadius: '50%', background: '#7cfc3a', animation: 'fade-dot 1.2s infinite', animationDelay: '0.7s' }}></span>
            <span style={{ position: 'absolute', top: '170px', left: '40px', width: '6px', height: '6px', borderRadius: '50%', background: '#d4a843', animation: 'fade-dot 1.2s infinite', animationDelay: '1s' }}></span>
          </div>

          {/* Centering the brand logo representing mycorrhizae-host symbiosis as a high-tech video portal */}
          <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', width: '200px', height: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', overflow: 'hidden', background: '#040803', border: '2px solid rgba(124, 252, 58, 0.5)', boxShadow: '0 0 30px rgba(124, 252, 58, 0.4)' }}>
            <video 
              src="/sesion.mp4" 
              autoPlay 
              loop 
              muted 
              playsInline 
              style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
            />
          </div>
        </div>

        {/* Dynamic biological progress telemetry panel */}
        <div className="loading-telemetry-panel" style={{ width: '320px', textAlign: 'center' }}>
          <div style={{ fontFamily: "'DM Mono', monospace", fontSize: '38px', fontWeight: 600, color: 'var(--green-bright)', marginBottom: '0.6rem', letterSpacing: '-0.05em' }}>
            {loadingPercent}%
          </div>
          
          <div style={{ width: '100%', height: '8px', background: 'rgba(124, 252, 58, 0.08)', border: '1px solid rgba(124, 252, 58, 0.2)', borderRadius: '4px', overflow: 'hidden', position: 'relative' }}>
            <div style={{ height: '100%', background: 'linear-gradient(90deg, var(--green-mid), var(--green-bright))', width: `${loadingPercent}%`, transition: 'width 0.05s ease-out', boxShadow: '0 0 10px var(--green-bright)' }}></div>
          </div>

          <div style={{ marginTop: '1.2rem', fontFamily: "'DM Mono', monospace", fontSize: '13px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.08em', minHeight: '24px' }}>
            {loadingMessage}
          </div>
        </div>
      </div>

    </div>
  );
}
