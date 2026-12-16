-- Casota · Gestão — esquema base (Fase 1 + MVP de uso diário)
-- Regras: IDs estáveis, valores em numeric(12,2), datas em Europe/Lisbon, nada de totais guardados
-- exceto snapshots imutáveis (versões de orçamento fechadas, fechos mensais).
create schema if not exists extensions;            -- no Supabase já existe
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- Normalização de nomes (igual ao domínio): sem acentos, minúsculas, sem pontuação/travessões.
create or replace function public.normalizar(t text) returns text language sql immutable as $$
  select trim(regexp_replace(lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(t, ''))), '[^a-z0-9]+', ' ', 'g'))
$$;

-- ---------- pessoas e perfis ----------
create type perfil as enum ('socio', 'colaboradora', 'producao', 'leitura');
create table pessoa (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  email text unique,
  perfil perfil not null,
  ativo boolean not null default true,
  auth_user_id uuid unique             -- liga ao utilizador do Supabase Auth
);
create table custo_hora (
  id bigint generated always as identity primary key,
  pessoa_id uuid references pessoa(id),          -- null = valor de recurso para todos
  valor numeric(8,2) not null check (valor >= 0),
  inicio date not null,
  fim date,
  check (fim is null or fim >= inicio)
);
create table pessoa_externa (                    -- quem adianta dinheiro sem ser da equipa
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  iban text check (iban is null or replace(upper(iban), ' ', '') ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$')
);

-- ---------- clientes e projetos ----------
create table cliente (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  nif text,
  nome_norm text generated always as (public.normalizar(nome)) stored unique
);
create type tipo_projeto as enum ('cliente', 'interno', 'financiado', 'pro_bono');
create type estado_projeto as enum ('sem_orcamento', 'em_orcamento', 'adjudicado', 'em_producao', 'concluido', 'cancelado');
create table projeto (
  id text primary key,                            -- ex.: PROJ-2027-0001-MARE-ALTA (imutável)
  nome text not null,
  nome_norm text generated always as (public.normalizar(nome)) stored,
  cliente_id uuid references cliente(id),
  tipo tipo_projeto not null default 'cliente',
  estado estado_projeto not null default 'sem_orcamento',
  exercicio_origem int not null,
  criado_em timestamptz not null default now(),
  criado_por uuid references pessoa(id)
);
create unique index projeto_nome_unico on projeto (nome_norm);   -- impede «Maré-Alta» e «mare alta» em duplicado
create index projeto_nome_trgm on projeto using gin (nome_norm extensions.gin_trgm_ops);
create table projeto_alias (                     -- nomes históricos (migração da 11_LISTA_MESTRA)
  texto text primary key,
  texto_norm text generated always as (public.normalizar(texto)) stored unique,
  projeto_id text not null references projeto(id)
);
create table atividade_interna (
  id text primary key,                            -- comercial, criativo, gestao, ferias, feriado…
  nome text not null unique,
  ausencia boolean not null default false
);
create table bolsa_horas (
  atividade_id text references atividade_interna(id),
  exercicio int,
  horas numeric(8,2) not null check (horas >= 0),
  primary key (atividade_id, exercicio)
);

-- ---------- catálogo e orçamentos ----------
create table servico_catalogo (
  id bigint generated always as identity primary key,
  servico text not null,
  categoria text not null,
  fase text not null check (fase in ('Pré-produção','Produção','Pós-produção','Direitos / licenciamento')),
  tipo text not null check (tipo in ('Trabalho interno','Custo direto','Subcontratação','Direitos terceiros')),
  unidade text not null,
  preco_tabela numeric(10,2) not null default 0,
  conta_horas boolean not null default false,
  ativo boolean not null default true,
  unique (servico, fase)
);
create table orcamento (
  id text primary key,                            -- ORC-2027-0005-VIDEOCLIPE-RIO
  projeto_id text not null references projeto(id),  -- todo o orçamento pertence a um projeto (criado antes, se preciso)
  cliente_id uuid references cliente(id),
  criado_em timestamptz not null default now()
);
create type estado_versao as enum ('rascunho','finalizado','enviado','adjudicado','substituido','perdido','cancelado','adjudicacao_anulada');
create type modelo_financeiro as enum ('LEGADO','TOTAL_PROJETO_V211');
create table orcamento_versao (
  id text primary key,                            -- ORC-…-A-V02
  orcamento_id text not null references orcamento(id),
  opcao char(1) not null default 'A' check (opcao in ('A','B','C','D')),
  nome_opcao text,
  versao int not null check (versao >= 1),
  estado estado_versao not null default 'rascunho',
  tipo text not null default 'inicial' check (tipo in ('inicial','baseline','aditamento','revisao')),
  modelo modelo_financeiro not null default 'TOTAL_PROJETO_V211',
  taxa_iva numeric(5,4) not null default 0.23,
  imprevistos_pct numeric(5,4) not null default 0,
  desconto_pct numeric(5,4) not null default 0,
  custo_hora numeric(8,2) not null,               -- guardado por versão
  versao_origem text references orcamento_versao(id),
  motivo text,
  data_adjudicacao timestamptz,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references pessoa(id),
  unique (orcamento_id, opcao, versao)
);
create unique index uma_opcao_adjudicada on orcamento_versao (orcamento_id) where estado = 'adjudicado';
create table orcamento_linha (
  id bigint generated always as identity primary key,
  versao_id text not null references orcamento_versao(id) on delete cascade,
  ordem int not null,
  servico_id bigint references servico_catalogo(id),
  servico text not null,
  papel text,
  categoria text,
  fase text not null,
  tipo text not null,
  unidade text,
  equipa numeric(8,2) not null default 1,
  quantidade numeric(10,2) not null default 1,
  preco_tabela numeric(10,2),
  preco_aplicado numeric(10,2) not null,
  custo_ext_unit numeric(10,2),
  horas_pessoa numeric(10,2) not null default 0,
  incluir boolean not null default true
);
-- versões fechadas são imutáveis: só rascunhos aceitam alterações às linhas
create or replace function bloquear_versao_fechada() returns trigger language plpgsql as $$
declare e estado_versao;
begin
  select estado into e from orcamento_versao where id = coalesce(new.versao_id, old.versao_id);
  if e <> 'rascunho' then raise exception 'A versão % está fechada (%). Cria uma revisão para alterar.', coalesce(new.versao_id, old.versao_id), e; end if;
  return coalesce(new, old);
end $$;
create trigger linha_so_em_rascunho before insert or update or delete on orcamento_linha
  for each row execute function bloquear_versao_fechada();

-- ---------- horas ----------
create table registo_horas (
  id bigint generated always as identity primary key,
  pessoa_id uuid not null references pessoa(id),
  data date not null,
  horas numeric(5,2) not null check (horas > 0 and horas <= 24),
  projeto_id text references projeto(id),
  atividade_id text references atividade_interna(id),
  fase text check (fase in ('Pré-produção','Produção','Pós-produção')),
  tarefa text,
  origem text not null default 'app',             -- app | migracao_2026
  atualizado_em timestamptz not null default now(),
  check ((projeto_id is null) <> (atividade_id is null))   -- ou projeto, ou atividade interna, nunca texto livre
);
-- um bloco por pessoa/dia/projeto/fase: registar de novo soma ao bloco existente
create unique index um_bloco_por_dia on registo_horas (pessoa_id, data, coalesce(projeto_id, atividade_id), coalesce(fase, '-'));
create table movimento_banco (                    -- pagamentos de horas acima do limite e acertos (nunca horas negativas)
  id bigint generated always as identity primary key,
  pessoa_id uuid not null references pessoa(id),
  data date not null,
  horas numeric(6,2) not null,
  tipo text not null check (tipo in ('pagamento','acerto')),
  fecho_id bigint
);
create table horas_oferecidas (
  id bigint generated always as identity primary key,
  projeto_id text not null references projeto(id),
  pessoa_id uuid references pessoa(id),
  horas numeric(6,2) not null check (horas > 0),
  motivo text
);
create table fecho_mensal (                       -- snapshot do fecho; não entra no resumo financeiro
  id bigint generated always as identity primary key,
  pessoa_id uuid not null references pessoa(id),
  mes date not null,                              -- primeiro dia do mês
  extra_semanal numeric(6,2) not null,
  horas_fim_semana numeric(6,2) not null,
  banco_antes numeric(7,2) not null,
  horas_pagas numeric(6,2) not null default 0,
  valor_hora_pago numeric(6,2) not null,
  valor_hora_fds numeric(6,2) not null,
  total_a_pagar numeric(10,2) not null,
  fechado_em timestamptz not null default now(),
  unique (pessoa_id, mes)
);

-- ---------- despesas ----------
create table fornecedor (id uuid primary key default gen_random_uuid(), nome text not null, nif text);
create type tipo_pagamento as enum ('pago_pela_casota','por_pagar','adiantamento','suportado_por_socio');
create table pagamentos_socios_nome (exercicio int primary key, nome text not null);   -- PAÇO em 2026; não é projeto
create table despesa (
  id text primary key,                            -- D-2027-0001
  data date not null,
  fornecedor_id uuid references fornecedor(id),
  fornecedor_texto text,
  descricao text not null,
  total numeric(12,2) not null check (total >= 0),
  regime_iva text not null,
  custo_liquido numeric(12,2) not null,
  categoria text not null,
  tratamento text not null default 'corrente' check (tratamento in ('corrente','investimento')),
  anos_amortizacao int check (anos_amortizacao between 1 and 20),
  tipo tipo_pagamento not null,
  pago_por_pessoa uuid references pessoa(id),
  pago_por_externo uuid references pessoa_externa(id),
  projeto_id text references projeto(id),         -- null + não-sócio = despesa geral
  rubrica_linha_id bigint references orcamento_linha(id),
  scan_bizdocs boolean not null default false,
  reembolsado_em date,
  pago_em date,
  criado_por uuid references pessoa(id),
  criado_em timestamptz not null default now(),
  check (tratamento = 'corrente' or anos_amortizacao is not null),
  check (tipo <> 'suportado_por_socio' or projeto_id is null),          -- pagamentos de sócios não são projeto
  check (tipo <> 'adiantamento' or pago_por_pessoa is not null or pago_por_externo is not null)
);
create table ativo (
  id text primary key,
  despesa_id text unique references despesa(id),
  descricao text not null,
  valor numeric(12,2) not null,
  vida_anos numeric(4,1) not null,
  inicio date not null,
  acumulada_toc_inicial numeric(12,2),            -- depreciação acumulada confirmada (ex.: 31/12/2025)
  suportado_por_socio boolean not null default false
);
create table amortizacao_confirmada (ativo_id text references ativo(id), exercicio int, valor numeric(12,2) not null, primary key (ativo_id, exercicio));

-- ---------- produção ----------
create table marco (id bigint generated always as identity primary key, projeto_id text not null references projeto(id), nome text not null, tipo text, inicio timestamptz not null, feito boolean not null default false, google_event_id text);
create table tarefa (id bigint generated always as identity primary key, projeto_id text not null references projeto(id), seccao text not null, titulo text not null, feita boolean not null default false, responsavel uuid references pessoa(id), prazo date);
create table nota (id bigint generated always as identity primary key, projeto_id text not null references projeto(id), autor uuid references pessoa(id), texto text not null, criado_em timestamptz not null default now());
create table anexo (id bigint generated always as identity primary key, projeto_id text not null references projeto(id), nome text not null, caminho text not null, tipo_mime text, criado_por uuid references pessoa(id), criado_em timestamptz not null default now());

-- ---------- configuração e auditoria ----------
create table parametro (exercicio int, chave text, valor jsonb not null, primary key (exercicio, chave));
-- ex.: (2027,'horas_semana',35) (2027,'limite_banco',21) (2027,'valor_hora_acima_limite',5) (2027,'valor_hora_fds',10) (2026,'derrama',0.015)
create table auditoria (
  id bigint generated always as identity primary key,
  tabela text not null, registo text not null, acao text not null,
  antes jsonb, depois jsonb, quem uuid, quando timestamptz not null default now(), motivo text
);
