-- 0024 · O meu espaço, gestor de projeto, fechar projeto e números de produção para quem não é sócio
--  1. Espaço pessoal (tarefas, notas, links): cada pessoa só vê o seu, nem os sócios veem o dos outros.
--  2. Gestor de projeto e «Fechar projeto» (carimbo: despesas e horas todas lançadas; não passa para o ano seguinte).
--  3. Horas e orçamento de produção de um projeto, sem valores de venda nem margem (para a colaboradora e a produção).
--  4. A colaboradora deixa de poder ler parâmetros financeiros (IRC, pagamentos por conta…).

-- ── 1. O meu espaço ─────────────────────────────────────────────────────────
create table if not exists pessoal_tarefa (
  id bigint generated always as identity primary key,
  pessoa_id uuid not null default public.pessoa_atual() references pessoa(id),
  texto text not null, feita boolean not null default false, prazo date, ordem int not null default 0,
  criado_em timestamptz not null default now(), feita_em timestamptz
);
create table if not exists pessoal_nota (
  pessoa_id uuid primary key default public.pessoa_atual() references pessoa(id),
  texto text not null default '', atualizado_em timestamptz not null default now()
);
create table if not exists pessoal_link (
  id bigint generated always as identity primary key,
  pessoa_id uuid not null default public.pessoa_atual() references pessoa(id),
  titulo text not null, url text not null, ordem int not null default 0, criado_em timestamptz not null default now()
);
do $$ declare t text; begin
  foreach t in array array['pessoal_tarefa', 'pessoal_nota', 'pessoal_link'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists so_o_proprio on %I', t);
    execute format('create policy so_o_proprio on %I for all to authenticated using (pessoa_id = public.pessoa_atual()) with check (pessoa_id = public.pessoa_atual())', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop;
end $$;
grant usage on all sequences in schema public to authenticated;

-- ── 2. Gestor de projeto e fechar projeto ────────────────────────────────────
alter table projeto add column if not exists gestor_id uuid references pessoa(id);
alter table projeto add column if not exists fechado_em timestamptz;
alter table projeto add column if not exists fechado_por uuid references pessoa(id);
alter table projeto add column if not exists fechado_nota text;
alter table projeto add column if not exists estado_antes_fecho estado_projeto;

create or replace function public.fechar_projeto(p_id text, p_nota text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v projeto;
begin
  select * into v from projeto where id = p_id;
  if v.id is null then raise exception 'Projeto não encontrado.'; end if;
  if not coalesce(public.e_socio() or v.gestor_id = public.pessoa_atual(), false) then raise exception 'Só os sócios ou o gestor do projeto o podem fechar.'; end if;
  if v.fechado_em is not null then raise exception 'O projeto já está fechado.'; end if;
  update projeto set fechado_em = now(), fechado_por = public.pessoa_atual(), fechado_nota = nullif(trim(p_nota), ''),
    estado_antes_fecho = estado, estado = 'concluido' where id = p_id;
end $$;
create or replace function public.reabrir_projeto(p_id text) returns void
language plpgsql security definer set search_path = public as $$
declare v projeto;
begin
  select * into v from projeto where id = p_id;
  if v.id is null then raise exception 'Projeto não encontrado.'; end if;
  if not coalesce(public.e_socio() or v.gestor_id = public.pessoa_atual(), false) then raise exception 'Só os sócios ou o gestor do projeto o podem reabrir.'; end if;
  update projeto set fechado_em = null, fechado_por = null, fechado_nota = null,
    estado = coalesce(estado_antes_fecho, 'em_producao'), estado_antes_fecho = null where id = p_id;
end $$;
grant execute on function public.fechar_projeto(text, text) to authenticated;
grant execute on function public.reabrir_projeto(text) to authenticated;

-- ── 3. Horas e orçamento de produção (sem venda nem margem) ──────────────────
create or replace function public.producao_numeros(p_projeto text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not (public.e_socio() or public.e_colab() or public.e_producao()) then return null; end if;
  with versoes as (
    select v.id from orcamento_versao v join orcamento o on o.id = v.orcamento_id where o.projeto_id = p_projeto and v.estado = 'adjudicado'),
  linhas as (select l.* from orcamento_linha l where l.versao_id in (select id from versoes) and l.incluir),
  hp as (select fase, sum(horas_pessoa) h from linhas group by fase having sum(horas_pessoa) > 0)
  select jsonb_build_object(
    'fonte', case when exists (select 1 from versoes) then 'app' when exists (select 1 from projeto_previsto where projeto_id = p_projeto) then 'excel' else null end,
    'horas_previstas', coalesce(
      (select jsonb_object_agg(fase, h) from hp),
      (select jsonb_strip_nulls(jsonb_build_object('Pré-produção', horas_pre, 'Produção', horas_prod, 'Pós-produção', horas_pos, 'total', horas_previstas)) from projeto_previsto where projeto_id = p_projeto)),
    'horas', coalesce((select jsonb_object_agg(f, h) from (select coalesce(fase, 'Sem fase') f, sum(horas) h from registo_horas where projeto_id = p_projeto group by 1) x), '{}'::jsonb),
    'por_pessoa', coalesce((select jsonb_agg(jsonb_build_object('nome', nome, 'horas', h) order by h desc) from (
        select p.nome, sum(r.horas) h from registo_horas r join pessoa p on p.id = r.pessoa_id where r.projeto_id = p_projeto group by p.nome) x), '[]'::jsonb),
    'oferecidas', (select coalesce(sum(horas), 0) from horas_oferecidas where projeto_id = p_projeto),
    'linhas', coalesce((select jsonb_agg(jsonb_build_object('fase', fase, 'tipo', tipo, 'servico', servico, 'detalhe', papel, 'categoria', categoria,
        'custo', round(equipa * quantidade * coalesce(custo_ext_unit, preco_aplicado), 2)) order by fase, ordem)
      from linhas where tipo in ('Custo direto', 'Subcontratação', 'Direitos terceiros')), '[]'::jsonb),
    'gasto', coalesce((select jsonb_agg(jsonb_build_object('categoria', categoria, 'subcategoria', subcategoria, 'valor', v, 'n', n) order by v desc) from (
        select coalesce(categoria, 'Sem categoria') categoria, subcategoria, sum(custo_liquido) v, count(*) n from despesa
        where projeto_id = p_projeto and tratamento = 'corrente' and not por_rever group by 1, 2) d), '[]'::jsonb)
  ) into r;
  return r;
end $$;
grant execute on function public.producao_numeros(text) to authenticated;

-- ── 4. Parâmetros: a colaboradora só lê os das horas ─────────────────────────
drop policy if exists equipa_le on parametro;
create policy equipa_le on parametro for select to authenticated using (
  (public.e_colab() or public.e_leitura() or public.e_producao())
  and chave in ('horas_semana', 'limite_banco', 'valor_hora_acima_limite', 'valor_hora_fds', 'semanas_reduzidas', 'bizdocs_url'));
