import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Tablet, MessageCircle } from 'lucide-react';

const ADMIN_WHATSAPP_URL =
  'https://wa.me/5512997759925?text=Ol%C3%A1!%20Gostaria%20de%20conhecer%20e%20contratar%20o%20sistema%20PortaF%C3%A1cil%20para%20meu%20condom%C3%ADnio.';

export const Navbar: React.FC = () => {
  const location = useLocation();
  const path = location.pathname;

  const isTabletRoute =
    path === '/totem' ||
    path === '/kiosk' ||
    path.endsWith('/totem') ||
    path.endsWith('/kiosk');
  const isResidentRoute = path.startsWith('/morador');
  const isSuperAdminRoute = path.startsWith('/super-admin');
  const isPortariaRoute =
    path === '/portaria' ||
    path === '/admin' ||
    path.endsWith('/portaria') ||
    path.endsWith('/admin');

  // Totem, Morador e Super Admin não exibem a barra pública
  if (isTabletRoute || isResidentRoute || isSuperAdminRoute) {
    return null;
  }

  // Barra compacta exclusiva da Portaria (sem acesso à lista de condomínios)
  if (isPortariaRoute) {
    const slugMatch = path.match(/^\/([^/]+)\/(portaria|admin)$/);
    const totemPath = slugMatch ? `/${slugMatch[1]}/totem` : '/totem';

    return (
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 w-full">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <span className="text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 select-none">
            PortaFácil
          </span>

          <div className="flex items-center shrink-0">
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

  // Top Bar enxuta da Página de Vendas (contrato de 3 zonas, sem acesso direto ao Super Admin)
  return (
    <header className="bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-40 w-full">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zona 1: Wordmark */}
        <Link
          to="/"
          className="text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          PortaFácil
        </Link>

        {/* Zona 2: Links de navegação da página comercial */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <a
            href="#como-funciona"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Como funciona
          </a>
          <a
            href="#recursos"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Recursos
          </a>
          <a
            href="#planos"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Planos
          </a>
        </nav>

        {/* Zona 3: 1 ação principal — Contato com o Administrador no WhatsApp */}
        <div className="flex items-center shrink-0">
          <a
            href={ADMIN_WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>Falar com o administrador</span>
          </a>
        </div>
      </div>
    </header>
  );
};
