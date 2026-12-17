-- 0020 · Ativos (acrescentar, confirmar, abater/vender) e documentos da contabilidade para comparar com a gestão.

alter table ativo add column if not exists categoria text;                 -- ex.: Câmaras, Luz, Som, Informática
alter table ativo add column if not exists abate_data date;                -- vendido ou abatido: deixa de amortizar depois deste mês
alter table ativo add column if not exists abate_valor numeric(12,2);      -- valor de venda (0 se abatido)
alter table ativo add column if not exists notas text;
alter table ativo add column if not exists criado_por uuid references pessoa(id) default public.pessoa_atual();
alter table ativo add column if not exists criado_em timestamptz default now();

-- Código automático para ativos novos: ano.nnnnn (como no cadastro: 2027.00001)
create or replace function public.novo_codigo_ativo(p_data date) returns text
language sql volatile set search_path = public as $$
  select extract(year from p_data)::int || '.' || lpad((coalesce(max(nullif(split_part(id, '.', 2), '')::int) filter (where id ~ ('^' || extract(year from p_data)::int || '\.[0-9]+$')), 0) + 1)::text, 5, '0')
  from ativo
$$;

-- Documentos oficiais da contabilidade (mapa de amortizações, balancete, demonstração de resultados) e os valores principais
-- de cada um, para comparar com a gestão. Não é para bater ao euro: é para perceber as diferenças grandes.
create table if not exists documento_contabilidade (
  id bigint generated always as identity primary key,
  exercicio int not null,
  tipo text not null check (tipo in ('mapa_amortizacoes', 'balancete', 'demonstracao_resultados', 'outro')),
  data_documento date,
  nome_ficheiro text,
  caminho text,                                   -- no armazenamento (bucket «contabilidade»)
  valores jsonb not null default '{}'::jsonb,     -- ex.: {"resultado_antes_impostos": 118000, "amortizacoes": 8100, ...}
  notas text,
  criado_por uuid references pessoa(id) default public.pessoa_atual(),
  criado_em timestamptz not null default now()
);
alter table public.documento_contabilidade enable row level security;
drop policy if exists socio_tudo on public.documento_contabilidade;
create policy socio_tudo on public.documento_contabilidade for all to authenticated using (public.e_socio()) with check (public.e_socio());
grant select, insert, update, delete on public.documento_contabilidade to authenticated;

-- Armazenamento privado dos ficheiros (só sócios). Só existe no Supabase; nos testes locais não há o esquema «storage».
do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public) values ('contabilidade', 'contabilidade', false) on conflict (id) do nothing;
    execute 'drop policy if exists contabilidade_socios on storage.objects';
    execute $p$create policy contabilidade_socios on storage.objects for all to authenticated
      using (bucket_id = 'contabilidade' and public.e_socio()) with check (bucket_id = 'contabilidade' and public.e_socio())$p$;
  end if;
end $$;
