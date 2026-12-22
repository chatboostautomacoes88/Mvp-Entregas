import { Delivery } from '../types';

export interface WhatsAppSendResult {
  ok: boolean;
  error?: string;
  providerNotConfigured?: boolean;
}

export type WhatsAppInstanceState = 'open' | 'connecting' | 'close' | 'not_created';

export interface WhatsAppInstanceResult {
  ok: boolean;
  instanceName?: string;
  state?: WhatsAppInstanceState;
  qrCodeBase64?: string | null;
  pairingCode?: string | null;
  error?: string;
  providerNotConfigured?: boolean;
}

/**
 * Notification service integrated with Evolution API (multi-tenant per condominium).
 * Each condominium automatically manages its own Evolution API instance (`portafacil-<slug>`).
 */
export const notificationService = {
  getResidentConfirmUrl(deliveryId: string): string {
    if (typeof window === 'undefined') return `/morador/${deliveryId}`;
    return `${window.location.origin}/morador/${deliveryId}`;
  },

  async manageInstance(
    action: 'status' | 'connect' | 'disconnect',
    slug: string
  ): Promise<WhatsAppInstanceResult> {
    try {
      const response = await fetch('/api/whatsapp-instance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action, slug }),
      });

      const data = (await response.json().catch(() => ({}))) as WhatsAppInstanceResult;
      if (!response.ok || !data.ok) {
        return {
          ok: false,
          providerNotConfigured: Boolean(data.providerNotConfigured),
          error: data.error || `Erro ao comunicar com a Evolution API (HTTP ${response.status}).`,
        };
      }

      return data;
    } catch (error) {
      console.error(`Error in manageInstance(${action}):`, error);
      return {
        ok: false,
        error: 'Erro de conexão com o servidor ao consultar o WhatsApp.',
      };
    }
  },

  async getInstanceStatus(slug: string): Promise<WhatsAppInstanceResult> {
    return this.manageInstance('status', slug);
  },

  async connectInstance(slug: string): Promise<WhatsAppInstanceResult> {
    return this.manageInstance('connect', slug);
  },

  async disconnectInstance(slug: string): Promise<WhatsAppInstanceResult> {
    return this.manageInstance('disconnect', slug);
  },

  async dispatchWhatsApp(
    phone: string,
    message: string,
    slug?: string
  ): Promise<WhatsAppSendResult> {
    const cleanPhone = phone.replace(/\D/g, '');
    if (!cleanPhone) {
      return { ok: false, error: 'Unidade sem número de WhatsApp cadastrado.' };
    }

    try {
      const response = await fetch('/api/send-whatsapp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          phone: cleanPhone,
          message,
          ...(slug ? { slug } : {}),
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        providerNotConfigured?: boolean;
      };

      if (!response.ok || !data.ok) {
        return {
          ok: false,
          providerNotConfigured: Boolean(data.providerNotConfigured),
          error: data.error || `Falha ao enviar WhatsApp (HTTP ${response.status}).`,
        };
      }

      return { ok: true };
    } catch (error) {
      console.error('Error dispatching WhatsApp via /api/send-whatsapp:', error);
      return {
        ok: false,
        error: 'Erro de conexão ao tentar enviar a mensagem pelo servidor.',
      };
    }
  },

  async sendDeliveryNotification(
    delivery: Delivery,
    slug?: string,
    isReminder = false
  ): Promise<boolean> {
    try {
      const phone = delivery.units?.whatsapp?.trim();
      if (!phone) {
        return false;
      }

      const confirmUrl = this.getResidentConfirmUrl(delivery.id);
      const unitLabel = delivery.units
        ? `${delivery.units.blocks?.name || ''}-${delivery.units.number}`
        : 'sua unidade';
      const residentLabel = delivery.units?.resident_name || 'Morador(a)';
      const isDeliveryOrder = delivery.carrier === 'Delivery';

      let message: string;
      if (isDeliveryOrder) {
        message = isReminder
          ? `Lembrete de Delivery — ${residentLabel}! O entregador do seu Delivery continua aguardando na entrada para a unidade ${unitLabel}.\n\nConfirme pelo link abaixo se você está descendo para retirar (entregas de Delivery exigem confirmação direta):\n${confirmUrl}`
          : `Olá ${residentLabel}! Seu Delivery chegou na entrada para a unidade ${unitLabel}.\n\nPor favor, confirme em até 5 minutos se está descendo para retirar (entregas de Delivery não ficam na portaria):\n${confirmUrl}`;
      } else {
        message = isReminder
          ? `Lembrete de Entrega — ${residentLabel}! Sua encomenda (${
              delivery.carrier || 'Entrega'
            }) chegou na portaria para a unidade ${unitLabel}.\n\nConfirme pelo link abaixo:\n${confirmUrl}`
          : `Olá ${residentLabel}! Sua entrega (${
              delivery.carrier || 'Encomenda'
            }) chegou na portaria para a unidade ${unitLabel}.\n\nConfirme em até 30 segundos se está descendo ou se pode deixar na portaria:\n${confirmUrl}`;
      }

      const result = await this.dispatchWhatsApp(phone, message, slug);
      if (!result.ok) {
        console.warn('[WhatsApp Automático]', result.error);
      }
      return result.ok;
    } catch (error) {
      console.error('Error in sendDeliveryNotification:', error);
      return false;
    }
  },

  async sendTestMessage(
    phone: string,
    slug: string,
    condominiumName?: string
  ): Promise<WhatsAppSendResult> {
    const condLabel = condominiumName || 'Recebaí';
    const message = `Teste de integração Recebaí (${condLabel}): o WhatsApp da portaria está conectado e pronto para avisar os moradores!`;
    return this.dispatchWhatsApp(phone, message, slug);
  },
};
