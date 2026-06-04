/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  LayoutDashboard, 
  FlaskConical, 
  History, 
  Database, 
  BarChart, 
  HelpCircle, 
  BookOpen,
  Menu,
  X,
  LogOut,
  User,
  Sun,
  Moon
} from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  operatorName: string;
  operatorEmail: string;
  onLogout: () => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
}

export default function Sidebar({ 
  activeTab, 
  setActiveTab, 
  isOpen, 
  setIsOpen,
  operatorName,
  operatorEmail,
  onLogout,
  theme,
  toggleTheme
}: SidebarProps) {
  const menuItems = [
    { id: 'dashboard', label: 'Panel de Control', icon: LayoutDashboard },
    { id: 'new-prediction', label: 'Nueva Predicción', icon: FlaskConical },
    { id: 'history', label: 'Historial', icon: History },
    { id: 'dataset', label: 'Cargar Datos', icon: Database },
    { id: 'statistics', label: 'Estadísticas', icon: BarChart },
    { id: 'users', label: 'Gestión de Usuarios', icon: User },
  ];

  const handleNavClick = (id: string) => {
    setActiveTab(id);
    setIsOpen(false); // Close mobile sidebar
  };

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-neutral-900/40 backdrop-blur-sm z-40 md:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Main Navigation Drawer */}
      <nav className={`
        fixed left-0 top-0 h-full w-64 bg-background border-r border-outline-variant 
        flex flex-col py-10 z-40 transition-transform duration-300 ease-in-out
        md:translate-x-0 
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
      `} id="side-nav-bar">
        
        {/* Close Button on Mobile */}
        <button 
          className="absolute top-4 right-4 text-on-surface-variant hover:text-on-surface md:hidden"
          onClick={() => setIsOpen(false)}
        >
          <X className="w-5 h-5" />
        </button>

        {/* Branding Header Area */}
        <div className="px-6 mb-10 flex items-center gap-3">
          <img 
            src="/logo.png" 
            alt="Micorrizas AI Logo" 
            className="w-12 h-12 object-contain shrink-0"
            referrerPolicy="no-referrer"
          />
          <div>
            <h1 className="font-serif text-xl font-bold leading-tight text-primary">
              Micorrizas AI
            </h1>
            <p className="text-xs font-bold uppercase tracking-wider text-secondary">
              Unidad de Bioinformática
            </p>
          </div>
        </div>

        {/* Navigation Link Menu Items */}
        <ul className="flex-1 space-y-1.5 px-3">
          {menuItems.map((item) => {
            const IconComponent = item.icon;
            const isActive = activeTab === item.id || (item.id === 'new-prediction' && activeTab === 'results');
            return (
              <li key={item.id}>
                <button
                   onClick={() => handleNavClick(item.id)}
                  className={`
                    w-full flex items-center gap-3.5 px-4 py-3 rounded-lg font-sans text-sm font-medium
                    transition-all duration-200 group relative
                    ${isActive 
                      ? 'text-primary bg-secondary-container font-semibold border-r-4 border-primary' 
                      : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
                    }
                  `}
                >
                  <IconComponent className={`w-5 h-5 shrink-0 ${isActive ? 'text-primary' : 'text-on-surface-variant group-hover:text-on-surface'}`} />
                  {item.label}
                </button>
              </li>
            );
          })}
        </ul>

        {/* Static Document Footer Links */}
        <div className="mt-auto px-3 pt-6 border-t border-outline-variant/30 space-y-1.5">
          <button
            onClick={() => handleNavClick('support')}
            className={`
              w-full flex items-center gap-3.5 px-4 py-2 rounded-lg font-sans text-sm font-medium text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-all duration-200
              ${activeTab === 'support' ? 'bg-surface-container font-semibold text-primary' : ''}
            `}
          >
            <HelpCircle className="w-5 h-5 shrink-0 text-on-surface-variant" />
            Soporte Técnico
          </button>
          
          <button
            onClick={() => handleNavClick('documentation')}
            className={`
              w-full flex items-center gap-3.5 px-4 py-2 rounded-lg font-sans text-sm font-medium text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-all duration-200
              ${activeTab === 'documentation' ? 'bg-surface-container font-semibold text-primary' : ''}
            `}
          >
            <BookOpen className="w-5 h-5 shrink-0 text-on-surface-variant" />
            Documentación SOP
          </button>

          {/* User profile info and logout button */}
          <div className="pt-4 mt-2 border-t border-outline-variant/30 px-1 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center font-bold text-xs shrink-0 select-none">
                <User className="w-4 h-4 text-on-secondary-container" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-primary truncate leading-tight">{operatorName}</p>
                <p className="text-[10px] text-on-surface-variant truncate leading-none mt-0.5">{operatorEmail}</p>
              </div>
            </div>

            {/* Theme toggle */}
            <div className="flex items-center justify-between px-1">
              <span className="text-[10px] font-medium text-on-surface-variant">Tema</span>
              <button
                onClick={toggleTheme}
                className="flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container px-2.5 py-1 text-xs font-semibold text-on-surface hover:bg-surface-container-high hover:text-primary transition-colors cursor-pointer"
                title={theme === 'light' ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro'}
              >
                {theme === 'light' ? (
                  <>
                    <Sun className="w-3.5 h-3.5" />
                    <span>Claro</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5" />
                    <span>Oscuro</span>
                  </>
                )}
              </button>
            </div>
            
            <button
              onClick={() => {
                if (isOpen) setIsOpen(false);
                onLogout();
              }}
              className="w-full flex items-center justify-center gap-2 py-1.5 px-3 rounded-lg border border-outline-variant hover:bg-error-container/10 hover:text-error text-on-surface-variant hover:border-error/20 text-xs font-bold transition-all duration-150 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Cerrar Sesión</span>
            </button>
          </div>
        </div>
      </nav>
    </>
  );
}
