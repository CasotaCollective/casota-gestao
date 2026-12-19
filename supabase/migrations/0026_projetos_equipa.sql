-- 0026 · Lista de projetos para quem não é sócio: horas gastas e previstas e gastos de produção, sem valores de venda.
create or replace function public.producao_resumo() returns table (projeto_id text, horas numeric, horas_previstas numeric, custos_previstos numeric, gasto numeric, proxima date)
language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(public.e_socio() or public.e_colab() or public.e_producao(), false) then return; end if;
  return query
  with adj as (select o.projeto_id, v.id from orcamento_versao v join orcamento o on o.id = v.orcamento_id where v.estado = 'adjudicado'),
  lin as (select a.projeto_id, sum(l.horas_pessoa) h,
            sum(case when l.tipo in ('Custo direto', 'Subcontratação', 'Direitos terceiros') then l.equipa * l.quantidade * coalesce(l.custo_ext_unit, l.preco_aplicado) else 0 end) c
          from orcamento_linha l join adj a on a.id = l.versao_id where l.incluir group by 1),
  h as (select r.projeto_id, sum(r.horas) h from registo_horas r where r.projeto_id is not null group by 1),
  d as (select x.projeto_id, sum(x.custo_liquido) v from despesa x where x.projeto_id is not null and x.tratamento = 'corrente' and not x.por_rever group by 1),
  m as (select x.projeto_id, min(x.inicio::date) p from marco x where x.inicio::date >= current_date and not x.feito group by 1)
  select p.id, coalesce(h.h, 0), coalesce(nullif(lin.h, 0), pp.horas_previstas), round(lin.c, 2), coalesce(d.v, 0), m.p
  from projeto p left join h on h.projeto_id = p.id left join lin on lin.projeto_id = p.id left join projeto_previsto pp on pp.projeto_id = p.id
    left join d on d.projeto_id = p.id left join m on m.projeto_id = p.id;
end $$;
grant execute on function public.producao_resumo() to authenticated;
