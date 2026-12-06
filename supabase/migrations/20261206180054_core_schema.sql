-- DB Barbearia — 01: estrutura principal
-- Fuso de referência de todas as regras de agenda: America/Sao_Paulo.
-- Valores monetários em centavos (integer) para evitar erros de arredondamento.

create extension if not exists btree_gist with schema extensions;
create extension if not exists unaccent with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
create type public.appointment_status as enum ('pendente', 'confirmado', 'concluido', 'cancelado', 'nao_compareceu');
create type public.appointment_source as enum ('online', 'manual');
create type public.transaction_type as enum ('receita', 'despesa');
create type public.transaction_status as enum ('pendente', 'pago');
create type public.transaction_source as enum ('manual', 'atendimento', 'venda_produto');
create type public.movement_type as enum ('entrada', 'saida', 'venda', 'ajuste');
create type public.exception_kind as enum ('fechado', 'horario_especial');

-- ---------------------------------------------------------------------------
-- Acesso: perfis e autorização do primeiro acesso
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  role text not null default 'owner' check (role in ('owner')), -- preparado para novos papéis no futuro
  active boolean not null default true,
  password_set boolean not null default false,
  created_at timestamptz not null default now()
);
comment on table public.profiles is 'Usuários com acesso ao painel. Nesta versão, apenas o proprietário.';

-- E-mail autorizado a se tornar proprietário no primeiro acesso (fora da API pública).
create table private.bootstrap (
  id smallint primary key default 1 check (id = 1),
  owner_email text
);
insert into private.bootstrap (id, owner_email) values (1, null);

-- ---------------------------------------------------------------------------
-- Barbearia e conteúdo do site
-- ---------------------------------------------------------------------------
create table public.barbershop_settings (
  id smallint primary key default 1 check (id = 1),
  name text not null,
  description text,
  slogan text,
  positioning text,
  about_title text,
  about_text text,
  whatsapp text,               -- somente dígitos, com DDI (ex.: 5513981368024)
  instagram text,              -- sem @
  email text,
  address_line text,
  city text,
  state text,
  country text,
  hero_title text,
  hero_subtitle text,
  hero_image_path text,
  logo_path text,
  -- agendamento
  booking_enabled boolean not null default false,
  min_advance_minutes integer check (min_advance_minutes >= 0),
  max_advance_days integer check (max_advance_days between 1 and 365),
  slot_interval_minutes integer check (slot_interval_minutes between 5 and 240),
  buffer_minutes integer not null default 0 check (buffer_minutes between 0 and 240),
  max_open_per_phone integer check (max_open_per_phone between 1 and 20),
  cancellation_policy text,
  privacy_contact text,
  timezone text not null default 'America/Sao_Paulo',
  updated_at timestamptz not null default now()
);

create table public.site_highlights (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 80),
  description text check (char_length(description) <= 300),
  sort_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.gallery_images (
  id uuid primary key default gen_random_uuid(),
  image_path text not null,
  caption text check (char_length(caption) <= 140),
  sort_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.testimonials (
  id uuid primary key default gen_random_uuid(),
  author_name text not null check (char_length(author_name) between 2 and 80),
  content text not null check (char_length(content) between 5 and 600),
  authorized boolean not null default false,   -- autorização do cliente para publicar
  published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint testimonials_publish_requires_authorization check (not published or authorized)
);

-- ---------------------------------------------------------------------------
-- Profissionais e serviços
-- ---------------------------------------------------------------------------
create table public.professionals (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  bio text check (char_length(bio) <= 600),
  photo_path text,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.service_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 60),
  sort_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.service_categories (id) on delete set null,
  name text not null check (char_length(name) between 2 and 80),
  description text check (char_length(description) <= 500),
  price_cents integer not null check (price_cents >= 0),
  duration_minutes integer not null check (duration_minutes between 5 and 480),
  image_path text,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index services_active_order_idx on public.services (active, sort_order);

-- ---------------------------------------------------------------------------
-- Funcionamento, exceções e bloqueios
-- ---------------------------------------------------------------------------
create table public.business_hours (
  weekday smallint primary key check (weekday between 0 and 6), -- 0 = domingo
  is_open boolean not null default false,
  opens_at time,
  closes_at time,
  constraint business_hours_valid check (not is_open or (opens_at is not null and closes_at is not null and closes_at > opens_at))
);
-- Os 7 dias começam fechados e sem horário: o proprietário define.
insert into public.business_hours (weekday) select generate_series(0, 6);

create table public.business_hour_breaks (
  id uuid primary key default gen_random_uuid(),
  weekday smallint not null references public.business_hours (weekday) on delete cascade,
  starts_at time not null,
  ends_at time not null,
  label text check (char_length(label) <= 60),
  constraint breaks_valid check (ends_at > starts_at)
);

create table public.schedule_exceptions (
  id uuid primary key default gen_random_uuid(),
  date date not null unique,
  kind public.exception_kind not null,
  opens_at time,
  closes_at time,
  label text check (char_length(label) <= 80), -- ex.: feriado, folga
  created_at timestamptz not null default now(),
  constraint exception_hours_valid check (kind = 'fechado' or (opens_at is not null and closes_at is not null and closes_at > opens_at))
);

create table public.blocked_times (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid references public.professionals (id) on delete cascade, -- nulo = todos
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text check (char_length(reason) <= 140),
  created_at timestamptz not null default now(),
  constraint blocked_valid check (ends_at > starts_at)
);
create index blocked_times_range_idx on public.blocked_times using gist (tstzrange(starts_at, ends_at, '[)'));

-- ---------------------------------------------------------------------------
-- Clientes e agendamentos
-- ---------------------------------------------------------------------------
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 2 and 100),
  phone text not null check (phone ~ '^[0-9]{10,13}$'), -- sem restrição de unicidade (decisão do proprietário)
  email text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  notes text check (char_length(notes) <= 1000),
  consent_at timestamptz,
  anonymized_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index customers_phone_idx on public.customers (phone);
