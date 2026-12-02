-- JORNADA ATENDER BEM 2027 (Visite Ceará) — cadastros de interesse (danieldonato.com.br/ceara2027)
-- Rode UMA vez no Supabase: SQL Editor → New query → colar tudo → Run.
-- Segurança: o público (chave pública do site) só consegue ENVIAR um cadastro.
-- Ler e apagar fica restrito a quem entra pelo login do painel (mesmo login das Propostas).

create table if not exists public.jornada_cadastros (
  id uuid primary key default gen_random_uuid(),
  criado_em timestamptz not null default now(),
  nome text not null check (char_length(nome) between 2 and 120),
  whatsapp text not null check (whatsapp ~ '^[0-9]{10,11}$'),
  consentimento boolean not null check (consentimento),
  dispositivo text check (dispositivo is null or char_length(dispositivo) <= 20)
);
create index if not exists jornada_cadastros_criado_em_idx on public.jornada_cadastros (criado_em);

alter table public.jornada_cadastros enable row level security;
drop policy if exists "jornada envia" on public.jornada_cadastros;
drop policy if exists "jornada admin le" on public.jornada_cadastros;
drop policy if exists "jornada admin apaga" on public.jornada_cadastros;
create policy "jornada envia" on public.jornada_cadastros for insert to anon, authenticated with check (consentimento);
create policy "jornada admin le" on public.jornada_cadastros for select to authenticated using (true);
create policy "jornada admin apaga" on public.jornada_cadastros for delete to authenticated using (true);
grant insert on public.jornada_cadastros to anon, authenticated;
grant select, delete on public.jornada_cadastros to authenticated;
