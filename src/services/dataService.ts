import { supabase, isSupabaseConfigured } from '../lib/supabase';
import {
  Condominium,
  Block,
  Unit,
  Delivery,
  DeliveryStatus,
  PlanTier,
  PlanStatus,
  PRICE_PER_UNIT_BRL,
} from '../types';
import { notificationService } from './notificationService';

const TENANTS_STORAGE_KEY = 'portafacil_tenants_v1';
const PLAN_META_STORAGE_KEY = 'portafacil_plan_meta_v1';
const ACTIVE_TENANT_STORAGE_KEY = 'portafacil_active_tenant_id_v1';
const BLOCKS_STORAGE_KEY = 'portafacil_blocks_v1';
const UNITS_STORAGE_KEY = 'portafacil_units_v3';
const DELIVERIES_STORAGE_KEY = 'portafacil_deliveries_v4';
const LIVE_CHANNEL_NAME = 'portafacil_deliveries_live';

export const AUTO_LEAVE_AT_GATE_MS = 30000;
export const DELIVERY_WAIT_TIMEOUT_MS = 300000; // 5 minutos para Delivery

export function isDeliveryOrder(delivery?: Pick<Delivery, 'carrier'> | null): boolean {
  return delivery?.carrier === 'Delivery';
}

export function getWaitDurationMs(delivery?: Pick<Delivery, 'carrier'> | null): number {
  return isDeliveryOrder(delivery) ? DELIVERY_WAIT_TIMEOUT_MS : AUTO_LEAVE_AT_GATE_MS;
}