create index customers_name_idx on public.customers (lower(full_name));

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id) on delete restrict,
  service_id uuid not null references public.services (id) on delete restrict,
  professional_id uuid not null references public.professionals (id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  occupied_until timestamptz not null, -- fim + intervalo entre atendimentos
  status public.appointment_status not null default 'pendente',
  source public.appointment_source not null default 'manual',
  service_name text not null,
  price_cents integer not null check (price_cents >= 0),
  notes text check (char_length(notes) <= 1000),
  cancel_reason text check (char_length(cancel_reason) <= 300),
  confirmed_at timestamptz,
  completed_at timestamptz,
  canceled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint appointment_times_valid check (ends_at > starts_at and occupied_until >= ends_at),
  -- Garantia final contra conflito: nenhum par de agendamentos ativos do mesmo
  -- profissional pode se sobrepor, mesmo com requisições simultâneas.
  constraint appointments_no_overlap exclude using gist (
    professional_id with =,
    tstzrange(starts_at, occupied_until, '[)') with &&
  ) where (status in ('pendente', 'confirmado', 'concluido'))
);
create index appointments_starts_idx on public.appointments (starts_at);
create index appointments_customer_idx on public.appointments (customer_id);
create index appointments_status_idx on public.appointments (status);

-- ---------------------------------------------------------------------------
-- Financeiro
-- ---------------------------------------------------------------------------
create table public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 40),
  active boolean not null default true,
  sort_order integer not null default 0
);

create table public.financial_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 60),
  type public.transaction_type not null,
  system_key text unique, -- categorias usadas automaticamente pelo sistema
  active boolean not null default true,
  sort_order integer not null default 0,
  unique (name, type)
);

create table public.financial_transactions (
  id uuid primary key default gen_random_uuid(),
  type public.transaction_type not null,
  category_id uuid not null references public.financial_categories (id) on delete restrict,
  description text not null check (char_length(description) between 2 and 200),
  amount_cents integer not null check (amount_cents > 0),
  due_date date not null,
  status public.transaction_status not null default 'pendente',
  paid_at timestamptz,
  payment_method_id uuid references public.payment_methods (id) on delete set null,
  notes text check (char_length(notes) <= 1000),
  source public.transaction_source not null default 'manual',
  source_id uuid, -- pagamento de atendimento ou movimentação de venda
  deleted_at timestamptz, -- exclusão lógica, para manter histórico auditável
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint paid_requires_date check (status = 'pendente' or paid_at is not null),
  constraint source_requires_id check (source = 'manual' or source_id is not null)
);
-- Impede receita duplicada para o mesmo pagamento ou venda.
create unique index financial_transactions_source_uidx on public.financial_transactions (source, source_id) where source_id is not null;
create index financial_transactions_paid_idx on public.financial_transactions (paid_at) where deleted_at is null;
create index financial_transactions_due_idx on public.financial_transactions (due_date) where deleted_at is null;

create table public.appointment_payments (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments (id) on delete restrict,
  amount_cents integer not null check (amount_cents > 0),
  payment_method_id uuid references public.payment_methods (id) on delete set null,
  paid_at timestamptz not null default now(),
  notes text check (char_length(notes) <= 300),
  created_at timestamptz not null default now()
);
create index appointment_payments_appointment_idx on public.appointment_payments (appointment_id);

create table public.cash_closings (
  id uuid primary key default gen_random_uuid(),
  date date not null unique,
  received_cents integer not null,
  expenses_paid_cents integer not null,
  balance_cents integer not null,
  by_method jsonb not null default '[]'::jsonb,
  notes text check (char_length(notes) <= 500),
  closed_at timestamptz not null default now(),
  closed_by uuid references auth.users (id) on delete set null
);

-- ---------------------------------------------------------------------------
-- Produtos e estoque
-- ---------------------------------------------------------------------------
create table public.product_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 60),
  created_at timestamptz not null default now()
);

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 100),
  phone text,
  email text,
  notes text check (char_length(notes) <= 500),
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 100),
  category_id uuid references public.product_categories (id) on delete set null,
  supplier_id uuid references public.suppliers (id) on delete set null,
  sku text,
  quantity integer not null default 0 check (quantity >= 0),
  min_quantity integer not null default 0 check (min_quantity >= 0),
  cost_cents integer not null default 0 check (cost_cents >= 0),
  price_cents integer check (price_cents >= 0),
  for_sale boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete restrict,
  type public.movement_type not null,
  quantity integer not null check (quantity <> 0), -- negativo apenas em ajuste
  unit_cost_cents integer check (unit_cost_cents >= 0),
  unit_price_cents integer check (unit_price_cents >= 0),
  reason text check (char_length(reason) <= 200),
  customer_id uuid references public.customers (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint movement_sign check (type = 'ajuste' or quantity > 0)
);
create index inventory_movements_product_idx on public.inventory_movements (product_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Registro de ações (sem dados pessoais: só tabela, operação e identificador)
-- ---------------------------------------------------------------------------
create table public.audit_log (
  id bigint generated always as identity primary key,
  actor uuid,
  action text not null,
  entity text not null,
  entity_id text,
  changed_fields text[],
  created_at timestamptz not null default now()
);
create index audit_log_created_idx on public.audit_log (created_at desc);
