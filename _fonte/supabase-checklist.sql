-- =============================================================
--  Checklist Cliente Feliz — estatísticas das páginas de venda e da amostra grátis
--  Rodar UMA vez no SQL Editor do Supabase (mesmo projeto do site).
--  Registra de forma ANÔNIMA: visitas, cliques em comprar, respostas da amostra e testes concluídos.
--  Não guarda nome, e-mail, telefone nem IP.
-- =============================================================

create table if not exists public.checklist_eventos (
  id          bigint generated always as identity primary key,
  criado_em   timestamptz not null default now(),
  tipo        text not null check (tipo in ('visita','pergunta','teste','clique_compra')),
  pagina      text,
  origem      text,
  campanha    text,
  dispositivo text,
  visitante   text,
  botao       text,
  numero      int,
  nota        int,
  detalhe     jsonb
);
create index if not exists checklist_eventos_criado_em_idx on public.checklist_eventos (criado_em);

alter table public.checklist_eventos enable row level security;

drop policy if exists "checklist registra" on public.checklist_eventos;
drop policy if exists "checklist admin le" on public.checklist_eventos;

create policy "checklist registra" on public.checklist_eventos for insert to anon, authenticated
  with check (
    char_length(coalesce(pagina,''))      <= 120 and
    char_length(coalesce(origem,''))      <= 60  and
    char_length(coalesce(campanha,''))    <= 80  and
    char_length(coalesce(dispositivo,'')) <= 20  and
    char_length(coalesce(visitante,''))   <= 64  and
    char_length(coalesce(botao,''))       <= 30  and
    coalesce(numero,0) between 0 and 10 and
    coalesce(nota,0) between 0 and 100 and
    (detalhe is null or char_length(detalhe::text) <= 300)
  );
create policy "checklist admin le" on public.checklist_eventos for select to authenticated using (true);

grant insert on public.checklist_eventos to anon, authenticated;
grant select on public.checklist_eventos to authenticated;

create or replace function public.checklist_estatisticas(dias int default 30)
returns jsonb
language sql stable security invoker
set search_path = public
as $$
  with e as (
    select * from public.checklist_eventos
    where criado_em >= (date_trunc('day', now() at time zone 'America/Sao_Paulo') - make_interval(days => greatest(dias,1) - 1)) at time zone 'America/Sao_Paulo'
  ),
  v as (select * from e where tipo = 'visita'),
  c as (select * from e where tipo = 'clique_compra'),
  t as (select * from e where tipo = 'teste')
  select jsonb_build_object(
    'visitas',     (select count(*) from v),
    'visitantes',  (select count(distinct visitante) from v),
    'cliques',     (select count(*) from c),
    'clicaram',    (select count(distinct visitante) from c),
    'testes',      (select count(*) from t),
    'por_dia', coalesce((select jsonb_agg(jsonb_build_object('dia', d, 'visitas', n, 'cliques', k) order by d)
                from (select to_char(criado_em at time zone 'America/Sao_Paulo', 'YYYY-MM-DD') d,
                             count(*) filter (where tipo='visita') n,
                             count(*) filter (where tipo='clique_compra') k
                      from e group by 1) x), '[]'::jsonb),
    'paginas', coalesce((select jsonb_agg(jsonb_build_object('pagina', pagina, 'n', n, 'u', u, 'k', k) order by n desc)
                from (select p.pagina, p.n, p.u,
                             (select count(distinct visitante) from c where c.pagina = p.pagina) k
                      from (select pagina, count(*) n, count(distinct visitante) u from v group by 1) p) x), '[]'::jsonb),
    'botoes', coalesce((select jsonb_agg(jsonb_build_object('botao', b, 'n', n) order by n desc)
                from (select coalesce(pagina,'') || ' · ' || coalesce(botao,'') b, count(*) n from c group by 1) x), '[]'::jsonb),
    'origens', coalesce((select jsonb_agg(jsonb_build_object('origem', origem, 'n', n) order by n desc)
                from (select origem, count(*) n from v where origem is not null group by 1) x), '[]'::jsonb),
    'campanhas', coalesce((select jsonb_agg(jsonb_build_object('campanha', campanha, 'n', n) order by n desc)
                from (select campanha, count(*) n from v where campanha is not null group by 1) x), '[]'::jsonb),
    'dispositivos', coalesce((select jsonb_agg(jsonb_build_object('dispositivo', dispositivo, 'n', n) order by n desc)
                from (select dispositivo, count(*) n from v where dispositivo is not null group by 1) x), '[]'::jsonb),
    'funil', jsonb_build_object(
       'abriram',    (select count(distinct visitante) from v where pagina like '/amostra%'),
       'p1', (select count(distinct visitante) from e where tipo='pergunta' and numero=1),
       'p2', (select count(distinct visitante) from e where tipo='pergunta' and numero=2),
       'p3', (select count(distinct visitante) from e where tipo='pergunta' and numero=3),
       'p4', (select count(distinct visitante) from e where tipo='pergunta' and numero=4),
       'p5', (select count(distinct visitante) from e where tipo='pergunta' and numero=5),
       'concluiram', (select count(distinct visitante) from t),
       'clicaram',   (select count(distinct visitante) from c where pagina like '/amostra%')
    ),
    'notas', coalesce((select jsonb_agg(jsonb_build_object('nota', nota, 'n', n) order by nota)
                from (select nota, count(*) n from t group by 1) x), '[]'::jsonb),
    'nao', coalesce((select jsonb_agg(jsonb_build_object('numero', k, 'n', n) order by k)
                from (select k, count(*) filter (where (t.detalhe->'r'->>(k-1))::int = 0) n
                      from t cross join generate_series(1,5) k group by k) x), '[]'::jsonb)
  );
$$;

revoke execute on function public.checklist_estatisticas(int) from public, anon;
grant execute on function public.checklist_estatisticas(int) to authenticated;