export function getWaitReferenceMs(
  delivery?: Pick<Delivery, 'created_at' | 'received_at'> | null
): number {
  const ref = delivery?.received_at || delivery?.created_at;
  return ref ? new Date(ref).getTime() : Date.now();
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export type UnitPattern = '16_padrao' | '12_padrao' | '8_padrao';

export const UNIT_PATTERNS: Record<UnitPattern, string[]> = {
  '16_padrao': [
    '01', '02', '03', '04',
    '11', '12', '13', '14',
    '21', '22', '23', '24',
    '31', '32', '33', '34',
  ],
  '12_padrao': [
    '01', '02', '03', '04',
    '11', '12', '13', '14',
    '21', '22', '23', '24',
  ],
  '8_padrao': [
    '01', '02', '03', '04',
    '11', '12', '13', '14',
  ],
};

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVXWYZ'.split('');

const DEMO_CONDOMINIUM: Condominium = {
  id: 'd3b07384-d113-4ec2-a799-967a99f18730',
  slug: 'jardim-das-flores',
  name: 'Residencial Jardim das Flores',
  pin: '1234',
  blocks_count: 8,
  units_per_block: 16,
  plan_tier: 'Plano Único',
  plan_status: 'ativo',
  plan_price: 8 * 16 * PRICE_PER_UNIT_BRL,
  created_at: new Date().toISOString(),
};

type PlanMeta = {
  plan_tier?: PlanTier;
  plan_status?: PlanStatus;
  plan_price?: number;
  plan_expires_at?: string;
  contact_phone?: string;
};

function readPlanMetaMap(): Record<string, PlanMeta> {
  try {
    const raw = localStorage.getItem(PLAN_META_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function savePlanMeta(condId: string, meta: PlanMeta) {
  try {
    const current = readPlanMetaMap();
    current[condId] = { ...(current[condId] || {}), ...meta };
    localStorage.setItem(PLAN_META_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage quota errors
  }
}

function removePlanMeta(condId: string) {
  try {
    const current = readPlanMetaMap();
    delete current[condId];
    localStorage.setItem(PLAN_META_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignore
  }
}

function generateBlocksForTenant(
  condominiumId: string,
  blocksCount: number,
  customBlockNames?: string[]
): Block[] {
  const safeCount = Math.max(1, Math.min(16, blocksCount));
  const now = new Date().toISOString();
  return Array.from({ length: safeCount }, (_, idx) => {
    const customName = customBlockNames?.[idx]?.trim();
    const name = customName || ALPHABET[idx] || `${idx + 1}`;
    const safeSlug = slugify(name) || `${idx + 1}`;
    return {
      id: `block-${condominiumId}-${safeSlug}-${idx}`,
      condominium_id: condominiumId,
      name,
      active: true,
      created_at: now,
    };
  });
}

function generateUnitsForBlocks(
  condominiumId: string,
  blocks: Block[],
  pattern: UnitPattern = '16_padrao',
  customUnitNumbers?: string[]
): Unit[] {
  const cleanedCustom = (customUnitNumbers || [])
    .map((n) => n.trim())
    .filter((n) => n.length > 0);
  const numbers =
    cleanedCustom.length > 0
      ? cleanedCustom
      : UNIT_PATTERNS[pattern] || UNIT_PATTERNS['16_padrao'];
  const now = new Date().toISOString();
  const list: Unit[] = [];

  blocks.forEach((block, bIdx) => {
    numbers.forEach((numStr, uIdx) => {
      list.push({
        id: `unit-${condominiumId}-${bIdx}-${uIdx}-${slugify(numStr) || uIdx}`,
        condominium_id: condominiumId,
        block_id: block.id,
        number: numStr,
        resident_name: `Morador ${block.name}-${numStr}`,
        whatsapp: '',
        active: true,
        created_at: now,
      });
    });
  });

  return list;
}

const DEMO_BLOCKS: Block[] = generateBlocksForTenant(DEMO_CONDOMINIUM.id, 8);
const INITIAL_DEMO_UNITS: Unit[] = generateUnitsForBlocks(
  DEMO_CONDOMINIUM.id,
  DEMO_BLOCKS,
  '16_padrao'
);

const DEMO_DELIVERIES: Delivery[] = [
  {
    id: 'del-demo-1',
    condominium_id: DEMO_CONDOMINIUM.id,
    unit_id:
      INITIAL_DEMO_UNITS.find((u) => u.number === '34' && u.block_id === DEMO_BLOCKS[6].id)?.id ||
      INITIAL_DEMO_UNITS[0].id,
    status: 'Morador descendo',
    carrier: 'Delivery',
    created_at: new Date(Date.now() - 1000 * 60 * 3).toISOString(),
    received_at: new Date(Date.now() - 1000 * 60 * 3).toISOString(),
    resident_responded_at: new Date(Date.now() - 1000 * 60 * 1).toISOString(),
    units: {
      ...INITIAL_DEMO_UNITS.find((u) => u.number === '34' && u.block_id === DEMO_BLOCKS[6].id)!,
      blocks: DEMO_BLOCKS[6],
    },
  },
  {
    id: 'del-demo-2',
    condominium_id: DEMO_CONDOMINIUM.id,
    unit_id:
      INITIAL_DEMO_UNITS.find((u) => u.number === '01' && u.block_id === DEMO_BLOCKS[0].id)?.id ||
      INITIAL_DEMO_UNITS[0].id,
    status: 'Deixar na portaria',
    carrier: 'Delivery',
    created_at: new Date(Date.now() - 1000 * 60 * 8).toISOString(),
    received_at: new Date(Date.now() - 1000 * 60 * 8).toISOString(),
    units: {
      ...INITIAL_DEMO_UNITS.find((u) => u.number === '01' && u.block_id === DEMO_BLOCKS[0].id)!,
      blocks: DEMO_BLOCKS[0],
    },
  },
  {
    id: 'del-demo-3',
    condominium_id: DEMO_CONDOMINIUM.id,
    unit_id:
      INITIAL_DEMO_UNITS.find((u) => u.number === '11' && u.block_id === DEMO_BLOCKS[1].id)?.id ||
      INITIAL_DEMO_UNITS[0].id,
    status: 'Deixar na portaria',
    carrier: 'Entrega',
    created_at: new Date(Date.now() - 1000 * 60 * 25).toISOString(),
    received_at: new Date(Date.now() - 1000 * 60 * 25).toISOString(),
    resident_responded_at: new Date(Date.now() - 1000 * 60 * 22).toISOString(),
    units: {
      ...INITIAL_DEMO_UNITS.find((u) => u.number === '11' && u.block_id === DEMO_BLOCKS[1].id)!,
      blocks: DEMO_BLOCKS[1],
    },
  },
];

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function readLocalTenants(): Condominium[] {
  const saved = localStorage.getItem(TENANTS_STORAGE_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch (err) {
      console.error(err);
    }
  }
  localStorage.setItem(TENANTS_STORAGE_KEY, JSON.stringify([DEMO_CONDOMINIUM]));
  return [DEMO_CONDOMINIUM];
}

function readLocalBlocks(): Block[] {
  const saved = localStorage.getItem(BLOCKS_STORAGE_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch (err) {
      console.error(err);
    }
  }
  localStorage.setItem(BLOCKS_STORAGE_KEY, JSON.stringify(DEMO_BLOCKS));
  return DEMO_BLOCKS;
}

function readLocalUnits(): Unit[] {
  const saved = localStorage.getItem(UNITS_STORAGE_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch (err) {
      console.error(err);
    }
  }
  localStorage.setItem(UNITS_STORAGE_KEY, JSON.stringify(INITIAL_DEMO_UNITS));
  return INITIAL_DEMO_UNITS;
}

function readLocalDeliveries(): Delivery[] {
  const saved = localStorage.getItem(DELIVERIES_STORAGE_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    } catch (err) {
      console.error(err);
    }
  }
  localStorage.setItem(DELIVERIES_STORAGE_KEY, JSON.stringify(DEMO_DELIVERIES));
  return DEMO_DELIVERIES;
}

function broadcastLiveChange() {
  if (typeof window === 'undefined') return;
  try {
    if ('BroadcastChannel' in window) {
      const ch = new BroadcastChannel(LIVE_CHANNEL_NAME);
      ch.postMessage({ updatedAt: Date.now() });
      ch.close();
    }
  } catch {
    // Ignore BroadcastChannel restriction
  }
}

function isPendingStatus(status: string): boolean {
  return status === 'Aguardando resposta' || status === 'Aguardando';
}

function applyAutoGateTimeout(list: Delivery[]): {
  deliveries: Delivery[];
  expiredGateIds: string[];
  expiredNoResponseIds: string[];
} {
  const now = Date.now();
  const expiredGateIds: string[] = [];
  const expiredNoResponseIds: string[] = [];

  const deliveries = list.map((d) => {
    if (isPendingStatus(d.status)) {
      const refMs = getWaitReferenceMs(d);
      const elapsed = now - refMs;
      if (isDeliveryOrder(d)) {
        if (elapsed >= DELIVERY_WAIT_TIMEOUT_MS) {
          expiredNoResponseIds.push(d.id);
          return {
            ...d,
            status: 'Sem resposta' as DeliveryStatus,
          };
        }
      } else if (elapsed >= AUTO_LEAVE_AT_GATE_MS) {
        expiredGateIds.push(d.id);
        return {
          ...d,
          status: 'Deixar na portaria' as DeliveryStatus,
        };
      }
    }
    return d;
  });

  return { deliveries, expiredGateIds, expiredNoResponseIds };
}

export interface CreateDeliveryPayload {
  condominiumId: string;
  unitId: string;
  carrier: string;
}

export interface CreateCondominiumPayload {
  name: string;
  blocksCount: number;
  unitPattern: UnitPattern;
  pin: string;
  customBlockNames?: string[];
  customUnitNumbers?: string[];
  plan_tier?: PlanTier;
  plan_status?: PlanStatus;
  plan_price?: number;
  plan_expires_at?: string;
  contact_phone?: string;
}

export interface UpdateCondominiumPayload {
  name?: string;
  pin?: string;
  plan_tier?: PlanTier;
  plan_status?: PlanStatus;
  plan_price?: number;
  plan_expires_at?: string;
  contact_phone?: string;
}

export const dataService = {
  getActiveCondominiumId(): string {
    return localStorage.getItem(ACTIVE_TENANT_STORAGE_KEY) || DEMO_CONDOMINIUM.id;
  },

  setActiveCondominiumId(condominiumId: string): void {
    localStorage.setItem(ACTIVE_TENANT_STORAGE_KEY, condominiumId);
    broadcastLiveChange();
  },

  async getCondominiums(): Promise<Condominium[]> {
    const metaMap = readPlanMetaMap();
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase
          .from('condominiums')
          .select('*')
          .order('created_at', { ascending: false });
        if (data && !error) {
          return data.map((c: any) => {
            const fallbackMeta = metaMap[c.id] || {};
            return {
              ...c,
              slug: c.slug || slugify(c.name),
              plan_tier: c.plan_tier || fallbackMeta.plan_tier || 'Profissional',
              plan_status: c.plan_status || fallbackMeta.plan_status || 'ativo',
              plan_price:
                c.plan_price !== undefined && c.plan_price !== null
                  ? Number(c.plan_price)
                  : fallbackMeta.plan_price ?? 199,
              plan_expires_at: c.plan_expires_at || fallbackMeta.plan_expires_at || '',
              contact_phone: c.contact_phone || fallbackMeta.contact_phone || '',
            };
          });
        }
      } catch (e) {
        console.warn('Supabase fetch condominiums failed, falling back locally:', e);
      }
    }
    return readLocalTenants().map((c) => ({
      ...c,
      plan_tier: c.plan_tier || 'Profissional',
      plan_status: c.plan_status || 'ativo',
      plan_price: c.plan_price ?? 199,
    }));
  },

  async getCondominiumBySlug(slug: string): Promise<Condominium | null> {
    const cleanSlug = slugify(slug);
    const all = await this.getCondominiums();
    return all.find((c) => c.slug === cleanSlug || c.id === slug) || null;
  },

  async getCondominium(slugOrId?: string): Promise<Condominium> {
    const all = await this.getCondominiums();
    if (slugOrId) {
      const found =
        all.find((c) => c.slug === slugOrId || c.id === slugOrId) ||
        all.find((c) => c.slug === slugify(slugOrId));
      if (found) return found;
    }
    const activeId = this.getActiveCondominiumId();
    return all.find((c) => c.id === activeId) || all[0] || DEMO_CONDOMINIUM;
  },

  async createCondominium(payload: CreateCondominiumPayload): Promise<Condominium> {
    const existing = await this.getCondominiums();
    const baseSlug = slugify(payload.name) || `condominio-${Date.now()}`;
    let finalSlug = baseSlug;
    let counter = 2;
    while (existing.some((c) => c.slug === finalSlug)) {
      finalSlug = `${baseSlug}-${counter}`;
      counter += 1;
    }

    const now = new Date().toISOString();
    const safePin = payload.pin.trim().length >= 4 ? payload.pin.trim() : '1234';
    const blocksCount = Math.max(1, Math.min(16, payload.blocksCount));
    const cleanedCustomUnits = (payload.customUnitNumbers || [])
      .map((n) => n.trim())
      .filter((n) => n.length > 0);
    const unitNumbers =
      cleanedCustomUnits.length > 0
        ? cleanedCustomUnits
        : UNIT_PATTERNS[payload.unitPattern] || UNIT_PATTERNS['16_padrao'];

    const resolvedBlockNames = Array.from({ length: blocksCount }, (_, idx) => {
      const custom = payload.customBlockNames?.[idx]?.trim();
      return custom || ALPHABET[idx] || `${idx + 1}`;
    });

    const planTier: PlanTier = payload.plan_tier || 'Plano Único';
    const planStatus: PlanStatus = payload.plan_status || 'ativo';
    const totalUnitsCount = blocksCount * unitNumbers.length;
    const planPrice =
      typeof payload.plan_price === 'number' && !Number.isNaN(payload.plan_price)
        ? payload.plan_price
        : totalUnitsCount * PRICE_PER_UNIT_BRL;
    const planExpiresAt = payload.plan_expires_at?.trim() || '';
    const contactPhone = payload.contact_phone?.trim() || '';

    if (isSupabaseConfigured()) {
      try {
        const fullInsert: Record<string, unknown> = {
          slug: finalSlug,
          name: payload.name.trim(),
          pin: safePin,
          blocks_count: blocksCount,
          units_per_block: unitNumbers.length,
          plan_tier: planTier,
          plan_status: planStatus,
          plan_price: planPrice,
          ...(planExpiresAt ? { plan_expires_at: planExpiresAt } : {}),
          ...(contactPhone ? { contact_phone: contactPhone } : {}),
        };

        let insertResult = await supabase
          .from('condominiums')
          .insert(fullInsert)
          .select()
          .single();

        // Fallback if existing Supabase table has not run the plan columns ALTER TABLE yet
        if (insertResult.error) {
          insertResult = await supabase
            .from('condominiums')
            .insert({
              slug: finalSlug,
              name: payload.name.trim(),
              pin: safePin,
              blocks_count: blocksCount,
              units_per_block: unitNumbers.length,
            })
            .select()
            .single();
        }

        const createdCond = insertResult.data;
        const condError = insertResult.error;

        if (createdCond && !condError) {
          savePlanMeta(createdCond.id, {
            plan_tier: planTier,
            plan_status: planStatus,
            plan_price: planPrice,
            plan_expires_at: planExpiresAt,
            contact_phone: contactPhone,
          });

          const blocksToInsert = resolvedBlockNames.map((name) => ({
            condominium_id: createdCond.id,
            name,
            active: true,
          }));

          const { data: insertedBlocks, error: blocksError } = await supabase
            .from('blocks')
            .insert(blocksToInsert)
            .select();

          if (insertedBlocks && !blocksError && insertedBlocks.length > 0) {
            const unitsToInsert = insertedBlocks.flatMap((block: Block) =>
              unitNumbers.map((numStr) => ({
                condominium_id: createdCond.id,
                block_id: block.id,
                number: numStr,
                resident_name: `Morador ${block.name}-${numStr}`,
                whatsapp: '',
                active: true,
              }))
            );

            await supabase.from('units').insert(unitsToInsert);
          }

          this.setActiveCondominiumId(createdCond.id);
          localStorage.setItem(`portafacil_pin_${createdCond.id}`, safePin);
          broadcastLiveChange();
          return {
            ...createdCond,
            slug: createdCond.slug || finalSlug,
            plan_tier: createdCond.plan_tier || planTier,
            plan_status: createdCond.plan_status || planStatus,
            plan_price: createdCond.plan_price ?? planPrice,
            plan_expires_at: createdCond.plan_expires_at || planExpiresAt,
            contact_phone: createdCond.contact_phone || contactPhone,
          };
        }
      } catch (e) {
        console.warn('Supabase create condominium failed, saving locally:', e);
      }
    }

    const localExisting = readLocalTenants();
    const newId = `cond-${Date.now()}`;
    const newCond: Condominium = {
      id: newId,
      slug: finalSlug,
      name: payload.name.trim(),
      pin: safePin,
      blocks_count: blocksCount,
      units_per_block: unitNumbers.length,
      plan_tier: planTier,
      plan_status: planStatus,
      plan_price: planPrice,
      plan_expires_at: planExpiresAt,
      contact_phone: contactPhone,
      created_at: now,
    };

    const newBlocks = generateBlocksForTenant(newId, blocksCount, resolvedBlockNames);
    const newUnits = generateUnitsForBlocks(newId, newBlocks, payload.unitPattern, unitNumbers);

    localStorage.setItem(TENANTS_STORAGE_KEY, JSON.stringify([newCond, ...localExisting]));
    localStorage.setItem(
      BLOCKS_STORAGE_KEY,
      JSON.stringify([...readLocalBlocks(), ...newBlocks])
    );
    localStorage.setItem(
      UNITS_STORAGE_KEY,
      JSON.stringify([...readLocalUnits(), ...newUnits])
    );
    this.setActiveCondominiumId(newId);
    broadcastLiveChange();

    return newCond;
  },

  async updateCondominium(
    condominiumId: string,
    updates: UpdateCondominiumPayload
  ): Promise<Condominium | null> {
    const cleanCore: Record<string, unknown> = {};
    if (updates.name !== undefined && updates.name.trim()) {
      cleanCore.name = updates.name.trim();
    }
    if (updates.pin !== undefined && updates.pin.trim().length >= 4) {
      cleanCore.pin = updates.pin.trim();
      localStorage.setItem(`portafacil_pin_${condominiumId}`, updates.pin.trim());
    }

    const cleanPlan: Record<string, unknown> = {};
    if (updates.plan_tier !== undefined) cleanPlan.plan_tier = updates.plan_tier;
    if (updates.plan_status !== undefined) cleanPlan.plan_status = updates.plan_status;
    if (updates.plan_price !== undefined && !Number.isNaN(updates.plan_price)) {
      cleanPlan.plan_price = updates.plan_price;
    }
    if (updates.plan_expires_at !== undefined) {
      cleanPlan.plan_expires_at = updates.plan_expires_at.trim() || null;
    }
    if (updates.contact_phone !== undefined) {
      cleanPlan.contact_phone = updates.contact_phone.trim();
    }

    savePlanMeta(condominiumId, {
      ...(updates.plan_tier !== undefined ? { plan_tier: updates.plan_tier } : {}),
      ...(updates.plan_status !== undefined ? { plan_status: updates.plan_status } : {}),
      ...(updates.plan_price !== undefined ? { plan_price: updates.plan_price } : {}),
      ...(updates.plan_expires_at !== undefined
        ? { plan_expires_at: updates.plan_expires_at.trim() }
        : {}),
      ...(updates.contact_phone !== undefined
        ? { contact_phone: updates.contact_phone.trim() }
        : {}),
    });

    if (isSupabaseConfigured()) {
      try {
        const merged = { ...cleanCore, ...cleanPlan };
        let res = await supabase
          .from('condominiums')
          .update(merged)
          .eq('id', condominiumId)
          .select()
          .single();

        if (res.error && Object.keys(cleanCore).length > 0) {
          res = await supabase
            .from('condominiums')
            .update(cleanCore)
            .eq('id', condominiumId)
            .select()
            .single();
        }

        if (res.data && !res.error) {
          broadcastLiveChange();
          return {
            ...res.data,
            slug: res.data.slug || slugify(res.data.name),
            plan_tier: res.data.plan_tier || updates.plan_tier || 'Profissional',
            plan_status: res.data.plan_status || updates.plan_status || 'ativo',
            plan_price:
              res.data.plan_price !== undefined && res.data.plan_price !== null
                ? Number(res.data.plan_price)
                : updates.plan_price ?? 199,
            plan_expires_at: res.data.plan_expires_at || updates.plan_expires_at || '',
            contact_phone: res.data.contact_phone || updates.contact_phone || '',
          };
        }
      } catch (e) {
        console.warn('Supabase update condominium failed, updating locally:', e);
      }
    }

    const current = readLocalTenants();
    let updatedItem: Condominium | null = null;
    const updated = current.map((c) => {
      if (c.id !== condominiumId) return c;
      updatedItem = {
        ...c,
        ...(updates.name?.trim() ? { name: updates.name.trim() } : {}),
        ...(updates.pin?.trim() ? { pin: updates.pin.trim() } : {}),
        ...(updates.plan_tier ? { plan_tier: updates.plan_tier } : {}),
        ...(updates.plan_status ? { plan_status: updates.plan_status } : {}),
        ...(updates.plan_price !== undefined ? { plan_price: updates.plan_price } : {}),
        ...(updates.plan_expires_at !== undefined
          ? { plan_expires_at: updates.plan_expires_at.trim() }
          : {}),
        ...(updates.contact_phone !== undefined
          ? { contact_phone: updates.contact_phone.trim() }
          : {}),
      };
      return updatedItem;
    });
    localStorage.setItem(TENANTS_STORAGE_KEY, JSON.stringify(updated));
    broadcastLiveChange();
    return updatedItem;
  },

  async deleteCondominium(condominiumId: string): Promise<void> {
    removePlanMeta(condominiumId);
    if (isSupabaseConfigured()) {
      try {
        const { error } = await supabase
          .from('condominiums')
          .delete()
          .eq('id', condominiumId);
        if (!error) {
          broadcastLiveChange();
          return;
        }
      } catch (e) {
        console.warn('Supabase delete condominium failed, deleting locally:', e);
      }
    }

    const remainingTenants = readLocalTenants().filter((c) => c.id !== condominiumId);
    localStorage.setItem(TENANTS_STORAGE_KEY, JSON.stringify(remainingTenants));
    localStorage.setItem(
      BLOCKS_STORAGE_KEY,
      JSON.stringify(readLocalBlocks().filter((b) => b.condominium_id !== condominiumId))
    );
    localStorage.setItem(
      UNITS_STORAGE_KEY,
      JSON.stringify(readLocalUnits().filter((u) => u.condominium_id !== condominiumId))
    );
    localStorage.setItem(
      DELIVERIES_STORAGE_KEY,
      JSON.stringify(readLocalDeliveries().filter((d) => d.condominium_id !== condominiumId))
    );
    broadcastLiveChange();
  },

  async getBlocks(condominiumId: string): Promise<Block[]> {
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase
          .from('blocks')
          .select('*')
          .eq('condominium_id', condominiumId)
          .eq('active', true)
          .order('name');
        if (data && !error && data.length > 0) return data;
      } catch (e) {
        console.warn('Supabase fetch blocks failed, falling back locally:', e);
      }
    }
    return readLocalBlocks().filter((b) => b.condominium_id === condominiumId && b.active);
  },

  async getUnits(condominiumId: string, blockId?: string): Promise<Unit[]> {
    if (isSupabaseConfigured()) {
      try {
        let query = supabase
          .from('units')
          .select('*')
          .eq('condominium_id', condominiumId)
          .eq('active', true);
        if (blockId) {
          query = query.eq('block_id', blockId);
        }
        const { data, error } = await query.order('number');
        if (data && !error && data.length > 0) return data;
      } catch (e) {
        console.warn('Supabase fetch units failed, falling back locally:', e);
      }
    }
    let units = readLocalUnits().filter((u) => u.condominium_id === condominiumId && u.active);
    if (blockId) {
      units = units.filter((u) => u.block_id === blockId);
    }
    return units;
  },

  async getDeliveries(condominiumId: string): Promise<Delivery[]> {
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase
          .from('deliveries')
          .select(`
            *,
            units (
              *,
              blocks (*)
            )
          `)
          .eq('condominium_id', condominiumId)
          .order('created_at', { ascending: false });
        if (data && !error) {
          const { deliveries, expiredGateIds, expiredNoResponseIds } = applyAutoGateTimeout(data);
          if (expiredGateIds.length > 0) {
            await supabase
              .from('deliveries')
              .update({ status: 'Deixar na portaria' })
              .in('id', expiredGateIds);
          }
          if (expiredNoResponseIds.length > 0) {
            await supabase
              .from('deliveries')
              .update({ status: 'Sem resposta' })
              .in('id', expiredNoResponseIds);
          }
          if (expiredGateIds.length > 0 || expiredNoResponseIds.length > 0) {
            broadcastLiveChange();
          }
          return deliveries;
        }
      } catch (e) {
        console.warn('Supabase fetch deliveries failed, falling back locally:', e);
      }
    }

    const all = readLocalDeliveries();
    const { deliveries, expiredGateIds, expiredNoResponseIds } = applyAutoGateTimeout(all);
    if (expiredGateIds.length > 0 || expiredNoResponseIds.length > 0) {
      localStorage.setItem(DELIVERIES_STORAGE_KEY, JSON.stringify(deliveries));
      broadcastLiveChange();
    }
    return deliveries.filter((d) => d.condominium_id === condominiumId);
  },

  async getDeliveryById(deliveryId: string): Promise<Delivery | null> {
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase
          .from('deliveries')
          .select(`
            *,
            units (
              *,
              blocks (*)
            )
          `)
          .eq('id', deliveryId)
          .single();
        if (data && !error) {
          const { deliveries, expiredGateIds, expiredNoResponseIds } = applyAutoGateTimeout([data]);
          if (expiredGateIds.length > 0) {
            await supabase
              .from('deliveries')
              .update({ status: 'Deixar na portaria' })
              .in('id', expiredGateIds);
          }
          if (expiredNoResponseIds.length > 0) {
            await supabase
              .from('deliveries')
              .update({ status: 'Sem resposta' })
              .in('id', expiredNoResponseIds);
          }
          if (expiredGateIds.length > 0 || expiredNoResponseIds.length > 0) {
            broadcastLiveChange();
          }
          return deliveries[0];
        }
      } catch (e) {
        console.warn('Supabase fetch delivery by id failed, checking local storage:', e);
      }
    }

    const all = readLocalDeliveries();
    const { deliveries, expiredGateIds, expiredNoResponseIds } = applyAutoGateTimeout(all);
    if (expiredGateIds.length > 0 || expiredNoResponseIds.length > 0) {
      localStorage.setItem(DELIVERIES_STORAGE_KEY, JSON.stringify(deliveries));
      broadcastLiveChange();
    }
    return deliveries.find((d) => d.id === deliveryId) || null;
  },

  async createDelivery(payload: CreateDeliveryPayload): Promise<Delivery> {
    const { condominiumId, unitId, carrier } = payload;
    const now = new Date().toISOString();

    const [unitsList, blocksList, condsList] = await Promise.all([
      this.getUnits(condominiumId),
      this.getBlocks(condominiumId),
      this.getCondominiums(),
    ]);
    const unit = unitsList.find((u) => u.id === unitId);
    const block = unit ? blocksList.find((b) => b.id === unit.block_id) : undefined;
    const condSlug = condsList.find((c) => c.id === condominiumId)?.slug;

    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase
          .from('deliveries')
          .insert({
            condominium_id: condominiumId,
            unit_id: unitId,
            status: 'Aguardando resposta',
            carrier: carrier || 'Entrega',
            created_at: now,
            received_at: now,
          })
          .select(`
            *,
            units (
              *,
              blocks (*)
            )
          `)
          .single();

        if (data && !error) {
          await notificationService.sendDeliveryNotification(data, condSlug);
          broadcastLiveChange();
          return data;
        }
      } catch (e) {
        console.warn('Supabase create delivery failed, saving locally:', e);
      }
    }

    const newDelivery: Delivery = {
      id: `del-${Date.now()}`,
      condominium_id: condominiumId,
      unit_id: unitId,
      status: 'Aguardando resposta',
      carrier: carrier || 'Entrega',
      created_at: now,
      received_at: now,
      units: unit && block ? { ...unit, blocks: block } : undefined,
    };

    const allDeliveries = readLocalDeliveries();
    const updated = [newDelivery, ...allDeliveries].slice(0, 300);
    localStorage.setItem(DELIVERIES_STORAGE_KEY, JSON.stringify(updated));
    broadcastLiveChange();

    await notificationService.sendDeliveryNotification(newDelivery, condSlug);

    return newDelivery;
  },

  async updateDeliveryStatus(deliveryId: string, status: DeliveryStatus): Promise<Delivery | null> {
    const now = new Date().toISOString();
    const isResidentResponse =
      status === 'Morador descendo' ||
      status === 'Deixar na portaria' ||
      status === 'Morador indisponível';

    if (isSupabaseConfigured()) {
      try {
        const updateData: Record<string, string> = { status };
        if (isResidentResponse) {
          updateData.resident_responded_at = now;
        }
        if (status === 'Retirada') {
          updateData.withdrawn_at = now;
        }
        const { data, error } = await supabase
          .from('deliveries')
          .update(updateData)
          .eq('id', deliveryId)
          .select(`
            *,
            units (
              *,
              blocks (*)
            )
          `)
          .single();
        if (!error) {
          broadcastLiveChange();
          return data;
        }
      } catch (e) {
        console.warn('Supabase update status failed, updating local storage:', e);
      }
    }

    const all = readLocalDeliveries();
    let updatedItem: Delivery | null = null;
    const updated = all.map((d) => {
      if (d.id === deliveryId) {
        updatedItem = {
          ...d,
          status,
          resident_responded_at: isResidentResponse ? now : d.resident_responded_at,
          withdrawn_at: status === 'Retirada' ? now : d.withdrawn_at,
        };
        return updatedItem;
      }
      return d;
    });
    localStorage.setItem(DELIVERIES_STORAGE_KEY, JSON.stringify(updated));
    broadcastLiveChange();
    return updatedItem;
  },

  async resendDeliveryNotification(
    deliveryId: string
  ): Promise<{ delivery: Delivery | null; sent: boolean }> {
    const now = new Date().toISOString();
    let updatedDelivery: Delivery | null = null;

    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase
          .from('deliveries')
          .update({
            status: 'Aguardando resposta',
            received_at: now,
          })
          .eq('id', deliveryId)
          .select(`
            *,
            units (
              *,
              blocks (*)
            )
          `)
          .single();
        if (data && !error) {
          updatedDelivery = data;
        }
      } catch (e) {
        console.warn('Supabase resend delivery update failed, falling back locally:', e);
      }
    }

    if (!updatedDelivery) {
      const all = readLocalDeliveries();
      const next = all.map((d) => {
        if (d.id === deliveryId) {
          updatedDelivery = {
            ...d,
            status: 'Aguardando resposta',
            received_at: now,
          };
          return updatedDelivery;
        }
        return d;
      });
      localStorage.setItem(DELIVERIES_STORAGE_KEY, JSON.stringify(next));
    }

    let sent = false;
    if (updatedDelivery) {
      const conds = await this.getCondominiums();
      const condSlug = conds.find((c) => c.id === updatedDelivery?.condominium_id)?.slug;
      sent = await notificationService.sendDeliveryNotification(updatedDelivery, condSlug, true);
      broadcastLiveChange();
    }

    return { delivery: updatedDelivery, sent };
  },

  subscribeToDeliveries(onUpdate: () => void): () => void {
    let channel: BroadcastChannel | null = null;

    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        channel = new BroadcastChannel(LIVE_CHANNEL_NAME);
        channel.onmessage = () => {
          onUpdate();
        };
      } catch {
        channel = null;
      }
    }

    const handleStorage = (e: StorageEvent) => {
      if (
        e.key === DELIVERIES_STORAGE_KEY ||
        e.key === TENANTS_STORAGE_KEY ||
        e.key === ACTIVE_TENANT_STORAGE_KEY
      ) {
        onUpdate();
      }
    };
    window.addEventListener('storage', handleStorage);

    const supabaseChannel = isSupabaseConfigured()
      ? supabase
          .channel(`deliveries-live-${Math.random().toString(36).slice(2, 8)}`)
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'deliveries' },
            () => {
              onUpdate();
            }
          )
          .subscribe()
      : null;

    return () => {
      if (channel) channel.close();
      window.removeEventListener('storage', handleStorage);
      if (supabaseChannel) {
        supabase.removeChannel(supabaseChannel);
      }
    };
  },

  async addUnit(unitData: Omit<Unit, 'id' | 'created_at'>): Promise<Unit> {
    const now = new Date().toISOString();
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase.from('units').insert(unitData).select().single();
        if (data && !error) return data;
      } catch (e) {
        console.warn('Supabase add unit failed:', e);
      }
    }
    const newUnit: Unit = {
      id: `unit-${unitData.condominium_id}-${Date.now()}`,
      ...unitData,
      created_at: now,
    };
    const current = readLocalUnits();
    localStorage.setItem(UNITS_STORAGE_KEY, JSON.stringify([...current, newUnit]));
    return newUnit;
  },

  async updateUnit(
    unitId: string,
    updates: {
      block_id?: string;
      number?: string;
      resident_name?: string;
      whatsapp?: string;
    }
  ): Promise<Unit | null> {
    const cleanUpdates = {
      ...(updates.block_id !== undefined ? { block_id: updates.block_id } : {}),
      ...(updates.number !== undefined ? { number: updates.number.trim() } : {}),
      ...(updates.resident_name !== undefined
        ? { resident_name: updates.resident_name.trim() }
        : {}),
      ...(updates.whatsapp !== undefined ? { whatsapp: updates.whatsapp.trim() } : {}),
    };

    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase
          .from('units')
          .update(cleanUpdates)
          .eq('id', unitId)
          .select()
          .single();
        if (data && !error) {
          broadcastLiveChange();
          return data;
        }
      } catch (e) {
        console.warn('Supabase update unit failed, updating locally:', e);
      }
    }

    const current = readLocalUnits();
    let updatedItem: Unit | null = null;
    const updated = current.map((u) => {
      if (u.id === unitId) {
        updatedItem = { ...u, ...cleanUpdates };
        return updatedItem;
      }
      return u;
    });
    localStorage.setItem(UNITS_STORAGE_KEY, JSON.stringify(updated));
    broadcastLiveChange();
    return updatedItem;
  },

  async updateUnitsBulk(
    items: Array<{
      id: string;
      number: string;
      resident_name?: string;
      whatsapp?: string;
    }>
  ): Promise<void> {
    if (items.length === 0) return;

    if (isSupabaseConfigured()) {
      try {
        await Promise.all(
          items.map((item) =>
            supabase
              .from('units')
              .update({
                number: item.number.trim(),
                resident_name: (item.resident_name || '').trim(),
                whatsapp: (item.whatsapp || '').trim(),
              })
              .eq('id', item.id)
          )
        );
        broadcastLiveChange();
        return;
      } catch (e) {
        console.warn('Supabase bulk update units failed, updating locally:', e);
      }
    }

    const map = new Map(items.map((i) => [i.id, i]));
    const current = readLocalUnits();
    const updated = current.map((u) => {
      const edit = map.get(u.id);
      if (!edit) return u;
      return {
        ...u,
        number: edit.number.trim() || u.number,
        resident_name: (edit.resident_name || '').trim(),
        whatsapp: (edit.whatsapp || '').trim(),
      };
    });
    localStorage.setItem(UNITS_STORAGE_KEY, JSON.stringify(updated));
    broadcastLiveChange();
  },

  async removeUnit(unitId: string): Promise<void> {
    if (isSupabaseConfigured()) {
      try {
        await supabase.from('units').update({ active: false }).eq('id', unitId);
        return;
      } catch (e) {
        console.warn('Supabase remove unit failed:', e);
      }
    }
    const current = readLocalUnits();
    const updated = current.map((u) => (u.id === unitId ? { ...u, active: false } : u));
    localStorage.setItem(UNITS_STORAGE_KEY, JSON.stringify(updated));
  },

  async addBlock(blockData: Omit<Block, 'id' | 'created_at'>): Promise<Block> {
    const now = new Date().toISOString();
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase.from('blocks').insert(blockData).select().single();
        if (data && !error) return data;
      } catch (e) {
        console.warn('Supabase add block failed:', e);
      }
    }
    const newBlock: Block = {
      id: `block-${blockData.condominium_id}-${Date.now()}`,
      ...blockData,
      created_at: now,
    };
    const current = readLocalBlocks();
    localStorage.setItem(BLOCKS_STORAGE_KEY, JSON.stringify([...current, newBlock]));
    return newBlock;
  },

  async updateBlock(blockId: string, name: string): Promise<Block | null> {
    const cleanName = name.trim();
    if (!cleanName) return null;

    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase
          .from('blocks')
          .update({ name: cleanName })
          .eq('id', blockId)
          .select()
          .single();
        if (data && !error) {
          broadcastLiveChange();
          return data;
        }
      } catch (e) {
        console.warn('Supabase update block failed, updating locally:', e);
      }
    }

    const current = readLocalBlocks();
    let updatedItem: Block | null = null;
    const updated = current.map((b) => {
      if (b.id === blockId) {
        updatedItem = { ...b, name: cleanName };
        return updatedItem;
      }
      return b;
    });
    localStorage.setItem(BLOCKS_STORAGE_KEY, JSON.stringify(updated));
    broadcastLiveChange();
    return updatedItem;
  },

  getTenantPin(condominiumId?: string, condominiumPin?: string): string {
    if (condominiumPin && condominiumPin.trim().length >= 4) {
      return condominiumPin.trim();
    }
    const targetId = condominiumId || this.getActiveCondominiumId();
    const cached = localStorage.getItem(`portafacil_pin_${targetId}`);
    if (cached && cached.trim().length >= 4) return cached.trim();
    const tenants = readLocalTenants();
    const found = tenants.find((c) => c.id === targetId);
    return found?.pin || localStorage.getItem('portafacil_sindico_pin') || '1234';
  },

  async setTenantPin(condominiumId: string, pin: string): Promise<void> {
    const clean = pin.trim();
    if (clean.length < 4) return;
    localStorage.setItem(`portafacil_pin_${condominiumId}`, clean);
    if (isSupabaseConfigured()) {
      try {
        await supabase.from('condominiums').update({ pin: clean }).eq('id', condominiumId);
      } catch (e) {
        console.warn('Supabase update pin failed:', e);
      }
    }
    const tenants = readLocalTenants();
    const updated = tenants.map((c) => (c.id === condominiumId ? { ...c, pin: clean } : c));
    localStorage.setItem(TENANTS_STORAGE_KEY, JSON.stringify(updated));
  },
};
