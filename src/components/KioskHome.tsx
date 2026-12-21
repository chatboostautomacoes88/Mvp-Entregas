import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { dataService, AUTO_LEAVE_AT_GATE_MS } from '../services/dataService';
import { Block, Unit, DeliveryType, Delivery, DeliveryStatus, Condominium } from '../types';
import {
  Package,
  ArrowLeft,
  CheckCircle2,
  Building2,
  Hash,
  RefreshCw,
  X,
  ShoppingBag,
  Lock,
  Clock,
  ArrowDownCircle,
  ShieldCheck,
  Radio,
  ChevronRight,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';

type KioskStep = 'block' | 'unit' | 'type' | 'confirm' | 'success';
type LiveStatusFilter = 'todas' | 'Morador descendo' | 'Deixar na portaria';

const TWO_HOURS_MS = 1000 * 60 * 60 * 2;

function getStatusMeta(status: DeliveryStatus) {
  if (status === 'Morador descendo') {
    return {
      priority: 0,
      label: 'Morador descendo',
      badgeClass: 'bg-blue-500/20 text-blue-200 border-blue-400/50',
      rowClass: 'bg-blue-950/45 border-blue-500/50',
      Icon: ArrowDownCircle,
    };
  }
  return {
    priority: 1,
    label: 'Deixar na portaria',
    badgeClass: 'bg-amber-500/15 text-amber-200 border-amber-400/45',
    rowClass: 'bg-amber-950/25 border-amber-500/40',
    Icon: ShieldCheck,
  };
}

function formatHour(iso?: string) {
  if (!iso) return '--:--';
  return new Date(iso).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const KioskHome: React.FC = () => {
  const navigate = useNavigate();
  const { slug } = useParams<{ slug?: string }>();
  const [step, setStep] = useState<KioskStep>('block');

  const [condominium, setCondominium] = useState<Condominium | null>(null);
  const [condominiumId, setCondominiumId] = useState<string>('d3b07384-d113-4ec2-a799-967a99f18730');
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [selectedBlock, setSelectedBlock] = useState<Block | null>(null);
  const [units, setUnits] = useState<Unit[]>([]);
  const [selectedUnit, setSelectedUnit] = useState<Unit | null>(null);
  const [selectedType, setSelectedType] = useState<DeliveryType>('Entrega');
  const [lastDelivery, setLastDelivery] = useState<Delivery | null>(null);

  const [liveDeliveries, setLiveDeliveries] = useState<Delivery[]>([]);
  const [showLiveDrawer, setShowLiveDrawer] = useState<boolean>(false);
  const [liveFilter, setLiveFilter] = useState<LiveStatusFilter>('todas');

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Tablet lock / Portaria PIN unlock modal
  const [showUnlockModal, setShowUnlockModal] = useState<boolean>(false);
  const [pinInput, setPinInput] = useState<string>('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const inactivityTimerRef = useRef<number | null>(null);

  const loadLiveDeliveries = useCallback(async (condId: string) => {
    try {
      const list = await dataService.getDeliveries(condId);
      setLiveDeliveries(list);
      setLastDelivery((prev) => {
        if (!prev) return prev;
        const fresh = list.find((d) => d.id === prev.id);
        return fresh || prev;
      });
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadCondominiumData = useCallback(async () => {
    try {
      const cond = await dataService.getCondominium(slug);
      setCondominium(cond);
      setCondominiumId(cond.id);
      dataService.setActiveCondominiumId(cond.id);
      const [fetchedBlocks] = await Promise.all([
        dataService.getBlocks(cond.id),
        loadLiveDeliveries(cond.id),
      ]);
      setBlocks(fetchedBlocks);
    } catch (err) {
      console.error(err);
      setError('Erro ao carregar dados do condomínio.');
    }
  }, [slug, loadLiveDeliveries]);

  useEffect(() => {
    loadCondominiumData();
    return () => {
      if (inactivityTimerRef.current) {
        window.clearTimeout(inactivityTimerRef.current);
      }
    };
  }, [loadCondominiumData]);

  // Continuous live subscription + 1s timer check for 30s auto-gate fallback
  useEffect(() => {
    if (!condominiumId) return;

    const sync = () => {
      setNowMs(Date.now());
      loadLiveDeliveries(condominiumId);
    };

    const unsubscribe = dataService.subscribeToDeliveries(sync);
    const poll = window.setInterval(sync, 1000);

    return () => {
      unsubscribe();
      window.clearInterval(poll);
    };
  }, [condominiumId, loadLiveDeliveries]);

  const resetKiosk = useCallback(() => {
    if (inactivityTimerRef.current) {
      window.clearTimeout(inactivityTimerRef.current);
      inactivityTimerRef.current = null;
    }
    setStep('block');
    setSelectedBlock(null);
    setSelectedUnit(null);
    setSelectedType('Entrega');
    setLastDelivery(null);
    setError(null);
  }, []);

  // Auto-return to blocks screen after 45s without interaction
  useEffect(() => {
    if (step === 'block' || showLiveDrawer) return;

    const scheduleReset = () => {
      if (inactivityTimerRef.current) {
        window.clearTimeout(inactivityTimerRef.current);
      }
      inactivityTimerRef.current = window.setTimeout(() => {
        resetKiosk();
      }, 45000);
    };

    scheduleReset();
    window.addEventListener('pointerdown', scheduleReset);
    window.addEventListener('keydown', scheduleReset);

    return () => {
      window.removeEventListener('pointerdown', scheduleReset);
      window.removeEventListener('keydown', scheduleReset);
      if (inactivityTimerRef.current) {
        window.clearTimeout(inactivityTimerRef.current);
      }
    };
  }, [step, showLiveDrawer, resetKiosk]);

  // Only show the two statuses: 'Morador descendo' and 'Deixar na portaria'
  const confirmedLiveDeliveries = useMemo(() => {
    const cutoff = Date.now() - TWO_HOURS_MS;
    return liveDeliveries
      .filter((d) => {
        const isTwoStatuses =
          d.status === 'Morador descendo' || d.status === 'Deixar na portaria';
        const isRecent = new Date(d.created_at).getTime() >= cutoff;
        return isTwoStatuses && isRecent;
      })
      .sort((a, b) => {
        const pDiff = getStatusMeta(a.status).priority - getStatusMeta(b.status).priority;
        if (pDiff !== 0) return pDiff;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
  }, [liveDeliveries]);

  const descendingCount = useMemo(
    () => confirmedLiveDeliveries.filter((d) => d.status === 'Morador descendo').length,
    [confirmedLiveDeliveries]
  );

  const leaveAtGateCount = useMemo(
    () => confirmedLiveDeliveries.filter((d) => d.status === 'Deixar na portaria').length,
    [confirmedLiveDeliveries]
  );

  const displayedDrawerDeliveries = useMemo(() => {
    if (liveFilter === 'todas') return confirmedLiveDeliveries;
    return confirmedLiveDeliveries.filter((d) => d.status === liveFilter);
  }, [confirmedLiveDeliveries, liveFilter]);

  const handleSelectBlock = async (block: Block) => {
    setSelectedBlock(block);
    setLoading(true);
    setError(null);
    try {
      const fetchedUnits = await dataService.getUnits(condominiumId, block.id);
      setUnits(fetchedUnits);
      setStep('unit');
    } catch (err) {
      console.error(err);
      setError('Erro ao carregar unidades.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectUnit = (unit: Unit) => {
    setSelectedUnit(unit);
    setStep('type');
  };

  const handleSelectType = (type: DeliveryType) => {
    setSelectedType(type);
    setStep('confirm');
  };

  const handleConfirmDelivery = async () => {
    if (!selectedUnit) return;
    setLoading(true);
    setError(null);
    try {
      const created = await dataService.createDelivery({
        condominiumId,
        unitId: selectedUnit.id,
        carrier: selectedType,
      });
      setLastDelivery(created);
      await loadLiveDeliveries(condominiumId);
      setStep('success');
    } catch (err) {
      console.error(err);
      setError('Erro ao registrar entrega. Tente novamente.');
      setStep('confirm');
    } finally {
      setLoading(false);
    }
  };

  const liveStatus = lastDelivery?.status || 'Aguardando resposta';

  const renderUnitCode = (delivery: Delivery) => {
    const blockName = delivery.units?.blocks?.name || '?';
    const unitNum = delivery.units?.number || '--';
    return `${blockName}-${unitNum}`;
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col select-none w-full max-w-full overflow-x-hidden">
      {/* Kiosk Top Bar */}
      <header className="bg-slate-900/95 backdrop-blur border-b border-slate-800 px-3.5 sm:px-6 py-2.5 sm:py-4 flex items-center justify-between gap-2 sticky top-0 z-30">
        <div className="flex items-center space-x-2.5 sm:space-x-3 min-w-0">
          <div className="bg-blue-600 p-1.5 sm:p-2.5 rounded-xl sm:rounded-2xl shadow flex-shrink-0">
            <Package className="w-5 h-5 sm:w-7 sm:h-7 text-white" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base sm:text-xl font-extrabold tracking-tight text-white truncate">
              PORTAFÁCIL
            </h1>
            <p className="text-[11px] sm:text-xs text-slate-400 truncate hidden xs:block">
              {condominium?.name || 'Portaria'} · Totem
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 sm:space-x-3 flex-shrink-0">
          <button
            type="button"
            onClick={() => setShowLiveDrawer(true)}
            className={`min-h-[40px] px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl font-bold flex items-center space-x-2 text-xs sm:text-sm transition-all border active:scale-95 ${
              descendingCount > 0
                ? 'bg-blue-600 hover:bg-blue-500 border-blue-400 text-white shadow-lg shadow-blue-600/25'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-100'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                confirmedLiveDeliveries.length > 0 ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
              }`}
            />
            <span>Ao vivo</span>
            <span className="px-1.5 py-0.5 rounded-md bg-slate-950/60 font-mono text-[11px] tabular-nums">
              {confirmedLiveDeliveries.length}
            </span>
          </button>

          {step !== 'block' && step !== 'success' && (
            <button
              onClick={() => {
                setError(null);
                if (step === 'unit') setStep('block');
                else if (step === 'type') setStep('unit');
                else if (step === 'confirm') setStep('type');
              }}
              className="min-h-[40px] bg-slate-800 hover:bg-slate-700 active:scale-95 text-white px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl font-bold flex items-center space-x-1.5 text-xs sm:text-sm transition-all border border-slate-700"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Voltar</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Kiosk Content Area */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-3.5 sm:p-8 flex flex-col justify-center">
        {error && (
          <div className="bg-red-950/80 border border-red-500/70 text-red-200 px-4 py-3 rounded-2xl mb-4 text-center text-sm sm:text-base font-medium">
            {error}
          </div>
        )}

        {/* STEP 1: SELECT BLOCK (A TO H) + LIVE CALLS SUMMARY */}
        {step === 'block' && (
          <div className="space-y-6 sm:space-y-8 animate-fadeIn">
            <div className="text-center space-y-1.5 sm:space-y-2">
              <p className="text-xs sm:text-sm font-semibold text-blue-400">
                Etapa 1 de 4 · Registrar Chegada
              </p>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
                Selecione o Bloco
              </h2>
              <p className="text-sm sm:text-lg text-slate-400">
                Toque no bloco da entrega
              </p>
            </div>

            {loading ? (
              <div className="flex justify-center items-center py-16">
                <RefreshCw className="w-10 h-10 text-blue-500 animate-spin" />
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-5">
                {blocks.map((block) => (
                  <button
                    key={block.id}
                    onClick={() => handleSelectBlock(block)}
                    className="h-24 sm:h-32 bg-slate-900 hover:bg-blue-600 border-2 border-slate-800 hover:border-blue-400 rounded-2xl sm:rounded-3xl text-4xl sm:text-5xl font-extrabold flex items-center justify-center transition-all shadow-lg active:scale-95 group"
                  >
                    <span className="group-hover:scale-105 transition-transform flex items-center space-x-2">
                      <Building2 className="w-6 h-6 sm:w-7 sm:h-7 text-slate-500 group-hover:text-blue-200 hidden sm:inline" />
                      <span>{block.name}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* Compact Live Status Panel for Couriers (2 statuses only) */}
            <section className="bg-slate-900/90 border border-slate-800 rounded-3xl p-4 sm:p-5 space-y-3 shadow-xl">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center space-x-2 min-w-0">
                  <Radio className="w-4 h-4 text-emerald-400 animate-pulse flex-shrink-0" />
                  <h3 className="text-sm sm:text-base font-extrabold text-white truncate">
                    Chamadas em tempo real
                  </h3>
                  <span className="text-xs font-mono px-2 py-0.5 rounded-lg bg-slate-800 text-slate-300 tabular-nums flex-shrink-0">
                    {confirmedLiveDeliveries.length}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setShowLiveDrawer(true)}
                  className="text-xs sm:text-sm font-bold text-blue-400 hover:text-blue-300 flex items-center space-x-1 flex-shrink-0"
                >
                  <span>Ver todas</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {confirmedLiveDeliveries.length === 0 ? (
                <div className="py-4 text-center text-xs sm:text-sm text-slate-400">
                  Nenhuma confirmação de morador no momento.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {confirmedLiveDeliveries.slice(0, 4).map((delivery) => {
                    const meta = getStatusMeta(delivery.status);
                    const StatusIcon = meta.Icon;
                    return (
                      <div
                        key={delivery.id}
                        className={`flex flex-col gap-2.5 p-3.5 rounded-2xl border ${meta.rowClass}`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-base sm:text-lg font-extrabold text-white tabular-nums flex-shrink-0">
                            {renderUnitCode(delivery)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-extrabold text-white">
                              Bloco {delivery.units?.blocks?.name || '?'} · AP{' '}
                              {delivery.units?.number || '--'}
                            </div>
                            <div className="text-xs text-slate-400 font-mono tabular-nums">
                              {delivery.carrier || 'Entrega'} · {formatHour(delivery.created_at)}
                            </div>
                          </div>
                        </div>

                        <div
                          className={`w-full inline-flex items-center justify-center space-x-1.5 px-3 py-1.5 rounded-xl border text-xs font-extrabold ${meta.badgeClass}`}
                        >
                          <StatusIcon className="w-4 h-4 flex-shrink-0" />
                          <span>{meta.label}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* STEP 2: SELECT UNIT NUMBER (16 APARTMENTS PER BLOCK) */}
        {step === 'unit' && (
          <div className="space-y-4 sm:space-y-6 animate-fadeIn">
            <div className="text-center space-y-1.5 sm:space-y-2">
              <p className="text-xs sm:text-sm font-semibold text-blue-400 flex items-center justify-center space-x-1.5">
                <Hash className="w-3.5 h-3.5" />
                <span>Etapa 2 de 4 · Bloco {selectedBlock?.name}</span>
              </p>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
                Número do Apartamento
              </h2>
              <p className="text-xs sm:text-base text-slate-400">
                Toque no apartamento de destino
              </p>
            </div>

            {loading ? (
              <div className="flex justify-center items-center py-16">
                <RefreshCw className="w-10 h-10 text-blue-500 animate-spin" />
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-2.5 sm:gap-4 max-w-2xl mx-auto w-full pt-1">
                {units.length === 0 ? (
                  <div className="col-span-full text-center py-12 text-slate-400 text-base">
                    Nenhuma unidade cadastrada para este bloco.
                  </div>
                ) : (
                  units.map((unit) => (
                    <button
                      key={unit.id}
                      onClick={() => handleSelectUnit(unit)}
                      className="h-16 sm:h-20 bg-slate-900 hover:bg-blue-600 border-2 border-slate-800 hover:border-blue-400 rounded-2xl text-xl sm:text-3xl font-extrabold font-mono tabular-nums flex items-center justify-center transition-all shadow-md active:scale-95"
                    >
                      {unit.number}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        {/* STEP 3: SIMPLIFIED DELIVERY TYPE (ENTREGA OR DELIVERY) */}
        {step === 'type' && (
          <div className="space-y-5 sm:space-y-7 animate-fadeIn max-w-2xl mx-auto w-full">
            <div className="text-center space-y-1.5 sm:space-y-2">
              <p className="text-xs sm:text-sm font-semibold text-blue-400">
                Etapa 3 de 4 · Unidade {selectedBlock?.name}-{selectedUnit?.number}
              </p>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
                Tipo de Chegada
              </h2>
              <p className="text-xs sm:text-base text-slate-400">
                Escolha uma das duas opções abaixo
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
              <button
                onClick={() => handleSelectType('Entrega')}
                className="min-h-[140px] sm:min-h-[190px] p-6 bg-slate-900 hover:bg-blue-600 border-2 border-slate-800 hover:border-blue-400 rounded-3xl flex flex-col items-center justify-center text-center space-y-3 transition-all shadow-xl active:scale-95 group"
              >
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-blue-600/20 group-hover:bg-white/20 text-blue-400 group-hover:text-white flex items-center justify-center transition-colors">
                  <Package className="w-8 h-8 sm:w-9 sm:h-9" />
                </div>
                <div>
                  <div className="text-2xl sm:text-3xl font-extrabold">Entrega</div>
                  <div className="text-xs sm:text-sm text-slate-400 group-hover:text-blue-100 mt-1">
                    Encomendas, pacotes e caixas
                  </div>
                </div>
              </button>

              <button
                onClick={() => handleSelectType('Delivery')}
                className="min-h-[140px] sm:min-h-[190px] p-6 bg-slate-900 hover:bg-emerald-600 border-2 border-slate-800 hover:border-emerald-400 rounded-3xl flex flex-col items-center justify-center text-center space-y-3 transition-all shadow-xl active:scale-95 group"
              >
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-emerald-600/20 group-hover:bg-white/20 text-emerald-400 group-hover:text-white flex items-center justify-center transition-colors">
                  <ShoppingBag className="w-8 h-8 sm:w-9 sm:h-9" />
                </div>
                <div>
                  <div className="text-2xl sm:text-3xl font-extrabold">Delivery</div>
                  <div className="text-xs sm:text-sm text-slate-400 group-hover:text-emerald-100 mt-1">
                    Comida, mercado e entrega rápida
                  </div>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: CONFIRM UNIT */}
        {step === 'confirm' && (
          <div className="space-y-6 sm:space-y-8 text-center animate-fadeIn max-w-xl mx-auto w-full">
            <div className="space-y-2">
              <p className="text-xs sm:text-sm font-semibold text-blue-400">
                Etapa 4 de 4 · Confirmação
              </p>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
                Confirme o Registro
              </h2>
            </div>

            <div className="bg-slate-900 border-2 border-blue-500 rounded-3xl p-6 sm:p-9 shadow-2xl space-y-3">
              <div className="text-xs font-semibold text-blue-400 uppercase tracking-widest">
                Unidade Destino
              </div>
              <div className="text-5xl sm:text-7xl font-extrabold tracking-wider text-white font-mono tabular-nums">
                {selectedBlock?.name}-{selectedUnit?.number}
              </div>
              <p className="text-sm sm:text-base text-slate-300">
                Tipo: <span className="font-bold text-white">{selectedType}</span>
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <button
                onClick={() => setStep('type')}
                className="w-full min-h-[52px] py-3.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold rounded-2xl text-base sm:text-lg transition-all active:scale-95"
              >
                Corrigir
              </button>
              <button
                onClick={handleConfirmDelivery}
                disabled={loading}
                className="w-full min-h-[52px] py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-2xl text-base sm:text-lg transition-all shadow-xl shadow-emerald-600/25 active:scale-95 flex items-center justify-center space-x-2"
              >
                {loading ? (
                  <RefreshCw className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <CheckCircle2 className="w-6 h-6" />
                    <span>Confirmar {selectedType}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* STEP 5: SUCCESS SCREEN WITH LIVE RESIDENT CONFIRMATION */}
        {step === 'success' && (
          <div className="space-y-5 sm:space-y-6 text-center animate-fadeIn max-w-md mx-auto w-full py-3">
            <div className="space-y-1.5">
              <div className="w-16 h-16 bg-emerald-500/20 border-4 border-emerald-500 text-emerald-400 rounded-full flex items-center justify-center mx-auto shadow-xl">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-emerald-400 tracking-tight pt-1">
                {selectedType} Registrada
              </h2>
              <div className="text-4xl sm:text-5xl font-extrabold text-white font-mono tabular-nums">
                {selectedBlock?.name}-{selectedUnit?.number}
              </div>
            </div>

            {/* Live Resident Confirmation Card */}
            <div
              className={`rounded-3xl p-5 border-2 text-left space-y-2 transition-all ${
                liveStatus === 'Morador descendo'
                  ? 'bg-blue-950/70 border-blue-400'
                  : liveStatus === 'Deixar na portaria'
                  ? 'bg-amber-950/60 border-amber-400'
                  : 'bg-slate-900 border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="flex items-center space-x-1.5 text-slate-300">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Resposta do morador ao vivo</span>
                </span>
                <span className="text-slate-400 font-mono">Ao vivo</span>
              </div>

              {liveStatus === 'Morador descendo' ? (
                <div className="flex items-center space-x-3 pt-1 text-blue-200">
                  <ArrowDownCircle className="w-7 h-7 text-blue-400 flex-shrink-0" />
                  <div>
                    <div className="text-base sm:text-lg font-extrabold text-white">
                      Morador está descendo!
                    </div>
                    <div className="text-xs text-blue-200">
                      Aguarde na portaria para entregar ao morador.
                    </div>
                  </div>
                </div>
              ) : liveStatus === 'Deixar na portaria' ? (
                <div className="flex items-center space-x-3 pt-1 text-amber-200">
                  <ShieldCheck className="w-7 h-7 text-amber-400 flex-shrink-0" />
                  <div>
                    <div className="text-base sm:text-lg font-extrabold text-white">
                      Pode deixar na portaria
                    </div>
                    <div className="text-xs text-amber-200">
                      {lastDelivery?.resident_responded_at
                        ? 'O morador autorizou deixar com a portaria.'
                        : 'Sem resposta em 30s — definido automaticamente para deixar na portaria.'}
                    </div>
                  </div>
                </div>
              ) : (
                (() => {
                  const createdAtMs = lastDelivery
                    ? new Date(lastDelivery.created_at).getTime()
                    : nowMs;
                  const remainingSec = Math.max(
                    0,
                    Math.ceil((createdAtMs + AUTO_LEAVE_AT_GATE_MS - nowMs) / 1000)
                  );
                  const progressPct = Math.min(100, Math.max(0, (remainingSec / 30) * 100));

                  return (
                    <div className="space-y-3 pt-1">
                      <div className="flex items-center justify-between gap-3 text-slate-300">
                        <div className="flex items-center space-x-3 min-w-0">
                          <Clock className="w-6 h-6 text-amber-400 flex-shrink-0" />
                          <div className="min-w-0">
                            <div className="text-sm sm:text-base font-bold text-white">
                              WhatsApp enviado ao morador
                            </div>
                            <div className="text-xs text-slate-400">
                              Sem resposta em {remainingSec}s, entra como Deixar na portaria.
                            </div>
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 font-mono text-sm font-extrabold tabular-nums flex-shrink-0">
                          {remainingSec}s
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-400 transition-all duration-500"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })()
              )}
            </div>

            {/* Quick actions (never blocks queue) */}
            <div className="flex flex-col gap-3">
              {selectedBlock && (
                <button
                  onClick={() => {
                    setSelectedUnit(null);
                    setLastDelivery(null);
                    setError(null);
                    setStep('unit');
                  }}
                  className="w-full min-h-[54px] px-6 py-3.5 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-extrabold rounded-2xl text-base transition-all shadow-lg"
                >
                  Outro AP no Bloco {selectedBlock.name}
                </button>
              )}

              <button
                onClick={resetKiosk}
                className="w-full min-h-[50px] px-6 py-3 bg-blue-600 hover:bg-blue-500 active:scale-95 text-white font-bold rounded-2xl text-sm sm:text-base transition-all shadow"
              >
                Nova Entrega (Outro Bloco)
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Footer Info with discreet Portaria PIN unlock */}
      <footer className="py-3 px-4 flex items-center justify-center gap-2.5 text-[11px] sm:text-xs text-slate-400 border-t border-slate-900">
        <BrandLogo size="xs" onDark />
        <span>
          {condominium?.name || 'Recebaí'} · Totem ({blocks.length}{' '}
          {blocks.length === 1 ? 'bloco' : 'blocos'})
        </span>
        <button
          type="button"
          onClick={() => {
            setPinInput('');
            setPinError(null);
            setShowUnlockModal(true);
          }}
          title="Acesso da Portaria"
          aria-label="Acesso da Portaria"
          className="p-1.5 text-slate-700 hover:text-slate-400 transition-colors rounded-lg"
        >
          <Lock className="w-3.5 h-3.5" />
        </button>
      </footer>

      {/* FULL LIVE STATUS DRAWER / MODAL FOR COURIERS (2 STATUSES ONLY, NO OVERLAP) */}
      {showLiveDrawer && (
        <div
          onClick={() => setShowLiveDrawer(false)}
          className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-40 flex items-end sm:items-center justify-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border border-slate-800 w-full sm:max-w-2xl max-h-[88vh] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center space-x-2.5 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse flex-shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-extrabold text-white truncate">
                    Status das Entregas ao Vivo
                  </h3>
                  <p className="text-xs text-slate-400">
                    Morador descendo ou Deixar na portaria
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowLiveDrawer(false)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors flex-shrink-0"
                aria-label="Fechar lista ao vivo"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Filter Toggle (strictly the two statuses + Todos) */}
            <div className="px-4 sm:px-5 py-3 bg-slate-950/60 border-b border-slate-800 flex items-center gap-2 overflow-x-auto">
              <button
                type="button"
                onClick={() => setLiveFilter('todas')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap flex-shrink-0 ${
                  liveFilter === 'todas'
                    ? 'bg-slate-100 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Todas ({confirmedLiveDeliveries.length})
              </button>
              <button
                type="button"
                onClick={() => setLiveFilter('Morador descendo')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap flex-shrink-0 ${
                  liveFilter === 'Morador descendo'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Morador descendo ({descendingCount})
              </button>
              <button
                type="button"
                onClick={() => setLiveFilter('Deixar na portaria')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap flex-shrink-0 ${
                  liveFilter === 'Deixar na portaria'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Deixar na portaria ({leaveAtGateCount})
              </button>
            </div>

            {/* Live List (Stacked cleanly on mobile, zero text overlap) */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
              {displayedDrawerDeliveries.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <Package className="w-10 h-10 text-slate-600 mx-auto" />
                  <p className="text-sm font-semibold text-slate-300">
                    Nenhuma entrega nesta lista
                  </p>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto">
                    Assim que o morador responder "Morador descendo" ou "Deixar na portaria", aparecerá aqui ao vivo.
                  </p>
                </div>
              ) : (
                displayedDrawerDeliveries.map((delivery) => {
                  const meta = getStatusMeta(delivery.status);
                  const StatusIcon = meta.Icon;
                  return (
                    <div
                      key={delivery.id}
                      className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-3.5 sm:p-4 rounded-2xl border transition-all ${meta.rowClass}`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="min-w-[68px] text-center px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 font-mono text-lg sm:text-xl font-extrabold text-white tabular-nums flex-shrink-0">
                          {renderUnitCode(delivery)}
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="text-sm sm:text-base font-extrabold text-white">
                            Bloco {delivery.units?.blocks?.name || '?'} · AP{' '}
                            {delivery.units?.number || '--'}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                            <span>{delivery.carrier || 'Entrega'}</span>
                            <span>·</span>
                            <span className="font-mono tabular-nums">
                              Chamada {formatHour(delivery.created_at)}
                            </span>
                            {delivery.resident_responded_at && (
                              <>
                                <span>·</span>
                                <span className="text-slate-300 font-mono tabular-nums">
                                  Resp. {formatHour(delivery.resident_responded_at)}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div
                        className={`w-full sm:w-auto inline-flex items-center justify-center space-x-1.5 px-3.5 py-2 sm:py-1.5 rounded-xl border text-xs font-extrabold whitespace-nowrap flex-shrink-0 ${meta.badgeClass}`}
                      >
                        <StatusIcon className="w-4 h-4 flex-shrink-0" />
                        <span>{meta.label}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer Action */}
            <div className="p-4 border-t border-slate-800 bg-slate-900">
              <button
                type="button"
                onClick={() => setShowLiveDrawer(false)}
                className="w-full min-h-[48px] py-3 bg-blue-600 hover:bg-blue-500 active:scale-95 text-white font-extrabold rounded-2xl text-sm sm:text-base transition-all"
              >
                Voltar para o Totem
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PORTARIA UNLOCK MODAL */}
      {showUnlockModal && (
        <div
          onClick={() => setShowUnlockModal(false)}
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              if (pinInput.trim() === dataService.getTenantPin(condominiumId, condominium?.pin)) {
                setShowUnlockModal(false);
                navigate(condominium?.slug ? `/${condominium.slug}/portaria` : '/portaria');
              } else {
                setPinError('PIN incorreto.');
              }
            }}
            className="bg-slate-900 border border-slate-800 rounded-3xl max-w-xs w-full p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 text-blue-400">
                <Lock className="w-4 h-4" />
                <h3 className="text-sm font-extrabold">Acesso da Portaria</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowUnlockModal(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Digite o PIN do condomínio para sair do modo tablet e abrir a portaria.
            </p>

            <input
              type="password"
              inputMode="numeric"
              autoFocus
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError(null);
              }}
              placeholder="PIN de acesso"
              className="w-full min-h-[46px] px-4 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-center text-lg font-mono tracking-widest text-white focus:outline-none focus:border-blue-400"
            />

            {pinError && <p className="text-xs text-red-400 text-center">{pinError}</p>}

            <button
              type="submit"
              className="w-full min-h-[44px] py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-sm rounded-xl transition-colors"
            >
              Abrir Portaria
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
