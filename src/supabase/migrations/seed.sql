-- Seed data for "Residencial Jardim das Flores"
-- 8 blocks (A to H) with 16 apartments per block (01-04, 11-14, 21-24, 31-34) = 128 total

-- 1. Insert Condominium
insert into public.condominiums (id, slug, name, pin, blocks_count, units_per_block)
values (
  'd3b07384-d113-4ec2-a799-967a99f18730',
  'jardim-das-flores',
  'Residencial Jardim das Flores',
  '1234',
  8,
  16
)
on conflict (id) do update set
  slug = excluded.slug,
  pin = excluded.pin,
  blocks_count = excluded.blocks_count,
  units_per_block = excluded.units_per_block;

-- 2. Insert Blocks (A to H)
insert into public.blocks (id, condominium_id, name, active)
values 
  ('11111111-1111-1111-1111-111111111101', 'd3b07384-d113-4ec2-a799-967a99f18730', 'A', true),
  ('11111111-1111-1111-1111-111111111102', 'd3b07384-d113-4ec2-a799-967a99f18730', 'B', true),
  ('11111111-1111-1111-1111-111111111103', 'd3b07384-d113-4ec2-a799-967a99f18730', 'C', true),
  ('11111111-1111-1111-1111-111111111104', 'd3b07384-d113-4ec2-a799-967a99f18730', 'D', true),
  ('11111111-1111-1111-1111-111111111105', 'd3b07384-d113-4ec2-a799-967a99f18730', 'E', true),
  ('11111111-1111-1111-1111-111111111106', 'd3b07384-d113-4ec2-a799-967a99f18730', 'F', true),
  ('11111111-1111-1111-1111-111111111107', 'd3b07384-d113-4ec2-a799-967a99f18730', 'G', true),
  ('11111111-1111-1111-1111-111111111108', 'd3b07384-d113-4ec2-a799-967a99f18730', 'H', true)
on conflict (id) do nothing;

-- 3. Insert all 128 Units (16 per block: 01-04, 11-14, 21-24, 31-34)
insert into public.units (condominium_id, block_id, number, resident_name, active)
select
  'd3b07384-d113-4ec2-a799-967a99f18730',
  b.id,
  u.num,
  'Morador ' || b.name || '-' || u.num,
  true
from public.blocks b
cross join (
  values
    ('01'), ('02'), ('03'), ('04'),
    ('11'), ('12'), ('13'), ('14'),
    ('21'), ('22'), ('23'), ('24'),
    ('31'), ('32'), ('33'), ('34')
) as u(num)
where b.condominium_id = 'd3b07384-d113-4ec2-a799-967a99f18730';
