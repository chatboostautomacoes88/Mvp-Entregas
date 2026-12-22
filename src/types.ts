export const PRICE_PER_UNIT_BRL = 10;

export type PlanTier = 'Plano Único' | 'Essencial' | 'Profissional' | 'Enterprise';
export type PlanStatus = 'ativo' | 'teste' | 'suspenso';

export interface Condominium {
  id: string;
  slug: string;
  name: string;
  pin?: string;
  blocks_count?: number;
  units_per_block?: number;
  plan_tier?: PlanTier;
  plan_status?: PlanStatus;
  plan_price?: number;
  plan_expires_at?: string;
  contact_phone?: string;
  created_at: string;
}

export interface Block {
  id: string;
  condominium_id: string;
  name: string;
  active: boolean;
  created_at: string;
}

export interface Unit {
  id: string;
  condominium_id: string;
  block_id: string;
  number: string;
  resident_name?: string;
  whatsapp?: string;
  active: boolean;
  created_at: string;
}

export type DeliveryStatus =
  | 'Aguardando resposta'
  | 'Morador descendo'
  | 'Deixar na portaria'
  | 'Sem resposta'
  | 'Morador indisponível'
  | 'Retirada'
  | 'Aguardando';

export type DeliveryType = 'Entrega' | 'Delivery';
export type Carrier = DeliveryType | string;

export interface Delivery {
  id: string;
  condominium_id: string;
  unit_id: string;
  status: DeliveryStatus;
  carrier?: Carrier;
  created_at: string;
  received_at?: string;
  resident_responded_at?: string;
  withdrawn_at?: string;
  created_by?: string;

  // Joined fields for display
  units?: Unit & {
    blocks?: Block;
  };
}
