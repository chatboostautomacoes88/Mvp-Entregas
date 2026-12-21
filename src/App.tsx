/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { HomeOverview } from './components/HomeOverview';
import { KioskHome } from './components/KioskHome';
import { AdminDashboard } from './components/AdminDashboard';
import { ResidentConfirm } from './components/ResidentConfirm';
import { SuperAdminDashboard } from './components/SuperAdminDashboard';

export default function App() {
  return (
    <BrowserRouter>
      <Navbar />
      <Routes>
        {/* Página de vendas comercial (sem acesso direto ao Super Admin) */}
        <Route path="/" element={<HomeOverview />} />

        {/* Painel privado do Super Admin (login por e-mail e senha) */}
        <Route path="/super-admin" element={<SuperAdminDashboard />} />

        {/* Rotas multi-tenant por condomínio (/:slug/totem e /:slug/portaria) */}
        <Route path="/:slug/totem" element={<KioskHome />} />
        <Route path="/:slug/kiosk" element={<KioskHome />} />
        <Route path="/:slug/portaria" element={<AdminDashboard />} />
        <Route path="/:slug/admin" element={<AdminDashboard />} />

        {/* Rotas padrão (condomínio ativo) */}
        <Route path="/totem" element={<KioskHome />} />
        <Route path="/kiosk" element={<KioskHome />} />
        <Route path="/portaria" element={<AdminDashboard />} />
        <Route path="/admin" element={<AdminDashboard />} />

        {/* Rota do Morador (Confirmação ao vivo via link no WhatsApp) */}
        <Route path="/morador/:deliveryId" element={<ResidentConfirm />} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
