-- 0018 · Ficha de projeto e resumo do exercício.

-- Despesas por rever (ex.: o pagamento à Jenna, sem fatura nem transferência): ficam registadas mas não entram nas contas.
alter table despesa add column if not exists por_rever boolean not null default false;
update despesa set por_rever = true where not por_rever and observacoes like '%tipo no ficheiro de 2026: Por rever%';

-- Ativos provisórios: investimentos lançados na gestão que a contabilidade ainda não tem no inventário (estimativa).
alter table ativo add column if not exists provisorio boolean not null default false;

-- Outros proveitos que não vêm no SAF-T: apoios, subsídios, isenções, prémios…
create table if not exists outro_proveito (
  id bigint generated always as identity primary key,
  data date not null,
  entidade text,
  descricao text not null,
  valor numeric(12,2) not null,
  projeto_id text references projeto(id),          -- opcional: só para ler o projeto (não soma à faturação dele)
  observacoes text,
  origem text not null default 'app',
  criado_por uuid references pessoa(id) default public.pessoa_atual(),
  criado_em timestamptz not null default now()
);

-- Valores previstos de projetos que não têm orçamento adjudicado na app (os de 2026 vêm do Excel de gestão).
create table if not exists projeto_previsto (
  projeto_id text primary key references projeto(id) on delete cascade,
  adjudicado numeric(12,2),
  horas_previstas numeric(10,2),
  horas_pre numeric(10,2),
  horas_prod numeric(10,2),
  horas_pos numeric(10,2),
  origem text not null default 'app'
);

do $$ declare t text; begin
  foreach t in array array['outro_proveito', 'projeto_previsto'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists socio_tudo on public.%I', t);
    execute format('create policy socio_tudo on public.%I for all to authenticated using (public.e_socio()) with check (public.e_socio())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Custo de uma hora de uma pessoa numa data: o valor da pessoa (o mais recente em vigor) ou, se não houver, o geral.
create or replace function public.custo_hora_de(p_pessoa uuid, p_data date) returns numeric
language sql stable set search_path = public as $$
  select coalesce(
    (select valor from custo_hora where pessoa_id = p_pessoa and inicio <= p_data and (fim is null or fim >= p_data) order by inicio desc limit 1),
    (select valor from custo_hora where pessoa_id is null and inicio <= p_data and (fim is null or fim >= p_data) order by inicio desc limit 1),
    (select valor from custo_hora where pessoa_id is null order by inicio limit 1), 0)
$$;

-- Números de cada projeto (toda a vida do projeto): horas e o seu custo, horas oferecidas, despesas, faturado e recebido.
create or replace function public.resumo_projetos(p_projeto text default null)
returns table (projeto_id text, horas numeric, custo_horas numeric, horas_oferecidas numeric, despesas numeric, faturado numeric, recebido numeric, primeira date, ultima date)
language sql stable set search_path = public as $$
  with h as (
    select r.projeto_id, sum(r.horas) horas, sum(r.horas * public.custo_hora_de(r.pessoa_id, r.data)) custo, min(r.data) primeira, max(r.data) ultima
    from registo_horas r where r.projeto_id is not null and (p_projeto is null or r.projeto_id = p_projeto) group by 1),
  o as (select x.projeto_id, sum(x.horas) horas from horas_oferecidas x where p_projeto is null or x.projeto_id = p_projeto group by 1),
  d as (select x.projeto_id, sum(x.custo_liquido) v from despesa x
        where x.projeto_id is not null and x.tratamento = 'corrente' and not x.por_rever and (p_projeto is null or x.projeto_id = p_projeto) group by 1),
  rec as (select fatura_id, sum(base) v from recebimento where not anulado group by 1),
  f as (select fp.projeto_id, sum(fp.valor) fat, sum(case when fa.base <> 0 then coalesce(rec.v, 0) * fp.valor / fa.base else 0 end) rec
        from fatura_projeto fp join fatura fa on fa.id = fp.fatura_id and not fa.anulada left join rec on rec.fatura_id = fa.id
        where p_projeto is null or fp.projeto_id = p_projeto group by 1)
  select p.id, coalesce(h.horas, 0), round(coalesce(h.custo, 0), 2), coalesce(o.horas, 0), coalesce(d.v, 0), coalesce(f.fat, 0), round(coalesce(f.rec, 0), 2), h.primeira, h.ultima
  from projeto p left join h on h.projeto_id = p.id left join o on o.projeto_id = p.id left join d on d.projeto_id = p.id left join f on f.projeto_id = p.id
  where p_projeto is null or p.id = p_projeto
$$;

-- Horas de um projeto por pessoa e fase, com o custo (custo/hora de cada pessoa em cada dia).
create or replace function public.horas_projeto(p_projeto text)
returns table (pessoa_id uuid, nome text, fase text, horas numeric, custo numeric)
language sql stable set search_path = public as $$
  select r.pessoa_id, p.nome, coalesce(r.fase, 'Sem fase'), sum(r.horas), round(sum(r.horas * public.custo_hora_de(r.pessoa_id, r.data)), 2)
  from registo_horas r join pessoa p on p.id = r.pessoa_id where r.projeto_id = p_projeto group by 1, 2, 3
$$;

-- IRC: limite da taxa reduzida das PME; taxa geral de 2027 (Lei 64/2025: 18%); a PME mantém 15%.
insert into parametro values (2026, 'irc_limite_pme', '50000') on conflict do nothing;
insert into parametro values (2027, 'irc_geral', '0.18') on conflict do nothing;
-- pagamentos por conta de IRC já feitos em 2026 (do Excel de gestão; muda-se na Configuração)
insert into parametro values (2026, 'pagamentos_por_conta', '1470') on conflict do nothing;
