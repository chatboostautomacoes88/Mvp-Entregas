import React, { useState, useEffect, useCallback } from 'react';
import { dataService, UnitPattern, UNIT_PATTERNS } from '../services/dataService';
import { Condominium, PlanStatus, PRICE_PER_UNIT_BRL } from '../types';
import {
  Shield,
  Plus,
  Search,
  Pencil,
  Trash2,
  ExternalLink,
  Copy,
  Check,
  LogOut,
  X,
  Lock,
  Building2,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';

const DEFAULT_BLOCK_LETTERS = 'ABCDEFGHIJKLMNOP'.split('');

function getCondominiumUnitsTotal(cond: Condominium): number {
  return (cond.blocks_count || 8) * (cond.units_per_block || 16);
}

function getDefaultMonthlyPrice(unitsCount: number): number {
  return Math.max(1, unitsCount) * PRICE_PER_UNIT_BRL;
}

function buildDefaultBlockNames(count: number, previous: string[] = []): string[] {
  return Array.from({ length: count }, (_, idx) => {
    const existing = previous[idx];
    return existing !== undefined ? existing : DEFAULT_BLOCK_LETTERS[idx] || `${idx + 1}`;
  });
}

function parseUnitNumbers(raw: string): string[] {
  const seen = new Set<string>();
  return raw
    .split(/[\s,;]+/)
    .map((item) => item.trim())
    .filter((item) => {
      if (!item || seen.has(item)) return false;
      seen.add(item);
      return true;
    });
}

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export const SuperAdminDashboard: React.FC = () => {
  // Server-verified auth state (Bearer token kept strictly in JS memory, never localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState<string>('');
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [serverConfigured, setServerConfigured] = useState<boolean>(true);
  const [serverClaimed, setServerClaimed] = useState<boolean>(false);

  // Login / First-run setup form
  const [loginEmail, setLoginEmail] = useState<string>('');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState<boolean>(false);

  // Condominiums & filters
  const [condominiums, setCondominiums] = useState<Condominium[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [planStatusFilter, setPlanStatusFilter] = useState<'all' | PlanStatus>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Create modal state
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [newName, setNewName] = useState<string>('');
  const [newBlocksCount, setNewBlocksCount] = useState<number>(8);
  const [newBlockNames, setNewBlockNames] = useState<string[]>(() => buildDefaultBlockNames(8));
  const [newUnitPattern, setNewUnitPattern] = useState<UnitPattern>('16_padrao');
  const [newCustomUnitsText, setNewCustomUnitsText] = useState<string>(() =>
    UNIT_PATTERNS['16_padrao'].join(', ')
  );
  const [newPin, setNewPin] = useState<string>('1234');
  const [newPlanStatus, setNewPlanStatus] = useState<PlanStatus>('ativo');
  const [newPlanPrice, setNewPlanPrice] = useState<string>(() =>
    String(8 * UNIT_PATTERNS['16_padrao'].length * PRICE_PER_UNIT_BRL)
  );
  const [newPriceManual, setNewPriceManual] = useState<boolean>(false);
  const [newPlanExpiresAt, setNewPlanExpiresAt] = useState<string>('');
  const [newContactPhone, setNewContactPhone] = useState<string>('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState<boolean>(false);

  // Edit modal state
  const [editingCond, setEditingCond] = useState<Condominium | null>(null);
  const [editName, setEditName] = useState<string>('');
  const [editPin, setEditPin] = useState<string>('');
  const [editPlanStatus, setEditPlanStatus] = useState<PlanStatus>('ativo');
  const [editPlanPrice, setEditPlanPrice] = useState<string>('1280');
  const [editPlanExpiresAt, setEditPlanExpiresAt] = useState<string>('');
  const [editContactPhone, setEditContactPhone] = useState<string>('');
  const [savingEdit, setSavingEdit] = useState<boolean>(false);

  // Delete confirmation modal state
  const [deletingCond, setDeletingCond] = useState<Condominium | null>(null);
  const [deletingBusy, setDeletingBusy] = useState<boolean>(false);

  const showToast = (msg: string) => {
    setFeedbackMsg(msg);
    window.setTimeout(() => {
      setFeedbackMsg((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  useEffect(() => {
    const checkAuthConfig = async () => {
      setAuthChecking(true);
      try {
        const res = await fetch('/api/super-admin-auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'config-status' }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          configured?: boolean;
          claimed?: boolean;
        };
        setServerConfigured(Boolean(data.configured));
        setServerClaimed(Boolean(data.claimed));
      } catch {
        setServerConfigured(true);
      } finally {
        setAuthChecking(false);
      }
    };
    checkAuthConfig();
  }, []);

  const loadCondominiums = useCallback(async () => {
    setLoading(true);
    try {
      const list = await dataService.getCondominiums();
      setCondominiums(list);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authToken) {
      loadCondominiums();
    }
  }, [authToken, loadCondominiums]);

  const isFirstRunSetup = !serverConfigured && !serverClaimed;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);

    try {
      const action = isFirstRunSetup ? 'claim' : 'login';
      const res = await fetch('/api/super-admin-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          email: loginEmail.trim(),
          password: loginPassword,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        token?: string;
        email?: string;
        error?: string;
        needsSetup?: boolean;
      };

      if (!res.ok || !data.ok || !data.token) {
        if (data.needsSetup) {
          setServerConfigured(false);
          setServerClaimed(false);
        }
        setAuthError(data.error || 'Não foi possível autenticar.');
        return;
      }

      setAuthToken(data.token);
      setAdminEmail(data.email || loginEmail.trim());
      setLoginPassword('');
      if (action === 'claim') {
        setServerClaimed(true);
      }
    } catch {
      setAuthError('Erro de conexão com o servidor de autenticação.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSignOut = () => {
    setAuthToken(null);
    setAdminEmail('');
    setLoginPassword('');
  };

  const handleCreateCondominium = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    const trimmedName = newName.trim();
    if (trimmedName.length < 3) {
      setCreateError('Informe o nome completo do condomínio.');
      return;
    }

    const cleanPin = newPin.trim();
    if (cleanPin.length < 4 || !/^\d+$/.test(cleanPin)) {
      setCreateError('O PIN do tablet deve conter pelo menos 4 números.');
      return;
    }

    const parsedUnits = parseUnitNumbers(newCustomUnitsText);
    if (parsedUnits.length === 0) {
      setCreateError('Informe pelo menos um número de apartamento por bloco.');
      return;
    }

    const cleanedBlocks = newBlockNames.slice(0, newBlocksCount).map((name, idx) => {
      const trimmed = name.trim();
      return trimmed || DEFAULT_BLOCK_LETTERS[idx] || `${idx + 1}`;
    });

    const totalUnits = newBlocksCount * parsedUnits.length;
    const autoPrice = getDefaultMonthlyPrice(totalUnits);
    const parsedPrice = Number(newPlanPrice.replace(',', '.'));

    setCreating(true);
    try {
      await dataService.createCondominium({
        name: trimmedName,
        blocksCount: newBlocksCount,
        unitPattern: newUnitPattern,
        pin: cleanPin,
        customBlockNames: cleanedBlocks,
        customUnitNumbers: parsedUnits,
        plan_tier: 'Plano Único',
        plan_status: newPlanStatus,
        plan_price: Number.isNaN(parsedPrice) || parsedPrice <= 0 ? autoPrice : parsedPrice,
        plan_expires_at: newPlanExpiresAt.trim() || undefined,
        contact_phone: newContactPhone.trim() || undefined,
      });

      setShowCreateModal(false);
      setNewName('');
      setNewPin('1234');
      setNewBlocksCount(8);
      setNewBlockNames(buildDefaultBlockNames(8));
      setNewUnitPattern('16_padrao');
      setNewCustomUnitsText(UNIT_PATTERNS['16_padrao'].join(', '));
      setNewPlanStatus('ativo');
      setNewPlanPrice(String(8 * UNIT_PATTERNS['16_padrao'].length * PRICE_PER_UNIT_BRL));
      setNewPriceManual(false);
      setNewPlanExpiresAt('');
      setNewContactPhone('');

      await loadCondominiums();
      showToast('Condomínio cadastrado com sucesso.');
    } catch (err) {
      console.error(err);
      setCreateError('Não foi possível cadastrar o condomínio.');
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (cond: Condominium) => {
    const defaultPrice = getDefaultMonthlyPrice(getCondominiumUnitsTotal(cond));
    setEditingCond(cond);
    setEditName(cond.name);
    setEditPin(cond.pin || '1234');
    setEditPlanStatus(cond.plan_status || 'ativo');
    setEditPlanPrice(String(cond.plan_price ?? defaultPrice));
    setEditPlanExpiresAt(cond.plan_expires_at || '');
    setEditContactPhone(cond.contact_phone || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCond || !editName.trim()) return;
    setSavingEdit(true);
    try {
      const defaultPrice = getDefaultMonthlyPrice(getCondominiumUnitsTotal(editingCond));
      const parsedPrice = Number(editPlanPrice.replace(',', '.'));
      await dataService.updateCondominium(editingCond.id, {
        name: editName.trim(),
        pin: editPin.trim().length >= 4 ? editPin.trim() : editingCond.pin,
        plan_tier: 'Plano Único',
        plan_status: editPlanStatus,
        plan_price: Number.isNaN(parsedPrice) || parsedPrice <= 0 ? defaultPrice : parsedPrice,
        plan_expires_at: editPlanExpiresAt.trim(),
        contact_phone: editContactPhone.trim(),
      });
      setEditingCond(null);
      await loadCondominiums();
      showToast('Condomínio e plano atualizados.');
    } catch (err) {
      console.error(err);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleQuickStatusChange = async (cond: Condominium, status: PlanStatus) => {
    await dataService.updateCondominium(cond.id, { plan_status: status });
    await loadCondominiums();
    showToast(`Status de ${cond.name} alterado para ${status}.`);
  };

  const handleConfirmDelete = async () => {
    if (!deletingCond) return;
    setDeletingBusy(true);
    try {
      const removedName = deletingCond.name;
      await dataService.deleteCondominium(deletingCond.id);
      setDeletingCond(null);
      await loadCondominiums();
      showToast(`${removedName} excluído com sucesso.`);
    } catch (err) {
      console.error(err);
    } finally {
      setDeletingBusy(false);
    }
  };

  const copyUrl = (key: string, path: string) => {
    const fullUrl = `${window.location.origin}${path}`;
    navigator.clipboard?.writeText(fullUrl).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 2000);
  };

  // --- AUTH GATE VIEW ---
  if (!authToken) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-4">
            <div className="flex justify-center">
              <BrandLogo size="lg" onDark />
            </div>
            <div className="space-y-1.5 text-center">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-400">
                <Lock className="w-3.5 h-3.5" />
                <span>Acesso restrito</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                {authChecking
                  ? 'Carregando...'
                  : isFirstRunSetup
                  ? 'Configurar Super Admin'
                  : 'Painel Super Admin'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                {isFirstRunSetup
                  ? 'Defina o e-mail e a senha do administrador para iniciar o painel neste ambiente de pré-visualização.'
                  : 'Entre com suas credenciais de administrador para gerenciar condomínios e planos.'}
              </p>
            </div>
          </div>

          {!authChecking && (
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="sa-email"
                  className="block text-xs font-semibold text-slate-300 mb-1.5"
                >
                  E-mail
                </label>
                <input
                  id="sa-email"
                  type="email"
                  required
                  autoComplete="username"
                  placeholder="admin@seudominio.com"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="sa-password"
                  className="block text-xs font-semibold text-slate-300 mb-1.5"
                >
                  Senha
                </label>
                <input
                  id="sa-password"
                  type="password"
                  required
                  minLength={isFirstRunSetup ? 8 : 1}
                  autoComplete={isFirstRunSetup ? 'new-password' : 'current-password'}
                  placeholder="••••••••"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {authError && (
                <p className="text-xs font-semibold text-red-400 bg-red-950/60 border border-red-900 rounded-xl px-3.5 py-2.5">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full min-h-[46px] px-4 py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-bold text-sm rounded-xl transition-colors"
              >
                {authSubmitting
                  ? 'Validando...'
                  : isFirstRunSetup
                  ? 'Salvar e entrar no painel'
                  : 'Entrar no Super Admin'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // --- AUTHENTICATED SUPER ADMIN CONSOLE ---
  const totalCount = condominiums.length;
  const activeCount = condominiums.filter((c) => (c.plan_status || 'ativo') === 'ativo').length;
  const trialCount = condominiums.filter((c) => c.plan_status === 'teste').length;
  const mrr = condominiums
    .filter((c) => (c.plan_status || 'ativo') === 'ativo')
    .reduce(
      (acc, c) => acc + Number(c.plan_price ?? getDefaultMonthlyPrice(getCondominiumUnitsTotal(c))),
      0
    );

  const filteredConds = condominiums.filter((c) => {
    const status = c.plan_status || 'ativo';
    if (planStatusFilter !== 'all' && status !== planStatusFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.slug.toLowerCase().includes(q) ||
      (c.contact_phone || '').toLowerCase().includes(q)
    );
  });

  const parsedNewUnits = parseUnitNumbers(newCustomUnitsText);
  const totalNewApartments = newBlocksCount * parsedNewUnits.length;
  const suggestedNewPrice = getDefaultMonthlyPrice(totalNewApartments);
  const previewSlug = newName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const renderStatusText = (status: PlanStatus = 'ativo') => {
    if (status === 'ativo') {
      return <span className="text-xs font-bold text-emerald-700">Ativo</span>;
    }
    if (status === 'teste') {
      return <span className="text-xs font-bold text-amber-700">Em teste</span>;
    }
    return <span className="text-xs font-bold text-red-700">Suspenso</span>;
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-14">
      {/* Top Bar */}
      <header className="bg-slate-950 text-white border-b border-slate-800 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo size="sm" onDark />
            <div className="min-w-0 hidden sm:block">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-400">
                <Shield className="w-3.5 h-3.5 shrink-0" />
                <span>Super Admin</span>
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {adminEmail}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={loadCondominiums}
              className="min-h-[40px] px-3 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Atualizar</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="min-h-[40px] px-3.5 sm:px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Novo Condomínio</span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              title="Sair"
              className="min-h-[40px] px-3 py-2 bg-slate-900 hover:bg-red-950/70 border border-slate-800 hover:border-red-900 text-slate-300 hover:text-red-300 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 space-y-6">
        {feedbackMsg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{feedbackMsg}</span>
          </div>
        )}

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
            <p className="text-xs font-semibold text-slate-500">Condomínios</p>
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1 font-mono tabular-nums">
              {totalCount}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
            <p className="text-xs font-semibold text-emerald-700">Planos Ativos</p>
            <p className="text-2xl sm:text-3xl font-extrabold text-emerald-700 mt-1 font-mono tabular-nums">
              {activeCount}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
            <p className="text-xs font-semibold text-amber-700">Em Teste</p>
            <p className="text-2xl sm:text-3xl font-extrabold text-amber-700 mt-1 font-mono tabular-nums">
              {trialCount}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
            <p className="text-xs font-semibold text-blue-700">Receita Mensal Ativa</p>
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1 font-mono tabular-nums">
              {formatBRL(mrr)}
            </p>
          </div>
        </div>

        {/* Search & Plan Status Filters */}
        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 sm:p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Buscar condomínio, slug ou plano..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
            {(
              [
                { key: 'all', label: 'Todos' },
                { key: 'ativo', label: 'Ativos' },
                { key: 'teste', label: 'Em teste' },
                { key: 'suspenso', label: 'Suspensos' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setPlanStatusFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  planStatusFilter === tab.key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile Cards */}
        <div className="block lg:hidden space-y-3">
          {loading ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-400">
              Carregando condomínios...
            </div>
          ) : filteredConds.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
              <Building2 className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm text-slate-500">Nenhum condomínio encontrado.</p>
            </div>
          ) : (
            filteredConds.map((cond) => (
              <div
                key={cond.id}
                className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-extrabold text-slate-900 truncate">
                      {cond.name}
                    </h3>
                    <p className="text-xs font-mono text-slate-500 truncate">/{cond.slug}</p>
                  </div>
                  {renderStatusText(cond.plan_status)}
                </div>

                <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-semibold text-slate-900">Plano Único</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums font-bold text-slate-900">
                    {formatBRL(
                      Number(cond.plan_price ?? getDefaultMonthlyPrice(getCondominiumUnitsTotal(cond)))
                    )}
                    /mês
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {getCondominiumUnitsTotal(cond)} APs ({cond.blocks_count || 8} blocos)
                  </span>
                  {cond.plan_expires_at && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Vence {cond.plan_expires_at}</span>
                    </>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href={`/${cond.slug}/portaria`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <span>Portaria</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <a
                    href={`/${cond.slug}/totem`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <span>Totem</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => openEditModal(cond)}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-800 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Editar / Plano</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingCond(cond)}
                    className="px-3 py-1.5 rounded-lg bg-red-50 text-red-700 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Excluir</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden lg:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-3.5 px-5 font-semibold">Condomínio</th>
                  <th className="py-3.5 px-5 font-semibold">Estrutura</th>
                  <th className="py-3.5 px-5 font-semibold">Plano e Valor</th>
                  <th className="py-3.5 px-5 font-semibold">Status do Plano</th>
                  <th className="py-3.5 px-5 font-semibold">Links Exclusivos</th>
                  <th className="py-3.5 px-5 font-semibold text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      Carregando condomínios...
                    </td>
                  </tr>
                ) : filteredConds.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      Nenhum condomínio encontrado.
                    </td>
                  </tr>
                ) : (
                  filteredConds.map((cond) => (
                    <tr key={cond.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="font-bold text-slate-900">{cond.name}</div>
                        <div className="text-xs text-slate-500 font-mono">
                          /{cond.slug}
                          {cond.contact_phone ? ` · ${cond.contact_phone}` : ''}
                        </div>
                      </td>

                      <td className="py-3.5 px-5 font-mono text-xs text-slate-700 tabular-nums">
                        {getCondominiumUnitsTotal(cond)} APs · {cond.blocks_count || 8} blocos
                        <div className="text-slate-400">PIN: {cond.pin || '1234'}</div>
                      </td>

                      <td className="py-3.5 px-5">
                        <div className="font-semibold text-slate-900">
                          Plano Único ·{' '}
                          <span className="font-mono tabular-nums">
                            {formatBRL(
                              Number(
                                cond.plan_price ??
                                  getDefaultMonthlyPrice(getCondominiumUnitsTotal(cond))
                              )
                            )}
                            /mês
                          </span>
                        </div>
                        <div className="text-xs font-mono text-slate-500 tabular-nums">
                          Base R$ {PRICE_PER_UNIT_BRL},00/AP
                          {cond.plan_expires_at ? ` · Vence ${cond.plan_expires_at}` : ''}
                        </div>
                      </td>

                      <td className="py-3.5 px-5">
                        <select
                          aria-label={`Status do plano de ${cond.name}`}
                          value={cond.plan_status || 'ativo'}
                          onChange={(e) =>
                            handleQuickStatusChange(cond, e.target.value as PlanStatus)
                          }
                          className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                            (cond.plan_status || 'ativo') === 'ativo'
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : cond.plan_status === 'teste'
                              ? 'bg-amber-50 border-amber-200 text-amber-800'
                              : 'bg-red-50 border-red-200 text-red-800'
                          }`}
                        >
                          <option value="ativo">Ativo</option>
                          <option value="teste">Em teste</option>
                          <option value="suspenso">Suspenso</option>
                        </select>
                      </td>

                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => copyUrl(`p-${cond.id}`, `/${cond.slug}/portaria`)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                            title="Copiar link da Portaria"
                          >
                            {copiedKey === `p-${cond.id}` ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>Portaria</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => copyUrl(`t-${cond.id}`, `/${cond.slug}/totem`)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                            title="Copiar link do Totem"
                          >
                            {copiedKey === `t-${cond.id}` ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>Totem</span>
                          </button>

                          <a
                            href={`/${cond.slug}/portaria`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Abrir Portaria em nova aba"
                            className="p-1.5 text-slate-400 hover:text-blue-600 transition-colors"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        </div>
                      </td>

                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(cond)}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:text-blue-700 hover:bg-blue-50 inline-flex items-center gap-1 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Editar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingCond(cond)}
                            title="Excluir condomínio"
                            className="p-2 text-slate-400 hover:text-red-600 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* CREATE CONDOMINIUM MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-3.5">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-5 sm:p-7 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                Cadastrar Novo Condomínio
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCondominium} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nome do condomínio
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Residencial Villa Veneza"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  {previewSlug && (
                    <p className="text-[11px] font-mono text-slate-500 mt-1">
                      /{previewSlug}/portaria · /{previewSlug}/totem
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    WhatsApp do responsável / síndico
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: 5512999999999"
                    value={newContactPhone}
                    onChange={(e) => setNewContactPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              {/* Single Plan Controls (R$ 10/AP auto-calculated) */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-900">
                    Plano Único · R$ {PRICE_PER_UNIT_BRL},00 por apartamento ativo/mês
                  </span>
                  <span className="font-mono text-slate-600 tabular-nums">
                    {totalNewApartments} APs × R$ {PRICE_PER_UNIT_BRL},00 ={' '}
                    <strong className="text-slate-900">{formatBRL(suggestedNewPrice)}/mês</strong>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                    <select
                      value={newPlanStatus}
                      onChange={(e) => setNewPlanStatus(e.target.value as PlanStatus)}
                      className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      <option value="ativo">Ativo</option>
                      <option value="teste">Em teste</option>
                      <option value="suspenso">Suspenso</option>
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-700">
                        Valor (R$/mês)
                      </label>
                      {newPriceManual && (
                        <button
                          type="button"
                          onClick={() => {
                            setNewPriceManual(false);
                            setNewPlanPrice(String(suggestedNewPrice));
                          }}
                          className="text-[11px] font-semibold text-blue-600 hover:underline"
                        >
                          Recalcular
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={newPlanPrice}
                      onChange={(e) => {
                        setNewPriceManual(true);
                        setNewPlanPrice(e.target.value);
                      }}
                      className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Vencimento
                    </label>
                    <input
                      type="date"
                      value={newPlanExpiresAt}
                      onChange={(e) => setNewPlanExpiresAt(e.target.value)}
                      className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>
              </div>

              {/* Structure */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Quantidade de blocos
                  </label>
                  <select
                    value={newBlocksCount}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      setNewBlocksCount(n);
                      setNewBlockNames((prev) => buildDefaultBlockNames(n, prev));
                      if (!newPriceManual) {
                        const unitsPerBlock = parseUnitNumbers(newCustomUnitsText).length;
                        setNewPlanPrice(String(getDefaultMonthlyPrice(n * unitsPerBlock)));
                      }
                    }}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {Array.from({ length: 16 }, (_, idx) => idx + 1).map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? 'bloco' : 'blocos'}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Modelo de APs
                  </label>
                  <select
                    value={newUnitPattern}
                    onChange={(e) => {
                      const p = e.target.value as UnitPattern;
                      const nextText = UNIT_PATTERNS[p].join(', ');
                      setNewUnitPattern(p);
                      setNewCustomUnitsText(nextText);
                      if (!newPriceManual) {
                        setNewPlanPrice(
                          String(getDefaultMonthlyPrice(newBlocksCount * UNIT_PATTERNS[p].length))
                        );
                      }
                    }}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="16_padrao">16 por bloco</option>
                    <option value="12_padrao">12 por bloco</option>
                    <option value="8_padrao">8 por bloco</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    PIN do tablet
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    minLength={4}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              {/* Editable Block Names */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Nomes dos blocos (editável)
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {newBlockNames.slice(0, newBlocksCount).map((bName, idx) => (
                    <input
                      key={idx}
                      type="text"
                      value={bName}
                      onChange={(e) => {
                        const next = [...newBlockNames];
                        next[idx] = e.target.value;
                        setNewBlockNames(next);
                      }}
                      placeholder={`Bloco ${idx + 1}`}
                      className="px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  ))}
                </div>
              </div>

              {/* Editable Unit Numbers */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">
                    Números dos apartamentos por bloco
                  </label>
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {parsedNewUnits.length} por bloco · {totalNewApartments} total
                  </span>
                </div>
                <textarea
                  rows={2}
                  value={newCustomUnitsText}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setNewCustomUnitsText(nextVal);
                    if (!newPriceManual) {
                      const nextUnitsLen = parseUnitNumbers(nextVal).length;
                      if (nextUnitsLen > 0) {
                        setNewPlanPrice(
                          String(getDefaultMonthlyPrice(newBlocksCount * nextUnitsLen))
                        );
                      }
                    }
                  }}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {createError && <p className="text-xs font-semibold text-red-600">{createError}</p>}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  disabled={creating}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold transition-colors"
                >
                  {creating ? 'Cadastrando...' : 'Cadastrar Condomínio'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT CONDOMINIUM & PLAN MODAL */}
      {editingCond && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-3.5">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-7 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Editar Condomínio e Plano
                </h2>
                <p className="text-xs font-mono text-slate-500">/{editingCond.slug}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCond(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nome do condomínio
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    PIN do tablet
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    minLength={4}
                    value={editPin}
                    onChange={(e) => setEditPin(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Contato responsável
                  </label>
                  <input
                    type="text"
                    placeholder="5512999999999"
                    value={editContactPhone}
                    onChange={(e) => setEditContactPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-900">
                    Plano Único · {getCondominiumUnitsTotal(editingCond)} APs ativos
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditPlanPrice(
                        String(getDefaultMonthlyPrice(getCondominiumUnitsTotal(editingCond)))
                      )
                    }
                    className="font-semibold text-blue-600 hover:underline font-mono tabular-nums"
                  >
                    Aplicar base (
                    {formatBRL(getDefaultMonthlyPrice(getCondominiumUnitsTotal(editingCond)))})
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Status do plano
                    </label>
                    <select
                      value={editPlanStatus}
                      onChange={(e) => setEditPlanStatus(e.target.value as PlanStatus)}
                      className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      <option value="ativo">Ativo</option>
                      <option value="teste">Em teste</option>
                      <option value="suspenso">Suspenso</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Valor mensal (R$)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={editPlanPrice}
                      onChange={(e) => setEditPlanPrice(e.target.value)}
                      className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Vencimento
                    </label>
                    <input
                      type="date"
                      value={editPlanExpiresAt}
                      onChange={(e) => setEditPlanExpiresAt(e.target.value)}
                      className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCond(null)}
                  disabled={savingEdit}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold transition-colors"
                >
                  {savingEdit ? 'Salvando...' : 'Salvar Alterações'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deletingCond && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-3.5">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-red-50 text-red-600 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-extrabold text-slate-900">Excluir condomínio?</h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Você está prestes a remover <strong>{deletingCond.name}</strong> (/{deletingCond.slug}). Todos os blocos, unidades e histórico de entregas vinculados serão excluídos permanentemente.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingCond(null)}
                disabled={deletingBusy}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deletingBusy}
                className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs sm:text-sm font-bold transition-colors"
              >
                {deletingBusy ? 'Excluindo...' : 'Confirmar exclusão'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
