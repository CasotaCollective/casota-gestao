-- 0005 · Funções usadas pela app (horas, projetos, despesas)
-- Todas correm com as permissões de quem está ligado (RLS aplica-se),
-- exceto as que só calculam números seguintes de IDs.

-- Quem cria fica registado automaticamente
alter table projeto alter column criado_por set default public.pessoa_atual();
alter table despesa alter column criado_por set default public.pessoa_atual();

-- ── IDs automáticos ───────────────────────────────────────────────
create or replace function public.slug_id(t text) returns text language sql immutable as $$
  select left(trim(both '-' from regexp_replace(upper(public.normalizar(t)), '[^A-Z0-9]+', '-', 'g')), 30)
$$;

create or replace function public.proximo_numero(prefixo text, tabela text) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform pg_advisory_xact_lock(hashtext(tabela || prefixo));
  if tabela = 'projeto' then
    select coalesce(max(substring(id from length(prefixo) + 1 for 4)::int), 0) + 1 into n
      from projeto where id like prefixo || '____%' and substring(id from length(prefixo) + 1 for 4) ~ '^\d{4}$';
  else
    select coalesce(max(substring(id from length(prefixo) + 1 for 4)::int), 0) + 1 into n
      from despesa where id like prefixo || '____%' and substring(id from length(prefixo) + 1 for 4) ~ '^\d{4}$';
  end if;
  return n;
end $$;

create or replace function public.projeto_id_auto() returns trigger language plpgsql as $$
declare pre text;
begin
  if new.id is null then
    pre := 'PROJ-' || new.exercicio_origem || '-';
    new.id := pre || lpad(public.proximo_numero(pre, 'projeto')::text, 4, '0') || '-' || public.slug_id(new.nome);
  end if;
  return new;
end $$;
drop trigger if exists projeto_id_auto on projeto;
create trigger projeto_id_auto before insert on projeto for each row execute function public.projeto_id_auto();

create or replace function public.despesa_id_auto() returns trigger language plpgsql as $$
declare pre text;
begin
  if new.id is null then
    pre := 'D-' || extract(year from new.data)::int || '-';
    new.id := pre || lpad(public.proximo_numero(pre, 'despesa')::text, 4, '0');
  end if;
  return new;
end $$;
drop trigger if exists despesa_id_auto on despesa;
create trigger despesa_id_auto before insert on despesa for each row execute function public.despesa_id_auto();

-- ── Projetos: nomes iguais ou parecidos ──────────────────────────
create or replace function public.projetos_semelhantes(p_nome text)
returns table (id text, nome text, semelhanca real)
language sql stable set search_path = public, extensions as $$
  with alvo as (select public.normalizar(p_nome) n)
  select p.id, p.nome, max(s)::real
  from (
    select pr.id, extensions.similarity(pr.nome_norm, alvo.n) s from projeto pr, alvo
    union all
    select a.projeto_id, extensions.similarity(a.texto_norm, alvo.n) from projeto_alias a, alvo
  ) x join projeto p on p.id = x.id
  where x.s >= 0.45
  group by p.id, p.nome
  order by 3 desc
  limit 5
$$;

-- Cria um projeto a partir das horas (ou de outro sítio).
-- Nome igual (ignorando acentos, maiúsculas, espaços e travessões) → recusa.
-- Nome parecido → devolve os parecidos, a menos que p_forcar = true.
create or replace function public.criar_projeto(p_nome text, p_forcar boolean default false)
returns jsonb language plpgsql set search_path = public as $$
declare v_id text; v_igual text; v_parecidos jsonb;
begin
  if coalesce(trim(p_nome), '') = '' then raise exception 'O nome do projeto não pode ficar vazio.'; end if;
  select p.nome into v_igual from projeto p where p.nome_norm = public.normalizar(p_nome)
  union all
  select p.nome from projeto_alias a join projeto p on p.id = a.projeto_id where a.texto_norm = public.normalizar(p_nome)
  limit 1;
  if v_igual is not null then
    raise exception 'Já existe um projeto com este nome: «%». Escolhe-o na lista.', v_igual;
  end if;
  if not p_forcar then
    select jsonb_agg(jsonb_build_object('id', s.id, 'nome', s.nome)) into v_parecidos from public.projetos_semelhantes(p_nome) s;
    if v_parecidos is not null then
      return jsonb_build_object('parecidos', v_parecidos);
    end if;
  end if;
  insert into projeto (nome, exercicio_origem, tipo)
  values (trim(regexp_replace(p_nome, '\s+', ' ', 'g')), extract(year from current_date)::int, 'cliente')
  returning projeto.id into v_id;
  return jsonb_build_object('id', v_id);
end $$;

-- ── Horas: registar soma ao bloco do mesmo dia/projeto/fase ──────
create or replace function public.registar_horas(
  p_data date, p_horas numeric, p_projeto text default null, p_atividade text default null,
  p_fase text default null, p_tarefa text default null)
returns bigint language plpgsql set search_path = public as $$
declare v_id bigint; v_pessoa uuid := public.pessoa_atual();
begin
  if v_pessoa is null then raise exception 'A tua conta ainda não está ligada a uma pessoa da equipa.'; end if;
  if p_horas is null or p_horas <= 0 then raise exception 'Indica um número de horas maior que zero.'; end if;
  if p_atividade is not null then p_fase := null; end if;
  insert into registo_horas (pessoa_id, data, horas, projeto_id, atividade_id, fase, tarefa)
  values (v_pessoa, p_data, p_horas, p_projeto, p_atividade, p_fase, nullif(trim(p_tarefa), ''))
  on conflict (pessoa_id, data, (coalesce(projeto_id, atividade_id)), (coalesce(fase, '-')))
  do update set
    horas = registo_horas.horas + excluded.horas,
    tarefa = case
      when excluded.tarefa is null then registo_horas.tarefa
      when registo_horas.tarefa is null then excluded.tarefa
      when position(excluded.tarefa in registo_horas.tarefa) > 0 then registo_horas.tarefa
      else registo_horas.tarefa || ' · ' || excluded.tarefa end,
    atualizado_em = now()
  returning id into v_id;
  return v_id;
end $$;
