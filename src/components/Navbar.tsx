import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Tablet, ShieldCheck } from 'lucide-react';

export const Navbar: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const path = location.pathname;
  const isTabletRoute =
    path === '/totem' ||
    path === '/kiosk' ||
    path.endsWith('/totem') ||
    path.endsWith('/kiosk');
  const isResidentRoute = path.startsWith('/morador');
  const isPortariaRoute =
    path === '/portaria' ||
    path === '/admin' ||
    path.endsWith('/portaria') ||
    path.endsWith('/admin');

  // Tablets em modo Totem e tela do Morador não exibem barra de navegação
  if (isTabletRoute || isResidentRoute) {
    return null;
  }

  // Barra compacta exclusiva da Portaria
  if (isPortariaRoute) {
    const slugMatch = path.match(/^\/([^/]+)\/(portaria|admin)$/);
    const totemPath = slugMatch ? `/${slugMatch[1]}/totem` : '/totem';

    return (
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 w-full">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 hover:text-blue-600 transition-colors"
          >
            PortaFácil
          </button>

          <div className="flex items-center gap-4 shrink-0">
            <Link
              to="/"
              className="text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
            >
              Condomínios
            </Link>
            <Link
              to={totemPath}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors"
            >
              <Tablet className="w-4 h-4 shrink-0" />
              <span>Abrir Totem</span>
            </Link>
          </div>
        </div>
      </header>
    );
  }

  // Top Bar enxuta da Landing Page (contrato de 3 zonas)
  return (
    <header className="bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-40 w-full">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zona 1: Wordmark limpa */}
        <Link
          to="/"
          className="text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          PortaFácil
        </Link>

        {/* Zona 2: Links de navegação concisos */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <a
            href="#como-funciona"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Como funciona
          </a>
          <a
            href="#acessar"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Totem e Portaria
          </a>
          <Link
            to="/portaria"
            className="inline-flex items-center gap-1.5 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="w-4 h-4 text-slate-400" />
            <span>Portaria</span>
          </Link>
        </nav>

        {/* Zona 3: 1 ação principal */}
        <div className="flex items-center shrink-0">
          <a
            href="#cadastro"
            className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Cadastrar condomínio
          </a>
        </div>
      </div>
    </header>
  );
};
