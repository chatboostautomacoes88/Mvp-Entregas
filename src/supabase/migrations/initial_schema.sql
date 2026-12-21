-- Create tables for PortaFácil Entregas

-- Condominiums
create table if not exists public.condominiums (
  id uuid default gen_random_uuid() primary key,
  slug text unique,
  name text not null,
  pin text default '1234',
  blocks_count integer default 8,
  units_per_block integer default 16,
  plan_tier text default 'Profissional',
  plan_status text default 'ativo',
  plan_price numeric(10,2) default 199.00,
  plan_expires_at date,
  contact_phone text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Safe migrations for existing condominiums tables
alter table public.condominiums add column if not exists plan_tier text default 'Profissional';
alter table public.condominiums add column if not exists plan_status text default 'ativo';
alter table public.condominiums add column if not exists plan_price numeric(10,2) default 199.00;
alter table public.condominiums add column if not exists plan_expires_at date;
alter table public.condominiums add column if not exists contact_phone text;

-- Blocks
create table if not exists public.blocks (
  id uuid default gen_random_uuid() primary key,
  condominium_id uuid references public.condominiums(id) on delete cascade not null,
  name text not null,
  active boolean default true,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Units
create table if not exists public.units (
  id uuid default gen_random_uuid() primary key,
  condominium_id uuid references public.condominiums(id) on delete cascade not null,
  block_id uuid references public.blocks(id) on delete cascade not null,
  number text not null,
  resident_name text,
  whatsapp text,
  active boolean default true,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Deliveries
create table if not exists public.deliveries (
  id uuid default gen_random_uuid() primary key,
  condominium_id uuid references public.condominiums(id) on delete cascade not null,
  unit_id uuid references public.units(id) on delete cascade not null,
  status text not null default 'Aguardando resposta',
  carrier text default 'Entrega',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  received_at timestamp with time zone,
  resident_responded_at timestamp with time zone,
  withdrawn_at timestamp with time zone,
  created_by uuid references auth.users(id)
);

-- RLS
alter table public.condominiums enable row level security;
alter table public.blocks enable row level security;
alter table public.units enable row level security;
alter table public.deliveries enable row level security;

-- Policies for Kiosk / Portaria / Resident MVP flow
-- Note: For production with individual logins, restrict policies using auth.uid() and tenant membership.
create policy "Allow public access to condominiums"
  on public.condominiums for all using (true) with check (true);

create policy "Allow public access to blocks"
  on public.blocks for all using (true) with check (true);

create policy "Allow public access to units"
  on public.units for all using (true) with check (true);

create policy "Allow public access to deliveries"
  on public.deliveries for all using (true) with check (true);

-- Enable Realtime on deliveries for instant live updates across Totem, Portaria and Resident screens
alter publication supabase_realtime add table public.deliveries;
