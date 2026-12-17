-- 0016 · Despesas fixas e pessoal (só sócios)
create table if not exists despesa_fixa (
  id bigint generated always as identity primary key,
  grupo text not null check (grupo in ('estrutura', 'pessoal')),
  categoria text not null,                    -- estrutura: Seguros, Subscrições / Software…; pessoal: Sócios, Colaboradores
  descricao text not null,                    -- ex.: Vimeo · Vencimento base
  pessoas text,                               -- pessoal: a quem se aplica (ex.: Manel, Miguel, Pedro, Rui, Telmo)
  n_pessoas numeric(6,2) not null default 1 check (n_pessoas > 0),
  periodicidade text not null check (periodicidade in ('mensal', 'trimestral', 'semestral', 'anual', 'unico')),
  valor numeric(12,2) not null,               -- por ocorrência (por pessoa, no pessoal)
  inicio date not null,
  fim date check (fim is null or fim >= inicio),
  sujeito_ss boolean not null default false,  -- pessoal: entra na base da Segurança Social patronal
  taxa_ss numeric(6,5),                       -- taxa própria (vazio = taxa geral da Configuração)
  observacoes text,
  origem text not null default 'app',
  criado_em timestamptz not null default now(),
  criado_por uuid references pessoa(id) default public.pessoa_atual()
);
create table if not exists despesa_fixa_valor (          -- valor real de um mês (substitui o previsto)
  fixa_id bigint not null references despesa_fixa(id) on delete cascade,
  mes date not null check (extract(day from mes) = 1),
  valor numeric(12,2) not null,
  primary key (fixa_id, mes)
);
do $$ declare t text; begin
  foreach t in array array['despesa_fixa', 'despesa_fixa_valor'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists socio_tudo on public.%I', t);
    execute format('create policy socio_tudo on public.%I for all to authenticated using (public.e_socio()) with check (public.e_socio())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
insert into parametro values (2026, 'taxa_ss_patronal', '0.2375') on conflict do nothing;
