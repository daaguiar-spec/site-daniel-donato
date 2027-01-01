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

-- Loja de soluções
create table public.kit_produtos (
  id text primary key check (id ~ '^[a-z0-9-]{2,40}$' and id <> 'kit'),
  nome text not null, curta text not null default '', descricao text not null default '',
  itens jsonb not null default '[]', para_quem text not null default '', como_usar text not null default '',
  preco integer not null default 0 check (preco >= 0), link_compra text, kiwify_id text unique,
  capa_titulo text not null default '', capa_cor text not null default 'am' check (capa_cor in ('am','pr','br')), capa_icone text not null default 'livro',
  status text not null default 'rascunho' check (status in ('rascunho','em_breve','no_ar')), ordem integer not null default 100,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now()
);
create table public.kit_intencoes (
  id text primary key, segredo_hash text not null,
  produto text not null references public.kit_produtos(id) on delete cascade,
  comprador_id uuid references public.kit_compradores(id) on delete cascade,
  criado_em timestamptz not null default now(), usado_em timestamptz
);
create index kit_intencoes_comprador_idx on public.kit_intencoes (comprador_id);
create index kit_intencoes_produto_idx on public.kit_intencoes (produto);
alter table public.kit_produtos enable row level security;
alter table public.kit_intencoes enable row level security;
revoke all on public.kit_produtos, public.kit_intencoes from anon, authenticated;
alter table public.kit_pedidos drop constraint kit_pedidos_item_check;
alter table public.kit_pedidos drop constraint kit_pedidos_pkey;
alter table public.kit_pedidos add primary key (order_id, item);
insert into public.kit_produtos (id, nome, curta, descricao, itens, para_quem, como_usar, preco, capa_titulo, capa_cor, capa_icone, status, ordem) values
('google','Google 5 Estrelas + Reclamação sem Crise','Peça avaliações do jeito certo e responda reclamações com calma.','Peça avaliações de maneira adequada, fortaleça a reputação da empresa e responda reclamações públicas com profissionalismo.','["Mensagens para pedir avaliação, no WhatsApp e no balcão","Cuidados para receber avaliações verdadeiras","Respostas para quem deu 5 estrelas","Respostas para avaliações ruins, sem discutir em público","Uma reclamação em 5 etapas, do primeiro contato ao acompanhamento","Checklist do mês para cuidar da reputação"]','Empresas que recebem avaliações no Google e querem responder bem a todas.','Abre dentro desta página, na hora. Copie a resposta e cole no Google ou no WhatsApp.',2700,'Google 5 Estrelas','am','estrela','em_breve',10),
('cliente-sumiu','Cliente Sumiu? Recupere a Venda!','50 mensagens para retomar conversas paradas.','50 mensagens prontas para recuperar oportunidades comerciais.','["Cliente pediu orçamento e sumiu","Cliente disse que iria pensar","Cliente visualizou e não respondeu","Cliente achou caro","Cliente antigo que não compra mais","Cliente interessado que não fechou"]','Quem manda orçamento pelo WhatsApp e fica sem resposta.','Escolha a situação, ajuste uma frase e envie para três clientes por dia.',2700,'Cliente Sumiu?','pr','recuperacao','rascunho',20),
('manual-funcionarios','Manual de Atendimento para Funcionários','Pronto para entregar a quem atende na sua empresa.','Um manual prático para empresários entregarem diretamente aos funcionários.','["Como receber clientes","Como abordar","Como identificar o que o cliente precisa","Como apresentar soluções","Como lidar com reclamações","Comportamentos que devem ser evitados","Padrões de excelência no atendimento"]','Donos e gestores que querem a equipe inteira atendendo do mesmo jeito.','Entregue no primeiro dia de trabalho e releia uma parte por semana com a equipe.',4700,'Manual de Atendimento','br','livro','rascunho',30),
('100-frases','100 Frases que Encantam Clientes','O que dizer da recepção à despedida.','Um banco de frases prontas para melhorar a comunicação com clientes.','["Recepção","Primeiro contato","Demonstração de interesse","Pós-venda","Agradecimento","Despedida","Reclamações","Fidelização"]','Quem atende no balcão, no telefone ou no WhatsApp.','Escolha uma frase por dia e treine em voz alta com a equipe.',2700,'100 Frases que Encantam','pr','aspas','rascunho',40),
('pos-venda','Kit de Pós-Venda que Fideliza','Mensagens, pesquisa e calendário de 30 dias.','Ferramentas prontas para manter o relacionamento depois da venda.','["30 mensagens de pós-venda","Roteiro de contato após a compra","Modelo de pesquisa de satisfação","Mensagens para estimular recompra","Modelo de acompanhamento","Calendário de relacionamento de 30 dias"]','Empresas que vendem bem, mas falam pouco com o cliente depois.','Siga o calendário com os clientes que compraram nesta semana.',3700,'Pós-Venda que Fideliza','am','coracao','rascunho',50),
('30-dinamicas','30 Dinâmicas para Treinar sua Equipe','Atividades com objetivo, tempo e passo a passo.','Dinâmicas práticas para empresários e gestores desenvolverem suas equipes.','["30 dinâmicas com objetivo, duração, materiais e passo a passo","Exercícios de empatia","Atividades de percepção do cliente","Exercícios de comunicação","Resolução de problemas","Trabalho em equipe"]','Gestores que querem treinar a equipe sem parar a empresa.','Faça uma dinâmica por semana, na reunião da equipe.',4700,'30 Dinâmicas de Equipe','br','equipe','rascunho',60);

-- acesso de revisão: vê a loja inteira e testa a compra sem pagar (só para quem tem teste = true)
alter table public.kit_compradores add column if not exists teste boolean not null default false;
