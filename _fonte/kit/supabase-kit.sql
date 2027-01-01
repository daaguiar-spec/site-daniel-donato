-- Kit Atendimento que Fecha: compradores, pedidos da Kiwify, acessos e textos.
-- Nada aqui é acessível pela chave pública do site: só a função "kit" lê e grava.
create table public.kit_config (chave text primary key, valor text not null, atualizado_em timestamptz not null default now());
create table public.kit_conteudo (id text primary key, dados jsonb not null, anterior jsonb, atualizado_em timestamptz not null default now());
create table public.kit_compradores (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(btrim(email)) and char_length(email) between 5 and 200),
  nome text, telefone text,
  codigo text not null,
  manual_kit boolean not null default false,
  manual_google boolean not null default false,
  bloqueado boolean not null default false,
  email_enviado_em timestamptz, email_erro text,
  ultimo_acesso timestamptz,
  criado_em timestamptz not null default now()
);
create table public.kit_pedidos (
  order_id text primary key,
  comprador_id uuid references public.kit_compradores(id) on delete set null,
  item text not null check (item in ('kit','google')),
  status text not null check (status in ('pago','reembolsado','chargeback')),
  aviso_em timestamptz,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now()
);
create index kit_pedidos_comprador_idx on public.kit_pedidos (comprador_id);
create table public.kit_sessoes (
  token_hash text primary key,
  comprador_id uuid not null references public.kit_compradores(id) on delete cascade,
  criado_em timestamptz not null default now(), visto_em timestamptz not null default now()
);
create index kit_sessoes_comprador_idx on public.kit_sessoes (comprador_id);
create table public.kit_tentativas (id bigint generated always as identity primary key, chave text not null, em timestamptz not null default now());
create index kit_tentativas_idx on public.kit_tentativas (chave, em);
create table public.kit_eventos (
  id bigint generated always as identity primary key, em timestamptz not null default now(),
  tipo text, order_id text, produto_id text, produto_nome text, resultado text
);
do $$ declare t text; begin
  foreach t in array array['kit_config','kit_conteudo','kit_compradores','kit_pedidos','kit_sessoes','kit_tentativas','kit_eventos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
create table if not exists public.kit_arquivos (id text primary key, dados bytea not null, atualizado_em timestamptz not null default now());
alter table public.kit_arquivos enable row level security;
revoke all on public.kit_arquivos from anon, authenticated;
