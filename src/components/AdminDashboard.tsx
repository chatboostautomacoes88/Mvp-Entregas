import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  dataService,
  isDeliveryOrder,
  getWaitDurationMs,
  getWaitReferenceMs,
  formatCountdown,
} from '../services/dataService';
import { notificationService, WhatsAppInstanceState } from '../services/notificationService';
import { Condominium, Delivery, DeliveryStatus, Unit, Block } from '../types';
import {
  Package,
  Clock,
  CheckCircle,
  Search,
  RefreshCw,
  Plus,
  Building2,
  User,
  Phone,
  Shield,
  Trash2,
  X,
  Link2,
  Copy,
  Check,
  ExternalLink,
  KeyRound,
  ArrowDownCircle,
  ShieldCheck,
  Pencil,
  Save,
  Send,
  QrCode,
  Wifi,
  WifiOff,
  LogOut,
  AlertTriangle,
  XCircle,
} from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { slug } = useParams<{ slug?: string }>();

  const [condominium, setCondominium] = useState<Condominium | null>(null);
  const [condominiumId, setCondominiumId] = useState<string>('d3b07384-d113-4ec2-a799-967a99f18730');
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [blockFilter, setBlockFilter] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'deliveries' | 'units' | 'whatsapp' | 'routes'>('deliveries');

  // Routes & PIN management
  const [copiedRoute, setCopiedRoute] = useState<string | null>(null);
  const [tenantPin, setTenantPin] = useState<string>('1234');
  const [pinSavedMsg, setPinSavedMsg] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // WhatsApp Evolution API per-condominium instance state
  const [waState, setWaState] = useState<WhatsAppInstanceState | 'loading'>('loading');
  const [waInstanceName, setWaInstanceName] = useState<string>('');
  const [waQrCode, setWaQrCode] = useState<string | null>(null);
  const [waPairingCode, setWaPairingCode] = useState<string | null>(null);
  const [waActionLoading, setWaActionLoading] = useState<boolean>(false);
  const [waError, setWaError] = useState<string | null>(null);
  const [testPhone, setTestPhone] = useState<string>('');
  const [testingWhatsApp, setTestingWhatsApp] = useState<boolean>(false);
  const [testWhatsAppResult, setTestWhatsAppResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // New Unit modal state
  const [showNewUnitModal, setShowNewUnitModal] = useState<boolean>(false);
  const [newBlockId, setNewBlockId] = useState<string>('');
  const [newNumber, setNewNumber] = useState<string>('');
  const [newResident, setNewResident] = useState<string>('');
  const [newWhatsapp, setNewWhatsapp] = useState<string>('');

  // Contact & Unit editor state
  const [unitSearchQuery, setUnitSearchQuery] = useState<string>('');
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null);
  const [editBlockId, setEditBlockId] = useState<string>('');
  const [editNumber, setEditNumber] = useState<string>('');
  const [editResident, setEditResident] = useState<string>('');
  const [editWhatsapp, setEditWhatsapp] = useState<string>('');
  const [savingUnit, setSavingUnit] = useState<boolean>(false);

  // Bulk inline contact edit state
  const [isBulkEditing, setIsBulkEditing] = useState<boolean>(false);
  const [bulkDrafts, setBulkDrafts] = useState<
    Record<string, { number: string; resident_name: string; whatsapp: string }>
  >({});
  const [savingBulk, setSavingBulk] = useState<boolean>(false);
  const [contactsSavedMsg, setContactsSavedMsg] = useState<string | null>(null);

  // Block rename state
  const [renamingBlockId, setRenamingBlockId] = useState<string | null>(null);
  const [renameBlockValue, setRenameBlockValue] = useState<string>('');
  const [savingBlockName, setSavingBlockName] = useState<boolean>(false);
  const [resendingDeliveryId, setResendingDeliveryId] = useState<string | null>(null);

  const loadDeliveries = useCallback(async (condId?: string) => {
    try {
      const fetched = await dataService.getDeliveries(condId || condominiumId);
      setDeliveries(fetched);
    } catch (err) {
      console.error(err);
    }
  }, [condominiumId]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const cond = await dataService.getCondominium(slug);
      setCondominium(cond);
      setCondominiumId(cond.id);
      setTenantPin(dataService.getTenantPin(cond.id, cond.pin));
      dataService.setActiveCondominiumId(cond.id);

      const [fetchedDeliveries, fetchedUnits, fetchedBlocks] = await Promise.all([
        dataService.getDeliveries(cond.id),
        dataService.getUnits(cond.id),
        dataService.getBlocks(cond.id),
      ]);

      setDeliveries(fetchedDeliveries);
      setUnits(fetchedUnits);
      setBlocks(fetchedBlocks);
      if (fetchedBlocks.length > 0) {
        setNewBlockId(fetchedBlocks[0].id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!condominiumId) return;
    const unsubscribe = dataService.subscribeToDeliveries(() => {
      setNowMs(Date.now());
      loadDeliveries(condominiumId);
    });
    const poll = window.setInterval(() => {
      setNowMs(Date.now());
      loadDeliveries(condominiumId);
    }, 1000);

    return () => {
      unsubscribe();
      window.clearInterval(poll);
    };
  }, [condominiumId, loadDeliveries]);

  const currentSlug = condominium?.slug || 'jardim-das-flores';

  const checkWhatsAppStatus = useCallback(async (targetSlug: string, silent = false) => {
    if (!silent) {
      setWaState('loading');
      setWaError(null);
    }
    const result = await notificationService.getInstanceStatus(targetSlug);
    if (!result.ok) {
      if (!silent) {
        setWaState('close');
        setWaError(result.error || 'Não foi possível verificar o status do WhatsApp.');
      }
      return;
    }
    if (result.instanceName) setWaInstanceName(result.instanceName);
    const nextState = result.state || 'close';
    setWaState(nextState);
    if (nextState === 'open') {
      setWaQrCode(null);
      setWaPairingCode(null);
      setWaError(null);
    }
  }, []);

  useEffect(() => {
    if (activeTab !== 'whatsapp' || !condominium?.slug) return;
    checkWhatsAppStatus(condominium.slug);
  }, [activeTab, condominium?.slug, checkWhatsAppStatus]);

  useEffect(() => {
    if (activeTab !== 'whatsapp' || !condominium?.slug) return;
    if (!waQrCode && waState !== 'connecting') return;

    const timer = window.setInterval(() => {
      checkWhatsAppStatus(condominium.slug, true);
    }, 4000);

    return () => window.clearInterval(timer);
  }, [activeTab, condominium?.slug, waQrCode, waState, checkWhatsAppStatus]);

  const handleConnectWhatsApp = async () => {
    setWaActionLoading(true);
    setWaError(null);
    const result = await notificationService.connectInstance(currentSlug);
    setWaActionLoading(false);

    if (!result.ok) {
      setWaError(result.error || 'Não foi possível gerar o QR Code.');
      return;
    }

    if (result.instanceName) setWaInstanceName(result.instanceName);
    const nextState = result.state || 'connecting';
    setWaState(nextState);

    if (nextState === 'open') {
      setWaQrCode(null);
      setWaPairingCode(null);
    } else {
      const safeQr =
        typeof result.qrCodeBase64 === 'string' &&
        /^data:image\/(png|jpeg|webp);base64,/.test(result.qrCodeBase64)
          ? result.qrCodeBase64
          : null;
      setWaQrCode(safeQr);
      setWaPairingCode(result.pairingCode || null);
      if (!safeQr && !result.pairingCode) {
        setWaError('Instância criada, mas o QR Code ainda está carregando. Clique em Atualizar QR Code.');
      }
    }
  };

  const handleDisconnectWhatsApp = async () => {
    setWaActionLoading(true);
    setWaError(null);
    const result = await notificationService.disconnectInstance(currentSlug);
    setWaActionLoading(false);

    if (!result.ok) {
      setWaError(result.error || 'Não foi possível desconectar o WhatsApp.');
      return;
    }
    setWaState('close');
    setWaQrCode(null);
    setWaPairingCode(null);
  };

  const handleToggleStatus = async (delivery: Delivery) => {
    const nextStatus: DeliveryStatus =
      delivery.status === 'Retirada'
        ? isDeliveryOrder(delivery)
          ? 'Sem resposta'
          : 'Deixar na portaria'
        : 'Retirada';
    await dataService.updateDeliveryStatus(delivery.id, nextStatus);
    await loadDeliveries(condominiumId);
  };

  const handleResendDelivery = async (deliveryId: string) => {
    if (resendingDeliveryId) return;
    setResendingDeliveryId(deliveryId);
    try {
      await dataService.resendDeliveryNotification(deliveryId);
      await loadDeliveries(condominiumId);
    } catch (err) {
      console.error(err);
    } finally {
      setResendingDeliveryId(null);
    }
  };

  const handleCreateUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNumber.trim()) return;

    try {
      await dataService.addUnit({
        condominium_id: condominiumId,
        block_id: newBlockId,
        number: newNumber.trim(),
        resident_name: newResident.trim() || undefined,
        whatsapp: newWhatsapp.trim() || undefined,
        active: true,
      });

      setNewNumber('');
      setNewResident('');
      setNewWhatsapp('');
      setShowNewUnitModal(false);
      await loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleRemoveUnit = async (unitId: string) => {
    await dataService.removeUnit(unitId);
    await loadData();
  };

  const showContactsFeedback = (message: string) => {
    setContactsSavedMsg(message);
    window.setTimeout(() => {
      setContactsSavedMsg((prev) => (prev === message ? null : prev));
    }, 3000);
  };

  const openEditUnitModal = (unit: Unit) => {
    setEditingUnit(unit);
    setEditBlockId(unit.block_id);
    setEditNumber(unit.number);
    setEditResident(unit.resident_name || '');
    setEditWhatsapp(unit.whatsapp || '');
  };

  const handleSaveUnitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUnit || !editNumber.trim()) return;
    setSavingUnit(true);
    try {
      await dataService.updateUnit(editingUnit.id, {
        block_id: editBlockId || editingUnit.block_id,
        number: editNumber.trim(),
        resident_name: editResident.trim(),
        whatsapp: editWhatsapp.trim(),
      });
      setEditingUnit(null);
      await loadData();
      showContactsFeedback('Contato atualizado com sucesso.');
    } catch (err) {
      console.error(err);
    } finally {
      setSavingUnit(false);
    }
  };

  const startBulkEdit = () => {
    const drafts: Record<string, { number: string; resident_name: string; whatsapp: string }> = {};
    units.forEach((u) => {
      drafts[u.id] = {
        number: u.number,
        resident_name: u.resident_name || '',
        whatsapp: u.whatsapp || '',
      };
    });
    setBulkDrafts(drafts);
    setIsBulkEditing(true);
  };

  const cancelBulkEdit = () => {
    setIsBulkEditing(false);
    setBulkDrafts({});
  };

  const updateBulkDraft = (
    unitId: string,
    field: 'number' | 'resident_name' | 'whatsapp',
    value: string
  ) => {
    setBulkDrafts((prev) => ({
      ...prev,
      [unitId]: {
        number: prev[unitId]?.number ?? '',
        resident_name: prev[unitId]?.resident_name ?? '',
        whatsapp: prev[unitId]?.whatsapp ?? '',
        [field]: value,
      },
    }));
  };

  const handleSaveBulkEdit = async () => {
    const changedItems: Array<{
      id: string;
      number: string;
      resident_name: string;
      whatsapp: string;
    }> = [];

    units.forEach((u) => {
      const draft = bulkDrafts[u.id];
      if (!draft) return;
      const nextNum = draft.number.trim() || u.number;
      const nextRes = draft.resident_name.trim();
      const nextWa = draft.whatsapp.trim();
      if (
        nextNum !== u.number ||
        nextRes !== (u.resident_name || '') ||
        nextWa !== (u.whatsapp || '')
      ) {
        changedItems.push({
          id: u.id,
          number: nextNum,
          resident_name: nextRes,
          whatsapp: nextWa,
        });
      }
    });

    if (changedItems.length === 0) {
      setIsBulkEditing(false);
      setBulkDrafts({});
      return;
    }

    setSavingBulk(true);
    try {
      await dataService.updateUnitsBulk(changedItems);
      setIsBulkEditing(false);
      setBulkDrafts({});
      await loadData();
      showContactsFeedback(
        `${changedItems.length} ${changedItems.length === 1 ? 'contato salvo' : 'contatos salvos'} com sucesso.`
      );
    } catch (err) {
      console.error(err);
    } finally {
      setSavingBulk(false);
    }
  };

  const handleSaveRenameBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingBlockId || !renameBlockValue.trim()) return;
    setSavingBlockName(true);
    try {
      await dataService.updateBlock(renamingBlockId, renameBlockValue.trim());
      setRenamingBlockId(null);
      setRenameBlockValue('');
      await loadData();
      showContactsFeedback('Nome do bloco atualizado.');
    } catch (err) {
      console.error(err);
    } finally {
      setSavingBlockName(false);
    }
  };

  const normalizeStatus = (status: string): DeliveryStatus => {
    if (status === 'Aguardando') return 'Aguardando resposta';
    return status as DeliveryStatus;
  };

  // Calculations
  const comingDownCount = deliveries.filter(
    (d) => normalizeStatus(d.status) === 'Morador descendo'
  ).length;
  const pendingCount = deliveries.filter((d) => {
    const s = normalizeStatus(d.status);
    return (
      s === 'Aguardando resposta' ||
      s === 'Deixar na portaria' ||
      s === 'Sem resposta'
    );
  }).length;
  const withdrawnCount = deliveries.filter((d) => normalizeStatus(d.status) === 'Retirada').length;

  // Filtered deliveries
  const filteredDeliveries = deliveries.filter((d) => {
    const normalized = normalizeStatus(d.status);
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'Sem resposta'
        ? normalized === 'Sem resposta' || normalized === 'Morador indisponível'
        : normalized === statusFilter);
    const unitText = d.units ? `${d.units.blocks?.name}-${d.units.number}` : '';
    const carrierText = d.carrier || '';
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      unitText.toLowerCase().includes(query) || carrierText.toLowerCase().includes(query);
    return matchesStatus && matchesSearch;
  });

  // Filtered units
  const filteredUnits = units.filter((u) => {
    if (blockFilter !== 'all' && u.block_id !== blockFilter) return false;
    const q = unitSearchQuery.trim().toLowerCase();
    if (!q) return true;
    const block = blocks.find((b) => b.id === u.block_id);
    const label = `${block?.name || ''}-${u.number}`.toLowerCase();
    return (
      label.includes(q) ||
      u.number.toLowerCase().includes(q) ||
      (block?.name || '').toLowerCase().includes(q) ||
      (u.resident_name || '').toLowerCase().includes(q) ||
      (u.whatsapp || '').toLowerCase().includes(q)
    );
  });

  const selectedBlockObj =
    blockFilter !== 'all' ? blocks.find((b) => b.id === blockFilter) || null : null;

  const renderStatusLabel = (delivery: Delivery) => {
    const status = normalizeStatus(delivery.status);
    if (status === 'Morador descendo') {
      return (
        <span className="inline-flex items-center space-x-1.5 text-xs font-extrabold text-blue-700">
          <ArrowDownCircle className="w-4 h-4 flex-shrink-0" />
          <span>Morador descendo</span>
        </span>
      );
    }
    if (status === 'Deixar na portaria') {
      return (
        <span className="inline-flex items-center space-x-1.5 text-xs font-bold text-amber-700">
          <ShieldCheck className="w-4 h-4 flex-shrink-0" />
          <span>Deixar na portaria</span>
        </span>
      );
    }
    if (status === 'Sem resposta') {
      return (
        <span className="inline-flex items-center space-x-1.5 text-xs font-bold text-red-700">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>Sem resposta (5 min)</span>
        </span>
      );
    }
    if (status === 'Morador indisponível') {
      return (
        <span className="inline-flex items-center space-x-1.5 text-xs font-bold text-red-700">
          <XCircle className="w-4 h-4 flex-shrink-0" />
          <span>Morador indisponível</span>
        </span>
      );
    }
    if (status === 'Retirada') {
      return (
        <span className="inline-flex items-center space-x-1.5 text-xs font-bold text-emerald-700">
          <CheckCircle className="w-4 h-4 flex-shrink-0" />
          <span>Retirada</span>
        </span>
      );
    }
    const isDel = isDeliveryOrder(delivery);
    const waitMs = getWaitDurationMs(delivery);
    const refMs = getWaitReferenceMs(delivery);
    const remainingSec = Math.max(0, Math.ceil((refMs + waitMs - nowMs) / 1000));
    return (
      <span className="inline-flex items-center space-x-1.5 text-xs font-semibold text-slate-600 font-mono tabular-nums">
        <Clock className={`w-4 h-4 flex-shrink-0 ${isDel ? 'text-emerald-600' : 'text-amber-500'}`} />
        <span>
          {isDel
            ? `Delivery aguardando · ${formatCountdown(remainingSec)}`
            : `WhatsApp enviado · ${remainingSec}s`}
        </span>
      </span>
    );
  };

  const tenantSlug = condominium?.slug || 'jardim-das-flores';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-12 w-full max-w-full overflow-x-hidden">
      {/* Header Banner */}
      <div className="bg-slate-900 text-white shadow">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="min-w-0 w-full lg:w-auto">
            <div className="flex items-center space-x-1.5 text-xs sm:text-sm font-semibold mb-1 text-blue-400">
              <Shield className="w-4 h-4 flex-shrink-0" />
              <span>Painel da Portaria · Ao vivo</span>
            </div>
            <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight truncate">
              {condominium?.name || 'Portaria'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full lg:w-auto">
            <button
              onClick={loadData}
              className="min-h-[40px] bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-xl font-medium text-xs sm:text-sm flex items-center space-x-1.5 transition-colors border border-slate-700"
            >
              <RefreshCw className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Atualizar</span>
            </button>

            <button
              onClick={() => setShowNewUnitModal(true)}
              className="min-h-[40px] bg-blue-600 hover:bg-blue-700 active:scale-95 text-white px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-xl font-semibold text-xs sm:text-sm flex items-center space-x-1.5 shadow transition-all whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Nova Unidade</span>
            </button>
          </div>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-6 sm:pt-8 space-y-6 sm:space-y-8 w-full">
        {condominium?.plan_status === 'suspenso' && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs sm:text-sm text-red-900">
              <strong className="font-extrabold">Plano suspenso:</strong> o plano deste condomínio está temporariamente suspenso. Entre em contato com o administrador do sistema para regularizar.
            </div>
            <a
              href="https://wa.me/5512997759924?text=Ol%C3%A1!%20Preciso%20regularizar%20o%20plano%20do%20meu%20condom%C3%ADnio%20no%20Receba%C3%AD."
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold whitespace-nowrap text-center transition-colors"
            >
              Falar no WhatsApp
            </a>
          </div>
        )}

        {/* Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-6">
          <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-blue-200 flex items-center justify-between">
            <div>
              <p className="text-xs sm:text-sm font-semibold text-blue-700">Descendo agora</p>
              <h3 className="text-3xl sm:text-4xl font-extrabold text-blue-600 mt-1 tabular-nums">
                {comingDownCount}
              </h3>
            </div>
            <div className="bg-blue-50 text-blue-600 p-3 sm:p-4 rounded-2xl flex-shrink-0">
              <ArrowDownCircle className="w-6 h-6 sm:w-8 sm:h-8" />
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-slate-200 flex items-center justify-between">
            <div>
              <p className="text-xs sm:text-sm font-semibold text-amber-700">Na Portaria / Aguardando</p>
              <h3 className="text-3xl sm:text-4xl font-extrabold text-amber-600 mt-1 tabular-nums">
                {pendingCount}
              </h3>
            </div>
            <div className="bg-amber-50 text-amber-600 p-3 sm:p-4 rounded-2xl flex-shrink-0">
              <Clock className="w-6 h-6 sm:w-8 sm:h-8" />
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-slate-200 flex items-center justify-between">
            <div>
              <p className="text-xs sm:text-sm font-semibold text-emerald-700">Retiradas</p>
              <h3 className="text-3xl sm:text-4xl font-extrabold text-emerald-600 mt-1 tabular-nums">
                {withdrawnCount}
              </h3>
            </div>
            <div className="bg-emerald-50 text-emerald-600 p-3 sm:p-4 rounded-2xl flex-shrink-0">
              <CheckCircle className="w-6 h-6 sm:w-8 sm:h-8" />
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 space-x-4 sm:space-x-8 overflow-x-auto">
          <button
            onClick={() => setActiveTab('deliveries')}
            className={`pb-3 sm:pb-4 font-bold text-sm sm:text-base transition-colors border-b-2 flex items-center space-x-2 whitespace-nowrap ${
              activeTab === 'deliveries'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Package className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" />
            <span>Entregas ({deliveries.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('units')}
            className={`pb-3 sm:pb-4 font-bold text-sm sm:text-base transition-colors border-b-2 flex items-center space-x-2 whitespace-nowrap ${
              activeTab === 'units'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Building2 className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" />
            <span>Unidades ({units.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('whatsapp')}
            className={`pb-3 sm:pb-4 font-bold text-sm sm:text-base transition-colors border-b-2 flex items-center space-x-2 whitespace-nowrap ${
              activeTab === 'whatsapp'
                ? 'border-emerald-600 text-emerald-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <QrCode className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" />
            <span>WhatsApp</span>
          </button>

          <button
            onClick={() => setActiveTab('routes')}
            className={`pb-3 sm:pb-4 font-bold text-sm sm:text-base transition-colors border-b-2 flex items-center space-x-2 whitespace-nowrap ${
              activeTab === 'routes'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Link2 className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" />
            <span>Links e PIN</span>
          </button>
        </div>

        {/* TAB 1: DELIVERIES */}
        {activeTab === 'deliveries' && (
          <div className="space-y-4 sm:space-y-6">
            {/* Filter and Search Bar */}
            <div className="bg-white p-3.5 sm:p-4 rounded-2xl shadow-sm border border-slate-200 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
              <div className="relative w-full lg:w-80">
                <Search className="absolute left-3.5 top-3 w-4 h-4 sm:w-5 sm:h-5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar unidade (ex: G-34) ou tipo..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 sm:pl-11 pr-3 sm:pr-4 py-2 sm:py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 placeholder-slate-400 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 lg:pb-0">
                {[
                  { key: 'all', label: 'Todas' },
                  { key: 'Morador descendo', label: 'Descendo' },
                  { key: 'Deixar na portaria', label: 'Portaria' },
                  { key: 'Aguardando resposta', label: 'Aguardando' },
                  { key: 'Sem resposta', label: 'Sem resposta' },
                  { key: 'Retirada', label: 'Retiradas' },
                ].map((f) => (
                  <button
                    key={f.key}
                    onClick={() => setStatusFilter(f.key)}
                    className={`px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                      statusFilter === f.key
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Mobile Card View for Deliveries */}
            <div className="block md:hidden space-y-3">
              {loading ? (
                <div className="bg-white rounded-2xl p-8 text-center text-slate-400 text-sm">
                  Carregando entregas...
                </div>
              ) : filteredDeliveries.length === 0 ? (
                <div className="bg-white rounded-2xl p-8 text-center text-slate-400 text-sm">
                  Nenhuma entrega encontrada.
                </div>
              ) : (
                filteredDeliveries.map((delivery) => {
                  const unitLabel = delivery.units
                    ? `${delivery.units.blocks?.name || '?'}-${delivery.units.number}`
                    : 'Unidade';
                  const timeFormatted = new Date(delivery.created_at).toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  const normalized = normalizeStatus(delivery.status);
                  const isLeaveAtGate = normalized === 'Deixar na portaria';
                  const isWithdrawn = normalized === 'Retirada';
                  const isDeliveryNoResp =
                    normalized === 'Sem resposta' || normalized === 'Morador indisponível';
                  const canResend =
                    isDeliveryOrder(delivery) &&
                    (normalized === 'Sem resposta' || normalized === 'Aguardando resposta');

                  return (
                    <div
                      key={delivery.id}
                      className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <span className="bg-blue-50 text-blue-700 font-extrabold font-mono tabular-nums px-3 py-1 rounded-lg text-base">
                            {unitLabel}
                          </span>
                          <span className="text-xs font-semibold text-slate-600">
                            {delivery.carrier || 'Entrega'}
                          </span>
                        </div>
                        <span className="text-xs text-slate-500 font-mono tabular-nums">
                          {timeFormatted}
                        </span>
                      </div>

                      <div>{renderStatusLabel(delivery)}</div>

                      {(isLeaveAtGate || isWithdrawn || isDeliveryNoResp || canResend) && (
                        <div className="pt-1 flex flex-wrap gap-2">
                          {canResend && (
                            <button
                              type="button"
                              disabled={resendingDeliveryId === delivery.id}
                              onClick={() => handleResendDelivery(delivery.id)}
                              className="flex-1 min-h-[42px] py-2 px-3 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white transition-all shadow-sm inline-flex items-center justify-center gap-1.5"
                            >
                              <Send className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {resendingDeliveryId === delivery.id
                                  ? 'Reenviando...'
                                  : 'Reenviar aviso'}
                              </span>
                            </button>
                          )}
                          {(isLeaveAtGate || isWithdrawn || isDeliveryNoResp) && (
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(delivery)}
                              className={`flex-1 min-h-[42px] py-2 px-3 rounded-xl text-xs font-bold transition-all shadow-sm ${
                                isLeaveAtGate
                                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                  : isDeliveryNoResp
                                  ? 'bg-slate-900 hover:bg-slate-800 text-white'
                                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                              }`}
                            >
                              {isLeaveAtGate
                                ? 'Marcar como Retirada'
                                : isDeliveryNoResp
                                ? 'Encerrar'
                                : 'Reabrir'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Deliveries Table */}
            <div className="hidden md:block bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-xs tracking-wider">
                      <th className="py-4 px-6 font-semibold">Horário</th>
                      <th className="py-4 px-6 font-semibold">Unidade</th>
                      <th className="py-4 px-6 font-semibold">Tipo</th>
                      <th className="py-4 px-6 font-semibold">Status</th>
                      <th className="py-4 px-6 font-semibold text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {loading ? (
                      <tr>
                        <td colSpan={5} className="text-center py-12 text-slate-400">
                          Carregando entregas...
                        </td>
                      </tr>
                    ) : filteredDeliveries.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-center py-12 text-slate-400">
                          Nenhuma entrega encontrada.
                        </td>
                      </tr>
                    ) : (
                      filteredDeliveries.map((delivery) => {
                        const unitLabel = delivery.units
                          ? `${delivery.units.blocks?.name || '?'}-${delivery.units.number}`
                          : 'Unidade';
                        const timeFormatted = new Date(delivery.created_at).toLocaleTimeString(
                          'pt-BR',
                          {
                            hour: '2-digit',
                            minute: '2-digit',
                          }
                        );
                        const normalized = normalizeStatus(delivery.status);
                        const isLeaveAtGate = normalized === 'Deixar na portaria';
                        const isWithdrawn = normalized === 'Retirada';
                        const isDeliveryNoResp =
                          normalized === 'Sem resposta' || normalized === 'Morador indisponível';
                        const canResend =
                          isDeliveryOrder(delivery) &&
                          (normalized === 'Sem resposta' || normalized === 'Aguardando resposta');

                        return (
                          <tr key={delivery.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-4 px-6 text-slate-500 font-mono tabular-nums text-sm">
                              {timeFormatted}
                            </td>
                            <td className="py-4 px-6">
                              <span className="inline-block bg-blue-50 text-blue-700 font-extrabold font-mono tabular-nums px-3 py-1 rounded-lg text-base">
                                {unitLabel}
                              </span>
                            </td>
                            <td className="py-4 px-6">
                              <span className="text-sm font-semibold text-slate-700">
                                {delivery.carrier || 'Entrega'}
                              </span>
                            </td>
                            <td className="py-4 px-6">{renderStatusLabel(delivery)}</td>
                            <td className="py-4 px-6 text-right">
                              <div className="inline-flex items-center justify-end gap-2">
                                {canResend && (
                                  <button
                                    type="button"
                                    disabled={resendingDeliveryId === delivery.id}
                                    onClick={() => handleResendDelivery(delivery.id)}
                                    className="px-3.5 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white transition-all shadow-sm inline-flex items-center gap-1.5 whitespace-nowrap"
                                  >
                                    <Send className="w-3.5 h-3.5 shrink-0" />
                                    <span>
                                      {resendingDeliveryId === delivery.id
                                        ? 'Reenviando...'
                                        : 'Reenviar aviso'}
                                    </span>
                                  </button>
                                )}

                                {isLeaveAtGate || isWithdrawn || isDeliveryNoResp ? (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleStatus(delivery)}
                                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-sm whitespace-nowrap ${
                                      isLeaveAtGate
                                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                        : isDeliveryNoResp
                                        ? 'bg-slate-900 hover:bg-slate-800 text-white'
                                        : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                                    }`}
                                  >
                                    {isLeaveAtGate
                                      ? 'Marcar como Retirada'
                                      : isDeliveryNoResp
                                      ? 'Encerrar'
                                      : 'Reabrir'}
                                  </button>
                                ) : !canResend ? (
                                  <span className="text-xs text-slate-400">
                                    {normalized === 'Morador descendo'
                                      ? 'Retirada direta'
                                      : 'Envio automático WhatsApp'}
                                  </span>
                                ) : null}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: UNITS */}
        {activeTab === 'units' && (
          <div className="space-y-4 sm:space-y-5">
            {/* Search & Bulk Contact Editor Toolbar */}
            <div className="bg-white p-3.5 sm:p-4 rounded-2xl shadow-sm border border-slate-200 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
              <div className="relative w-full lg:w-80">
                <Search className="absolute left-3.5 top-3 w-4 h-4 sm:w-5 sm:h-5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar AP, bloco, morador ou WhatsApp..."
                  value={unitSearchQuery}
                  onChange={(e) => setUnitSearchQuery(e.target.value)}
                  className="w-full pl-10 sm:pl-11 pr-3 sm:pr-4 py-2 sm:py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 placeholder-slate-400 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!isBulkEditing ? (
                  <button
                    type="button"
                    onClick={startBulkEdit}
                    disabled={units.length === 0}
                    className="min-h-[40px] px-3.5 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-xl font-bold text-xs sm:text-sm flex items-center space-x-1.5 transition-colors shadow-sm"
                  >
                    <Pencil className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    <span>Editar contatos em lote</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={cancelBulkEdit}
                      disabled={savingBulk}
                      className="min-h-[40px] px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs sm:text-sm transition-colors"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveBulkEdit}
                      disabled={savingBulk}
                      className="min-h-[40px] px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl font-bold text-xs sm:text-sm flex items-center space-x-1.5 transition-colors shadow-sm"
                    >
                      <Save className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      <span>{savingBulk ? 'Salvando...' : 'Salvar alterações'}</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {contactsSavedMsg && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center space-x-2">
                <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{contactsSavedMsg}</span>
              </div>
            )}

            {/* Block filter & Block Rename */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  onClick={() => {
                    setBlockFilter('all');
                    setRenamingBlockId(null);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                    blockFilter === 'all'
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Todos ({units.length})
                </button>
                {blocks.map((block) => (
                  <button
                    key={block.id}
                    onClick={() => {
                      setBlockFilter(block.id);
                      setRenamingBlockId(null);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                      blockFilter === block.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Bloco {block.name}
                  </button>
                ))}
              </div>

              {selectedBlockObj && (
                <div className="flex items-center gap-2 flex-shrink-0">
                  {renamingBlockId === selectedBlockObj.id ? (
                    <form
                      onSubmit={handleSaveRenameBlock}
                      className="flex items-center gap-1.5 bg-white border border-blue-200 rounded-xl p-1"
                    >
                      <input
                        type="text"
                        required
                        maxLength={12}
                        value={renameBlockValue}
                        onChange={(e) => setRenameBlockValue(e.target.value)}
                        placeholder="Nome do bloco"
                        aria-label="Novo nome do bloco"
                        className="w-28 px-2.5 py-1 text-xs font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <button
                        type="submit"
                        disabled={savingBlockName}
                        className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold"
                      >
                        {savingBlockName ? '...' : 'Salvar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setRenamingBlockId(null)}
                        className="p-1 text-slate-400 hover:text-slate-600"
                        title="Cancelar"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingBlockId(selectedBlockObj.id);
                        setRenameBlockValue(selectedBlockObj.name);
                      }}
                      className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5 text-blue-600" />
                      <span>Renomear Bloco {selectedBlockObj.name}</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {isBulkEditing && (
              <div className="bg-blue-50 border border-blue-200 text-blue-900 px-4 py-2.5 rounded-xl text-xs font-medium">
                Modo edição rápida ativo: edite números de AP, nomes e WhatsApp diretamente abaixo e clique em{' '}
                <strong>Salvar alterações</strong>.
              </div>
            )}

            {/* Mobile Units List */}
            <div className="block md:hidden space-y-2.5 max-h-[65vh] overflow-y-auto">
              {filteredUnits.length === 0 ? (
                <div className="bg-white rounded-2xl p-8 text-center text-slate-400 text-sm border border-slate-200">
                  Nenhuma unidade encontrada.
                </div>
              ) : (
                filteredUnits.map((unit) => {
                  const block = blocks.find((b) => b.id === unit.block_id);
                  const draft = bulkDrafts[unit.id] || {
                    number: unit.number,
                    resident_name: unit.resident_name || '',
                    whatsapp: unit.whatsapp || '',
                  };

                  if (isBulkEditing) {
                    return (
                      <div
                        key={unit.id}
                        className="bg-white p-3.5 rounded-2xl shadow-sm border border-blue-200 space-y-2.5"
                      >
                        <div className="flex items-center gap-2">
                          <span className="bg-slate-900 text-white font-extrabold font-mono px-2.5 py-1 rounded-lg text-xs flex-shrink-0">
                            Bloco {block?.name}
                          </span>
                          <input
                            type="text"
                            value={draft.number}
                            onChange={(e) => updateBulkDraft(unit.id, 'number', e.target.value)}
                            placeholder="Nº AP"
                            aria-label="Número da unidade"
                            className="w-24 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                        <input
                          type="text"
                          value={draft.resident_name}
                          onChange={(e) =>
                            updateBulkDraft(unit.id, 'resident_name', e.target.value)
                          }
                          placeholder="Nome do morador"
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <input
                          type="text"
                          value={draft.whatsapp}
                          onChange={(e) => updateBulkDraft(unit.id, 'whatsapp', e.target.value)}
                          placeholder="WhatsApp (ex: +5511999999999)"
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    );
                  }

                  return (
                    <div
                      key={unit.id}
                      className="bg-white p-3.5 rounded-2xl shadow-sm border border-slate-200 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center space-x-3 min-w-0">
                        <span className="inline-block bg-slate-900 text-white font-extrabold font-mono tabular-nums px-2.5 py-1 rounded-lg text-sm flex-shrink-0">
                          {block?.name}-{unit.number}
                        </span>
                        <div className="min-w-0 truncate">
                          <div className="text-xs font-bold text-slate-800 truncate">
                            {unit.resident_name || 'Sem nome cadastrado'}
                          </div>
                          <div className="text-[11px] text-emerald-600 truncate flex items-center space-x-1">
                            <Phone className="w-3 h-3 flex-shrink-0 inline" />
                            <span>{unit.whatsapp || 'Sem WhatsApp'}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-1 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditUnitModal(unit)}
                          title="Editar contato"
                          className="p-2 text-slate-500 hover:text-blue-600 transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveUnit(unit.id)}
                          title="Remover unidade"
                          className="p-2 text-slate-400 hover:text-red-600 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Units Table */}
            <div className="hidden md:block bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-xs tracking-wider">
                      <th className="py-4 px-6 font-semibold">Unidade</th>
                      <th className="py-4 px-6 font-semibold">Morador / Responsável</th>
                      <th className="py-4 px-6 font-semibold">WhatsApp (Notificações)</th>
                      <th className="py-4 px-6 font-semibold">Status</th>
                      <th className="py-4 px-6 font-semibold text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {filteredUnits.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-center py-12 text-slate-400 text-sm">
                          Nenhuma unidade encontrada.
                        </td>
                      </tr>
                    ) : (
                      filteredUnits.map((unit) => {
                        const block = blocks.find((b) => b.id === unit.block_id);
                        const draft = bulkDrafts[unit.id] || {
                          number: unit.number,
                          resident_name: unit.resident_name || '',
                          whatsapp: unit.whatsapp || '',
                        };
                        const isRowModified =
                          isBulkEditing &&
                          (draft.number.trim() !== unit.number ||
                            draft.resident_name.trim() !== (unit.resident_name || '') ||
                            draft.whatsapp.trim() !== (unit.whatsapp || ''));

                        return (
                          <tr
                            key={unit.id}
                            className={`transition-colors ${
                              isRowModified ? 'bg-blue-50/40' : 'hover:bg-slate-50/80'
                            }`}
                          >
                            <td className="py-3.5 px-6">
                              {isBulkEditing ? (
                                <div className="flex items-center space-x-1.5">
                                  <span className="inline-block bg-slate-900 text-white font-extrabold font-mono px-2.5 py-1 rounded-lg text-xs">
                                    {block?.name}
                                  </span>
                                  <input
                                    type="text"
                                    value={draft.number}
                                    onChange={(e) =>
                                      updateBulkDraft(unit.id, 'number', e.target.value)
                                    }
                                    aria-label={`Número da unidade ${block?.name}-${unit.number}`}
                                    className="w-20 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                  />
                                </div>
                              ) : (
                                <span className="inline-block bg-slate-900 text-white font-extrabold font-mono tabular-nums px-3 py-1 rounded-lg text-sm">
                                  {block?.name}-{unit.number}
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-6">
                              {isBulkEditing ? (
                                <input
                                  type="text"
                                  value={draft.resident_name}
                                  onChange={(e) =>
                                    updateBulkDraft(unit.id, 'resident_name', e.target.value)
                                  }
                                  placeholder="Nome do morador"
                                  className="w-full min-w-[180px] px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                              ) : (
                                <div className="flex items-center space-x-2">
                                  <User className="w-4 h-4 text-slate-400" />
                                  <span>{unit.resident_name || 'Não informado'}</span>
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 px-6">
                              {isBulkEditing ? (
                                <input
                                  type="text"
                                  value={draft.whatsapp}
                                  onChange={(e) =>
                                    updateBulkDraft(unit.id, 'whatsapp', e.target.value)
                                  }
                                  placeholder="+5511999999999"
                                  className="w-full min-w-[160px] px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                              ) : (
                                <div className="inline-flex items-center space-x-1.5 text-emerald-700 text-sm font-mono tabular-nums">
                                  <Phone className="w-3.5 h-3.5" />
                                  <span>{unit.whatsapp || 'Não cadastrado'}</span>
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 px-6">
                              {isRowModified ? (
                                <span className="text-blue-700 text-xs font-bold">Alterado</span>
                              ) : (
                                <span className="text-emerald-700 text-xs font-bold">Ativo</span>
                              )}
                            </td>
                            <td className="py-3.5 px-6 text-right">
                              {isBulkEditing ? (
                                <span className="text-xs text-slate-400">Edição rápida</span>
                              ) : (
                                <div className="inline-flex items-center space-x-1">
                                  <button
                                    type="button"
                                    onClick={() => openEditUnitModal(unit)}
                                    title="Editar contato"
                                    className="px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg inline-flex items-center space-x-1 transition-colors"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    <span>Editar</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveUnit(unit.id)}
                                    title="Desativar unidade"
                                    className="p-2 text-slate-400 hover:text-red-600 transition-colors"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: WHATSAPP CONNECTION PER CONDOMINIUM */}
        {activeTab === 'whatsapp' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Connection & Auto-Instance QR Code Card */}
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center space-x-2 text-slate-900">
                    <QrCode className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                    <h3 className="text-base sm:text-lg font-extrabold">
                      WhatsApp da Portaria
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600">
                    Conecte o WhatsApp que vai enviar os avisos de entrega para os moradores de{' '}
                    <strong>{condominium?.name || 'seu condomínio'}</strong>. A instância é criada automaticamente.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => checkWhatsAppStatus(tenantSlug)}
                  disabled={waActionLoading || waState === 'loading'}
                  title="Verificar status"
                  className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors flex-shrink-0"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${waState === 'loading' ? 'animate-spin' : ''}`}
                  />
                </button>
              </div>

              {/* Status Banner */}
              <div
                className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                  waState === 'open'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : waState === 'connecting'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-slate-50 border-slate-200 text-slate-800'
                }`}
              >
                <div className="flex items-center space-x-2.5 min-w-0">
                  {waState === 'open' ? (
                    <Wifi className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                  ) : (
                    <WifiOff className="w-5 h-5 text-slate-500 flex-shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-extrabold">
                      {waState === 'loading'
                        ? 'Verificando conexão...'
                        : waState === 'open'
                        ? 'WhatsApp Conectado'
                        : waState === 'connecting'
                        ? 'Aguardando leitura do QR Code'
                        : 'WhatsApp Desconectado'}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 truncate">
                      Instância: {waInstanceName || `portafacil-${tenantSlug}`}
                    </div>
                  </div>
                </div>

                {waState === 'open' && (
                  <button
                    type="button"
                    onClick={handleDisconnectWhatsApp}
                    disabled={waActionLoading}
                    className="px-3 py-1.5 bg-white hover:bg-red-50 border border-slate-200 hover:border-red-200 text-red-600 rounded-lg text-xs font-bold flex items-center space-x-1.5 transition-colors flex-shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Desconectar</span>
                  </button>
                )}
              </div>

              {waError && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold leading-relaxed">
                  {waError}
                </div>
              )}

              {/* QR Code Display */}
              {waState !== 'open' && waQrCode && (
                <div className="flex flex-col items-center space-y-3 py-2">
                  <div className="p-3 bg-white border-2 border-emerald-200 rounded-2xl shadow-sm">
                    <img
                      src={waQrCode}
                      alt="QR Code para conectar o WhatsApp da portaria"
                      className="w-56 h-56 sm:w-64 sm:h-64 object-contain"
                    />
                  </div>
                  {waPairingCode && (
                    <div className="text-xs text-slate-700 font-semibold">
                      Código de pareamento:{' '}
                      <span className="font-mono font-extrabold text-slate-900">
                        {waPairingCode}
                      </span>
                    </div>
                  )}
                  <ol className="text-xs text-slate-600 space-y-1 text-left max-w-sm list-decimal list-inside">
                    <li>Abra o WhatsApp no celular da portaria.</li>
                    <li>
                      Toque em <strong>Dispositivos conectados</strong> →{' '}
                      <strong>Conectar dispositivo</strong>.
                    </li>
                    <li>Aponte a câmera para este QR Code. A tela atualiza sozinha ao conectar.</li>
                  </ol>
                </div>
              )}

              {/* Primary Action Button */}
              {waState !== 'open' && (
                <button
                  type="button"
                  onClick={handleConnectWhatsApp}
                  disabled={waActionLoading}
                  className="w-full min-h-[46px] px-4 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-extrabold text-sm rounded-xl shadow-sm flex items-center justify-center space-x-2 transition-colors"
                >
                  <QrCode className="w-4 h-4" />
                  <span>
                    {waActionLoading
                      ? 'Preparando instância e QR Code...'
                      : waQrCode
                      ? 'Atualizar QR Code'
                      : 'Conectar WhatsApp da Portaria'}
                  </span>
                </button>
              )}

              {waState === 'open' && (
                <p className="text-xs text-emerald-700 font-medium leading-relaxed">
                  Tudo pronto! Sempre que um entregador registrar uma encomenda no Totem deste condomínio, o link de confirmação será enviado automaticamente pelo WhatsApp conectado acima.
                </p>
              )}
            </div>

            {/* Test Message Card */}
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center space-x-2 text-slate-900">
                <Send className="w-5 h-5 text-blue-600" />
                <h3 className="text-base sm:text-lg font-extrabold">Testar Envio de Mensagem</h3>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Após escanear o QR Code ao lado, informe seu número com DDD para enviar uma mensagem de teste usando a instância deste condomínio.
              </p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!testPhone.trim()) return;
                  setTestingWhatsApp(true);
                  setTestWhatsAppResult(null);
                  const result = await notificationService.sendTestMessage(
                    testPhone.trim(),
                    tenantSlug,
                    condominium?.name
                  );
                  setTestingWhatsApp(false);
                  setTestWhatsAppResult({
                    ok: result.ok,
                    message: result.ok
                      ? 'Mensagem de teste enviada com sucesso pelo WhatsApp!'
                      : result.error || 'Não foi possível enviar a mensagem.',
                  });
                }}
                className="space-y-3"
              >
                <input
                  type="text"
                  inputMode="tel"
                  placeholder="Ex: 5512997759924"
                  value={testPhone}
                  onChange={(e) => setTestPhone(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="submit"
                  disabled={testingWhatsApp || !testPhone.trim()}
                  className="w-full min-h-[44px] px-4 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-extrabold text-sm rounded-xl transition-colors flex items-center justify-center space-x-2"
                >
                  <Send className="w-4 h-4" />
                  <span>{testingWhatsApp ? 'Enviando...' : 'Enviar mensagem de teste'}</span>
                </button>
              </form>
              {testWhatsAppResult && (
                <div
                  className={`p-3 rounded-xl text-xs font-semibold border ${
                    testWhatsAppResult.ok
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-red-50 border-red-200 text-red-700'
                  }`}
                >
                  {testWhatsAppResult.message}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: TENANT ROUTES & TABLET LOCK PIN */}
        {activeTab === 'routes' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                {
                  path: `/${tenantSlug}/totem`,
                  title: 'Link exclusivo do Totem (Tablet)',
                  desc: `Abre diretamente nos blocos de ${condominium?.name || 'seu condomínio'}, sem barra de menu.`,
                  action: 'Abrir Totem',
                },
                {
                  path: `/${tenantSlug}/portaria`,
                  title: 'Link exclusivo da Portaria',
                  desc: 'Painel ao vivo da guarita com controle das entregas deixadas na portaria e gestão de unidades.',
                  action: 'Tela Atual',
                },
              ].map((route) => {
                const fullUrl = `${window.location.origin}${route.path}`;
                return (
                  <div
                    key={route.path}
                    className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-2">
                      <h3 className="text-base font-extrabold text-slate-900">{route.title}</h3>
                      <p className="text-xs font-mono text-blue-600 break-all">{fullUrl}</p>
                      <p className="text-xs text-slate-600 leading-relaxed">{route.desc}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(fullUrl).catch(() => {});
                          setCopiedRoute(route.path);
                          window.setTimeout(() => setCopiedRoute(null), 2000);
                        }}
                        className="flex-1 min-h-[40px] px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl flex items-center justify-center space-x-1.5"
                      >
                        {copiedRoute === route.path ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(route.path)}
                        className="flex-1 min-h-[40px] px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl flex items-center justify-center space-x-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{route.action}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* PIN Configuration for Tablet Unlock */}
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm max-w-md space-y-3">
              <div className="flex items-center space-x-2 text-slate-900">
                <KeyRound className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-extrabold">PIN de Desbloqueio do Tablet</h3>
              </div>
              <p className="text-xs text-slate-600">
                Para sair da tela travada do tablet deste condomínio, toque no cadeado discreto no rodapé e informe este PIN.
              </p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (tenantPin.trim().length >= 4) {
                    await dataService.setTenantPin(condominiumId, tenantPin.trim());
                    setPinSavedMsg(true);
                    window.setTimeout(() => setPinSavedMsg(false), 2500);
                  }
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  inputMode="numeric"
                  minLength={4}
                  value={tenantPin}
                  onChange={(e) => setTenantPin(e.target.value)}
                  className="flex-1 min-h-[42px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="submit"
                  className="min-h-[42px] px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl transition-colors"
                >
                  Salvar PIN
                </button>
              </form>
              {pinSavedMsg && (
                <p className="text-xs font-semibold text-emerald-600">PIN atualizado com sucesso.</p>
              )}
            </div>
          </div>
        )}

        {/* NEW UNIT MODAL */}
        {showNewUnitModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3.5">
            <div className="bg-white rounded-2xl sm:rounded-3xl max-w-md w-full p-5 sm:p-8 shadow-2xl space-y-4 sm:space-y-6 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">
                  Cadastrar Nova Unidade
                </h3>
                <button
                  onClick={() => setShowNewUnitModal(false)}
                  className="text-slate-400 hover:text-slate-600 p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateUnit} className="space-y-3.5 sm:space-y-4">
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1">
                    Bloco / Letra
                  </label>
                  <select
                    value={newBlockId}
                    onChange={(e) => setNewBlockId(e.target.value)}
                    className="w-full px-3.5 py-2.5 sm:py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {blocks.map((block) => (
                      <option key={block.id} value={block.id}>
                        Bloco {block.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1">
                    Número da Unidade
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: 01, 12, 24, 31"
                    value={newNumber}
                    onChange={(e) => setNewNumber(e.target.value)}
                    className="w-full px-3.5 py-2.5 sm:py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1">
                    Nome do Morador
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: João da Silva"
                    value={newResident}
                    onChange={(e) => setNewResident(e.target.value)}
                    className="w-full px-3.5 py-2.5 sm:py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1">
                    WhatsApp (para notificação)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: +5511999999999"
                    value={newWhatsapp}
                    onChange={(e) => setNewWhatsapp(e.target.value)}
                    className="w-full px-3.5 py-2.5 sm:py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="flex space-x-3 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowNewUnitModal(false)}
                    className="flex-1 py-2.5 sm:py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm rounded-xl transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 sm:py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm rounded-xl shadow transition-all"
                  >
                    Salvar Unidade
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* EDIT UNIT / CONTACT MODAL */}
        {editingUnit && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3.5">
            <div className="bg-white rounded-2xl sm:rounded-3xl max-w-md w-full p-5 sm:p-8 shadow-2xl space-y-4 sm:space-y-6 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">
                  Editar Contato / Unidade
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingUnit(null)}
                  className="text-slate-400 hover:text-slate-600 p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveUnitEdit} className="space-y-3.5 sm:space-y-4">
                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1">
                    Bloco
                  </label>
                  <select
                    value={editBlockId}
                    onChange={(e) => setEditBlockId(e.target.value)}
                    className="w-full px-3.5 py-2.5 sm:py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {blocks.map((block) => (
                      <option key={block.id} value={block.id}>
                        Bloco {block.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1">
                    Número da Unidade
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: 101, 12, 34"
                    value={editNumber}
                    onChange={(e) => setEditNumber(e.target.value)}
                    className="w-full px-3.5 py-2.5 sm:py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1">
                    Nome do Morador
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Maria Oliveira"
                    value={editResident}
                    onChange={(e) => setEditResident(e.target.value)}
                    className="w-full px-3.5 py-2.5 sm:py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1">
                    WhatsApp (para notificação)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: +5511999999999"
                    value={editWhatsapp}
                    onChange={(e) => setEditWhatsapp(e.target.value)}
                    className="w-full px-3.5 py-2.5 sm:py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-mono font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="flex space-x-3 pt-3">
                  <button
                    type="button"
                    onClick={() => setEditingUnit(null)}
                    disabled={savingUnit}
                    className="flex-1 py-2.5 sm:py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm rounded-xl transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingUnit}
                    className="flex-1 py-2.5 sm:py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-xs sm:text-sm rounded-xl shadow transition-all"
                  >
                    {savingUnit ? 'Salvando...' : 'Salvar Contato'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
