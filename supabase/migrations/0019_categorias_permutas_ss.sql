-- 0019 · Despesas por categoria, permutas (pagamento em trabalho) e fim das reduções de Segurança Social.

-- Categorias escritas com minúscula no Excel passam à forma certa (para as somas por categoria não se dividirem).
delete from categoria_despesa c where exists (select 1 from categoria_despesa o where lower(o.nome) = lower(c.nome) and o.nome <> c.nome
  and (o.ordem < c.ordem or (o.ordem = c.ordem and o.nome collate "C" < c.nome collate "C")));
update despesa d set categoria = c.nome from categoria_despesa c
where lower(d.categoria) = lower(c.nome) and d.categoria <> c.nome;

-- Permuta: despesa que não foi paga em dinheiro mas em trabalho da Casota para outro projeto (ex.: o cachet da Jenna trocado pelo
-- videoclipe). Conta como custo do projeto de origem e como receita do projeto de destino; no exercício anula-se (não há dinheiro nem fatura).
alter table despesa add column if not exists compensa_projeto_id text references projeto(id);
update despesa set por_rever = false, compensa_projeto_id = 'PROJ-LEGACY-2026-0069',
  observacoes = 'Permuta: a Jenna não recebeu o cachet e usou-o para produzir connosco o videoclipe (YASMINNA - VIDEOCLIPE), a que juntou 1200 €.'
where id = 'MIG-0717' and compensa_projeto_id is null and exists (select 1 from projeto where id = 'PROJ-LEGACY-2026-0069');

-- Até quando vale a taxa própria de Segurança Social (ex.: redução de 50% durante 5 anos); depois volta a geral.
alter table despesa_fixa add column if not exists taxa_ss_fim date;
update despesa_fixa set taxa_ss_fim = '2031-06-30' where taxa_ss = 0.11875 and taxa_ss_fim is null and categoria = 'Colaboradores';

-- Resumo por projeto com a receita em espécie (permutas recebidas).
drop function if exists public.resumo_projetos(text);
create function public.resumo_projetos(p_projeto text default null)
returns table (projeto_id text, horas numeric, custo_horas numeric, horas_oferecidas numeric, despesas numeric, faturado numeric, recebido numeric, em_especie numeric, primeira date, ultima date)
language sql stable set search_path = public as $$
  with h as (
    select r.projeto_id, sum(r.horas) horas, sum(r.horas * public.custo_hora_de(r.pessoa_id, r.data)) custo, min(r.data) primeira, max(r.data) ultima
    from registo_horas r where r.projeto_id is not null and (p_projeto is null or r.projeto_id = p_projeto) group by 1),
  o as (select x.projeto_id, sum(x.horas) horas from horas_oferecidas x where p_projeto is null or x.projeto_id = p_projeto group by 1),
  d as (select x.projeto_id, sum(x.custo_liquido) v from despesa x
        where x.projeto_id is not null and x.tratamento = 'corrente' and not x.por_rever and (p_projeto is null or x.projeto_id = p_projeto) group by 1),
  e as (select x.compensa_projeto_id projeto_id, sum(x.custo_liquido) v from despesa x
        where x.compensa_projeto_id is not null and not x.por_rever and (p_projeto is null or x.compensa_projeto_id = p_projeto) group by 1),
  rec as (select fatura_id, sum(base) v from recebimento where not anulado group by 1),
  f as (select fp.projeto_id, sum(fp.valor) fat, sum(case when fa.base <> 0 then coalesce(rec.v, 0) * fp.valor / fa.base else 0 end) rec
        from fatura_projeto fp join fatura fa on fa.id = fp.fatura_id and not fa.anulada left join rec on rec.fatura_id = fa.id
        where p_projeto is null or fp.projeto_id = p_projeto group by 1)
  select p.id, coalesce(h.horas, 0), round(coalesce(h.custo, 0), 2), coalesce(o.horas, 0), coalesce(d.v, 0), coalesce(f.fat, 0), round(coalesce(f.rec, 0), 2), coalesce(e.v, 0), h.primeira, h.ultima
  from projeto p left join h on h.projeto_id = p.id left join o on o.projeto_id = p.id left join d on d.projeto_id = p.id left join f on f.projeto_id = p.id left join e on e.projeto_id = p.id
  where p_projeto is null or p.id = p_projeto
$$;
grant execute on function public.resumo_projetos(text) to authenticated;
