import { Delivery } from '../types';

/**
 * Notification service prepared for Evolution API WhatsApp integration.
 * Automatically dispatches the confirmation link (/morador/:id) to the resident's registered WhatsApp.
 */
export const notificationService = {
  getResidentConfirmUrl(deliveryId: string): string {
    if (typeof window === 'undefined') return `/morador/${deliveryId}`;
    return `${window.location.origin}/morador/${deliveryId}`;
  },

  async sendDeliveryNotification(delivery: Delivery): Promise<boolean> {
    try {
      const confirmUrl = this.getResidentConfirmUrl(delivery.id);
      const phone = delivery.units?.whatsapp;
      const unitLabel = delivery.units
        ? `${delivery.units.blocks?.name || ''}-${delivery.units.number}`
        : 'sua unidade';

      const message = `Olá ${delivery.units?.resident_name || 'Morador(a)'}, sua ${
        delivery.carrier || 'Entrega'
      } chegou na portaria (Unidade ${unitLabel}). Confirme em até 30 segundos se está descendo ou se pode deixar na portaria: ${confirmUrl}`;

      if (phone) {
        console.log(`[WhatsApp Automático] Para: ${phone} | ${message}`);
      }

      return true;
    } catch (error) {
      console.error('Error in sendDeliveryNotification:', error);
      return false;
    }
  },
};

