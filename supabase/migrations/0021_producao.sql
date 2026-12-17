-- 0021 · Produção: depois da adjudicação, tudo o que é preciso para fazer o projeto.
-- Calendário, tarefas e entregas, equipa, locais, call sheets, shotlist, casting, documentos e fotos.
-- Toda a equipa de produção (sócios, colaboradora e perfil «produção») vê e edita.

create or replace function public.e_producao() returns boolean language sql stable as $$
  select coalesce(public.perfil_atual() in ('socio', 'colaboradora', 'producao'), false)
$$;

alter table projeto add column if not exists drive_url text;
alter table projeto add column if not exists producao_notas text;

-- calendário (marcos) e tarefas já existiam na base: completam-se
alter table marco add column if not exists fim timestamptz;
alter table marco add column if not exists dia_inteiro boolean not null default true;
alter table marco add column if not exists local text;
alter table marco add column if not exists notas text;
alter table tarefa add column if not exists notas text;
alter table tarefa add column if not exists ordem int not null default 0;
alter table tarefa add column if not exists criado_em timestamptz not null default now();
alter table anexo add column if not exists url text;              -- ligação (Drive, WeTransfer, …) em vez de ficheiro
alter table anexo alter column caminho drop not null;

create table if not exists projeto_equipa (
  id bigint generated always as identity primary key,
  projeto_id text not null references projeto(id) on delete cascade,
  pessoa_id uuid references pessoa(id),
  nome text not null,
  funcao text,
  telefone text,
  email text,
  ordem int not null default 0
);

create table if not exists local_producao (
  id bigint generated always as identity primary key,
  projeto_id text not null references projeto(id) on delete cascade,
  nome text not null,
  tipo text not null default 'rodagem' check (tipo in ('rodagem', 'encontro', 'alojamento', 'outro')),
  regiao text,                                    -- agrupa na call sheet (Lisboa, Alvor, Madeira…)
  morada text,
  mapa_url text,
  farmacia_url text,
  hospital_url text,
  contacto text,
  notas text,
  fotos text[] not null default '{}',             -- caminhos no armazenamento «producao»
  ordem int not null default 0
);

create table if not exists callsheet (
  id bigint generated always as identity primary key,
  projeto_id text not null references projeto(id) on delete cascade,
  data date not null,
  titulo text,                                    -- ex.: MADEIRA
  objetivo text,
  cenas text,                                     -- uma por linha: «M3: casal / piscina»
  local_ids bigint[] not null default '{}',
  horario_rodagem text,
  wrap text,
  scripts_url text,
  notas text,
  criado_em timestamptz not null default now()
);
create table if not exists callsheet_linha (
  id bigint generated always as identity primary key,
  callsheet_id bigint not null references callsheet(id) on delete cascade,
  horas text not null,                            -- «05h15 – 07h00»
  tarefa text not null,
  equipa text,
  ordem int not null default 0
);

create table if not exists shot (
  id bigint generated always as identity primary key,
  projeto_id text not null references projeto(id) on delete cascade,
  cena text,                                      -- ex.: «A MÃE TEM SEMPRE RAZÃO (aprox 40 seg)»
  numero int,
  int_ext text,
  local text,
  altura_dia text,
  tipo_plano text,
  angulo text,
  movimento text,
  audio text,
  personagens text,
  descricao text,
  notas text,
  referencia text,                                -- imagem de referência no armazenamento
  filmado boolean not null default false,
  ordem int not null default 0
);

create table if not exists casting_papel (
  id bigint generated always as identity primary key,
  projeto_id text not null references projeto(id) on delete cascade,
  nome text not null,                             -- personagem
  perfil text,                                    -- idade, aspeto, características procuradas
  dias text,                                      -- dias de rodagem previstos
  cachet_previsto numeric(10,2),
  ordem int not null default 0
);
create table if not exists casting_candidato (
  id bigint generated always as identity primary key,
  papel_id bigint not null references casting_papel(id) on delete cascade,
  nome text not null,
  idade int,
  altura_cm int,
  cidade text,
  telefone text,
  email text,
  instagram text,
  agencia text,
  selftape_url text,
  disponibilidade text,
  cachet numeric(10,2),
  estado text not null default 'proposto' check (estado in ('proposto', 'contactado', 'selftape', 'callback', 'escolhido', 'recusado')),
  avaliacao int check (avaliacao between 1 and 5),
  notas text,
  fotos text[] not null default '{}',
  autorizacao_imagem boolean not null default false,
  criado_em timestamptz not null default now()
);

do $$ declare t text; begin
  foreach t in array array['projeto_equipa', 'local_producao', 'callsheet', 'callsheet_linha', 'shot', 'casting_papel', 'casting_candidato'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists producao_tudo on public.%I', t);
    execute format('create policy producao_tudo on public.%I for all to authenticated using (public.e_producao()) with check (public.e_producao())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
  foreach t in array array['marco', 'tarefa', 'nota', 'anexo'] loop
    execute format('drop policy if exists producao_tudo on public.%I', t);
    execute format('create policy producao_tudo on public.%I for all to authenticated using (public.e_producao()) with check (public.e_producao())', t);
  end loop;
end $$;

-- quem tem o perfil «produção» também vê os projetos, as pessoas e os clientes (só leitura; a colaboradora já via)
do $$ declare t text; begin
  foreach t in array array['projeto', 'pessoa', 'cliente'] loop
    execute format('drop policy if exists producao_le on public.%I', t);
    execute format('create policy producao_le on public.%I for select to authenticated using (public.e_producao())', t);
  end loop;
end $$;

-- armazenamento das fotos de produção (referências, locais, casting): privado, para a equipa de produção
do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public) values ('producao', 'producao', false) on conflict (id) do nothing;
    execute 'drop policy if exists producao_equipa on storage.objects';
    execute $p$create policy producao_equipa on storage.objects for all to authenticated
      using (bucket_id = 'producao' and public.e_producao()) with check (bucket_id = 'producao' and public.e_producao())$p$;
  end if;
end $$;

-- a pasta do Drive e as notas de produção mudam-se por esta função (a colaboradora não edita a ficha do projeto)
create or replace function public.dados_producao(p_projeto text, p_drive text, p_notas text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.e_producao() then raise exception 'Sem acesso à produção.'; end if;
  update projeto set drive_url = nullif(trim(p_drive), ''), producao_notas = nullif(trim(p_notas), '') where id = p_projeto;
end $$;
