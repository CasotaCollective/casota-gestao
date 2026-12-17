-- 0015 · Somas feitas na base de dados (o Supabase devolve no máximo 1000 linhas por pedido).
-- Correm com as permissões de quem está ligado (a colaboradora só soma as suas horas).

create or replace function public.horas_por_dia(p_pessoa uuid, p_de date, p_ate date)
returns table (data date, horas numeric) language sql stable set search_path = public as $$
  select r.data, sum(r.horas) from registo_horas r where r.pessoa_id = p_pessoa and r.data between p_de and p_ate group by r.data order by r.data
$$;

-- horas agrupadas por projeto/atividade (ou por pessoa, quando se escolhe um projeto) e por fase
create or replace function public.horas_agrupadas(p_de date, p_ate date, p_pessoa uuid default null, p_projeto text default null)
returns table (grupo text, projeto_id text, interno boolean, fase text, horas numeric) language sql stable set search_path = public as $$
  select case when p_projeto is not null then pe.nome else coalesce(pr.nome, a.nome) end,
         case when p_projeto is null then r.projeto_id end,
         p_projeto is null and r.projeto_id is null,
         r.fase, sum(r.horas)
  from registo_horas r join pessoa pe on pe.id = r.pessoa_id
  left join projeto pr on pr.id = r.projeto_id left join atividade_interna a on a.id = r.atividade_id
  where r.data between p_de and p_ate and (p_pessoa is null or r.pessoa_id = p_pessoa) and (p_projeto is null or r.projeto_id = p_projeto)
  group by 1, 2, 3, 4
$$;
