import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import {
  dataService,
  isDeliveryOrder,
  getWaitDurationMs,
  getWaitReferenceMs,
  formatCountdown,
} from '../services/dataService';
import { Delivery, DeliveryStatus } from '../types';
import {
  Package,
  ShoppingBag,
  ArrowDownCircle,
  ShieldCheck,
  CheckCircle2,
  Clock,
  RefreshCw,
  XCircle,
  AlertTriangle,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export const ResidentConfirm: React.FC = () => {
  const { deliveryId } = useParams<{ deliveryId: string }>();
  const [delivery, setDelivery] = useState<Delivery | null>(null);
  const [condominiumName, setCondominiumName] = useState<string>('Condomínio');
  const [loading, setLoading] = useState<boolean>(true);
  const [updating, setUpdating] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const loadDelivery = useCallback(async () => {
    if (!deliveryId) {
      setLoading(false);
      return;
    }
    try {
      const found = await dataService.getDeliveryById(deliveryId);
      setDelivery(found);
      if (found?.condominium_id) {
        const cond = await dataService.getCondominium(found.condominium_id);
        setCondominiumName(cond.name);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [deliveryId]);

  useEffect(() => {
    loadDelivery();
    const unsubscribe = dataService.subscribeToDeliveries(() => {
      setNowMs(Date.now());
      loadDelivery();
    });
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
      loadDelivery();
    }, 1000);
    return () => {
      unsubscribe();
      window.clearInterval(timer);
    };
  }, [loadDelivery]);

  const handleRespond = async (status: DeliveryStatus) => {
    if (!deliveryId || updating) return;
    setUpdating(true);
    try {
      const updated = await dataService.updateDeliveryStatus(deliveryId, status);
      if (updated) {
        setDelivery(updated);
      } else {
        await loadDelivery();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-6">
        <RefreshCw className="w-8 h-8 text-blue-400 animate-spin" />
        <p className="text-sm text-slate-400 mt-3">Carregando detalhes da entrega...</p>
      </div>
    );
  }

  if (!delivery) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-6 text-center space-y-3">
        <Package className="w-12 h-12 text-slate-500" />
        <h1 className="text-xl font-extrabold">Registro não encontrado</h1>
        <p className="text-sm text-slate-400 max-w-sm">
          Não foi possível localizar esta entrega. Caso já tenha sido retirada, consulte a portaria.
        </p>
      </div>
    );
  }

  const unitLabel = delivery.units
    ? `${delivery.units.blocks?.name || '?'}-${delivery.units.number}`
    : 'Unidade';
  const timeFormatted = new Date(delivery.created_at).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const isDeliveryType = isDeliveryOrder(delivery);
  const isWithdrawn = delivery.status === 'Retirada';
  const isComingDown = delivery.status === 'Morador descendo';
  const isLeaveAtGate = delivery.status === 'Deixar na portaria';
  const isNoResponse = delivery.status === 'Sem resposta';
  const isUnavailable = delivery.status === 'Morador indisponível';
  const isPending =
    delivery.status === 'Aguardando resposta' || delivery.status === 'Aguardando';

  const waitDurationMs = getWaitDurationMs(delivery);
  const waitRefMs = getWaitReferenceMs(delivery);
  const remainingSec = Math.max(0, Math.ceil((waitRefMs + waitDurationMs - nowMs) / 1000));

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col justify-between p-4 sm:p-8 w-full max-w-full overflow-x-hidden">
      <header className="max-w-md mx-auto w-full flex items-center justify-between gap-3 pt-2">
        <BrandLogo size="sm" onDark />
        <p className="text-xs font-medium text-slate-400 truncate text-right">{condominiumName}</p>
      </header>

      <main className="max-w-md mx-auto w-full my-auto py-6 space-y-6">
        {/* Arrival summary */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 text-center space-y-3 shadow-xl">
          <div
            className={`inline-flex items-center space-x-2 text-xs font-bold ${
              isDeliveryType ? 'text-emerald-400' : 'text-blue-400'
            }`}
          >
            {isDeliveryType ? (
              <ShoppingBag className="w-4 h-4" />
            ) : (
              <Package className="w-4 h-4" />
            )}
            <span>
              {isDeliveryType
                ? 'Delivery aguardando na entrada'
                : `${delivery.carrier || 'Entrega'} chegou na portaria`}
            </span>
          </div>

          <div className="text-5xl font-extrabold font-mono tabular-nums text-white">
            {unitLabel}
          </div>

          <p className="text-xs text-slate-400 font-mono tabular-nums">
            Registrada às {timeFormatted}
          </p>

          {/* Current live status */}
          <div className="pt-3 border-t border-slate-800">
            {isWithdrawn ? (
              <div className="inline-flex items-center space-x-2 text-sm font-bold text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Entrega já retirada na portaria</span>
              </div>
            ) : isComingDown ? (
              <div className="inline-flex items-center space-x-2 text-sm font-bold text-blue-400">
                <ArrowDownCircle className="w-4 h-4 shrink-0" />
                <span>Confirmado: você está descendo para retirar</span>
              </div>
            ) : isUnavailable ? (
              <div className="inline-flex items-center space-x-2 text-sm font-bold text-red-400">
                <XCircle className="w-4 h-4 shrink-0" />
                <span>Confirmado: você informou que não pode receber agora</span>
              </div>
            ) : isNoResponse ? (
              <div className="inline-flex items-center space-x-2 text-sm font-bold text-amber-400">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Tempo de 5 min encerrado sem resposta</span>
              </div>
            ) : isLeaveAtGate ? (
              <div className="inline-flex items-center space-x-2 text-sm font-bold text-amber-400">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>
                  {delivery.resident_responded_at
                    ? 'Confirmado: deixar na portaria'
                    : 'Tempo de 30s encerrado: deixar na portaria'}
                </span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1.5">
                <div className="inline-flex items-center space-x-2 text-sm font-semibold text-slate-200">
                  <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    {isDeliveryType
                      ? 'Confirme que está descendo'
                      : 'Aguardando sua confirmação'}
                  </span>
                </div>
                {isPending && (
                  <span className="text-xs font-mono font-bold text-amber-300 tabular-nums">
                    Tempo restante:{' '}
                    {isDeliveryType ? formatCountdown(remainingSec) : `${remainingSec}s`}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Resident confirmation actions */}
        {!isWithdrawn && (
          <div className="space-y-3">
            <p className="text-center text-xs sm:text-sm text-slate-400 leading-relaxed">
              {isDeliveryType
                ? 'Entregas de Delivery exigem retirada direta na entrada e não ficam guardadas na portaria.'
                : 'Escolha uma opção para avisar a portaria ao vivo:'}
            </p>

            <button
              type="button"
              disabled={updating}
              onClick={() => handleRespond('Morador descendo')}
              className={`w-full min-h-[78px] px-5 py-4 rounded-3xl flex items-center space-x-4 text-left transition-all active:scale-98 border-2 ${
                isComingDown
                  ? 'bg-blue-600 border-blue-400 text-white shadow-xl shadow-blue-600/25'
                  : 'bg-slate-900 hover:bg-blue-600 border-slate-700 hover:border-blue-400 text-white'
              }`}
            >
              <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center flex-shrink-0">
                <ArrowDownCircle className="w-7 h-7" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-base sm:text-lg font-extrabold">
                  Estou descendo para retirar
                </div>
                <div className="text-xs text-slate-300">
                  {isDeliveryType
                    ? 'Avisa o entregador na entrada imediatamente'
                    : 'Avisa o porteiro e o entregador imediatamente'}
                </div>
              </div>
            </button>

            {isDeliveryType ? (
              <button
                type="button"
                disabled={updating}
                onClick={() => handleRespond('Morador indisponível')}
                className={`w-full min-h-[78px] px-5 py-4 rounded-3xl flex items-center space-x-4 text-left transition-all active:scale-98 border-2 ${
                  isUnavailable
                    ? 'bg-red-600 border-red-400 text-white shadow-xl shadow-red-600/20'
                    : 'bg-slate-900 hover:bg-slate-800 border-slate-700 hover:border-red-400 text-white'
                }`}
              >
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${
                    isUnavailable ? 'bg-white/15' : 'bg-red-500/15 text-red-400'
                  }`}
                >
                  <XCircle className="w-7 h-7" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-base sm:text-lg font-extrabold">
                    Não posso receber agora
                  </div>
                  <div
                    className={`text-xs ${
                      isUnavailable ? 'text-red-100' : 'text-slate-400'
                    }`}
                  >
                    Avisa o entregador que não há ninguém para retirar
                  </div>
                </div>
              </button>
            ) : (
              <button
                type="button"
                disabled={updating}
                onClick={() => handleRespond('Deixar na portaria')}
                className={`w-full min-h-[78px] px-5 py-4 rounded-3xl flex items-center space-x-4 text-left transition-all active:scale-98 border-2 ${
                  isLeaveAtGate
                    ? 'bg-amber-500 border-amber-300 text-slate-950 shadow-xl shadow-amber-500/20'
                    : 'bg-slate-900 hover:bg-slate-800 border-slate-700 hover:border-amber-400 text-white'
                }`}
              >
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${
                    isLeaveAtGate ? 'bg-slate-950/15' : 'bg-amber-500/15 text-amber-400'
                  }`}
                >
                  <ShieldCheck className="w-7 h-7" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-base sm:text-lg font-extrabold">
                    Pode deixar na portaria
                  </div>
                  <div
                    className={`text-xs ${
                      isLeaveAtGate ? 'text-slate-900' : 'text-slate-400'
                    }`}
                  >
                    Autoriza deixar guardado até você retirar
                  </div>
                </div>
              </button>
            )}
          </div>
        )}
      </main>

      <footer className="flex flex-col items-center gap-1.5 text-center text-[11px] text-slate-500 pb-3">
        <BrandLogo size="xs" onDark />
        <span>Confirmação do Morador</span>
      </footer>
    </div>
  );
};
