-- 0023 · Passagem para a app (21/12/2026)
--  1. O que for criado ou mexido na app fica marcado (editado_na_app) e as reimportações dos Excel nunca o apagam nem substituem.
--  2. Semanas com horário reduzido (fevereiro de 2026: 20 h em vez de 35 h), como no Excel.
--  3. Cor por projeto (registo de horas).
--  4. Último acesso de cada pessoa (Configuração).
--  5. Juntar dois projetos que são o mesmo (FBAC+SALVADOR → FBAC & SS; CCER - SPOT MDT → CCER - MDT PROMO).
--  6. Correções de faturas repartidas por projetos (as mesmas que o Excel fazia à mão em _AJUSTES_MANUAIS_PROJETOS).

-- ── 1. Marcar o que é mexido na app ───────────────────────────────────────────
create or replace function public.marcar_edicao_app() returns trigger language plpgsql as $$
begin
  if auth.uid() is not null then new.editado_na_app := now(); end if;   -- o SQL Editor (importações) não tem utilizador
  return new;
end $$;

do $$ declare t text; begin
  foreach t in array array['despesa', 'ativo', 'amortizacao_confirmada', 'despesa_fixa', 'despesa_fixa_valor', 'outro_proveito', 'projeto_previsto'] loop
    execute format('alter table %I add column if not exists editado_na_app timestamptz', t);
    execute format('drop trigger if exists marcar_edicao_app on %I', t);
    execute format('create trigger marcar_edicao_app before insert or update on %I for each row execute function public.marcar_edicao_app()', t);
  end loop;
end $$;

-- ── 2. Semanas com horário reduzido ──────────────────────────────────────────
-- No Excel, as semanas de 2 e 9 de fevereiro de 2026 contavam 20 h (e não 35 h) para toda a equipa.
insert into parametro (exercicio, chave, valor) values (2026, 'semanas_reduzidas', '{"2026-02-02": 20, "2026-02-09": 20}')
on conflict (exercicio, chave) do nothing;

-- ── 3. Cor por projeto ────────────────────────────────────────────────────────
alter table projeto add column if not exists cor text;
create or replace function public.cores_projeto() returns text[] language sql immutable as $$
  select array['#7C8CF8', '#F59E5B', '#4FC3A1', '#E879A6', '#F2C94C', '#5AB0F0', '#B58CF5', '#8BD45E',
               '#F07167', '#3FC1C9', '#D4A373', '#FF9F1C', '#6EE7B7', '#C084FC', '#FCA5A5', '#9AA8C2']
$$;
with o as (select id, row_number() over (order by criado_em, id) - 1 as n from projeto where cor is null)
update projeto p set cor = (public.cores_projeto())[(o.n % 16) + 1] from o where o.id = p.id;

create or replace function public.cor_novo_projeto() returns trigger language plpgsql as $$
begin
  if new.cor is null then
    select c into new.cor from unnest(public.cores_projeto()) with ordinality as x(c, i)
    order by (select count(*) from projeto p where p.cor = x.c and p.estado not in ('concluido', 'cancelado')), i limit 1;
  end if;
  return new;
end $$;
drop trigger if exists cor_novo_projeto on projeto;
create trigger cor_novo_projeto before insert on projeto for each row execute function public.cor_novo_projeto();

-- ── 4. Último acesso de cada pessoa (só sócios) ─────────────────────────────
create or replace function public.ultimos_acessos() returns table (pessoa_id uuid, ultimo_acesso timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.e_socio() then return; end if;
  return query select p.id, u.last_sign_in_at from pessoa p left join auth.users u on u.id = p.auth_user_id or (p.auth_user_id is null and lower(u.email) = lower(p.email));
end $$;
revoke all on function public.ultimos_acessos() from public;
grant execute on function public.ultimos_acessos() to authenticated;

-- ── 5. Juntar projetos ───────────────────────────────────────────────────────
create or replace function public.fundir_projetos(p_origem text, p_destino text) returns void language plpgsql set search_path = public as $$
declare r record; v_nome text; v_dest text;
begin
  select nome into v_nome from projeto where id = p_origem;
  select nome into v_dest from projeto where id = p_destino;
  if v_nome is null or v_dest is null or p_origem = p_destino then return; end if;
  -- horas: o mesmo dia, pessoa e fase nos dois projetos soma-se num só bloco
  insert into registo_horas (pessoa_id, data, horas, projeto_id, fase, tarefa, origem)
  select pessoa_id, data, horas, p_destino, fase, tarefa, origem from registo_horas where projeto_id = p_origem
  on conflict (pessoa_id, data, (coalesce(projeto_id, atividade_id)), (coalesce(fase, '-')))
  do update set horas = registo_horas.horas + excluded.horas, tarefa = concat_ws(' · ', registo_horas.tarefa, excluded.tarefa);
  delete from registo_horas where projeto_id = p_origem;
  -- faturas repartidas pelos dois: soma-se
  insert into fatura_projeto (fatura_id, projeto_id, valor) select fatura_id, p_destino, valor from fatura_projeto where projeto_id = p_origem
  on conflict (fatura_id, projeto_id) do update set valor = fatura_projeto.valor + excluded.valor;
  delete from fatura_projeto where projeto_id = p_origem;
  -- previsto: fica o do destino (se não tiver, passa o da origem)
  delete from projeto_previsto where projeto_id = p_origem and exists (select 1 from projeto_previsto x where x.projeto_id = p_destino);
  -- tudo o resto que aponta para o projeto
  for r in select c.conrelid::regclass as tabela, a.attname as coluna
           from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
           where c.contype = 'f' and c.confrelid = 'public.projeto'::regclass and array_length(c.conkey, 1) = 1
             and c.conrelid::regclass::text not in ('registo_horas', 'fatura_projeto') loop
    execute format('update %s set %I = $1 where %I = $2', r.tabela, r.coluna, r.coluna) using p_destino, p_origem;
  end loop;
  -- o nome antigo passa a ser outro nome do destino (as importações e a pesquisa encontram-no)
  update projeto set nome = left(v_nome || ' (junto em ' || v_dest || ')', 200), estado = 'cancelado' where id = p_origem;
  insert into projeto_alias (texto, projeto_id) values (v_nome, p_destino)
  on conflict (texto) do update set projeto_id = excluded.projeto_id;
end $$;
revoke all on function public.fundir_projetos(text, text) from public;

select public.fundir_projetos('PROJ-LEGACY-2026-0032', 'PROJ-LEGACY-2026-0029')   -- FBAC+SALVADOR → FBAC & SS
where exists (select 1 from projeto where id = 'PROJ-LEGACY-2026-0032' and nome not like '%(junto em%');
select public.fundir_projetos('PROJ-LEGACY-2026-0026', 'PROJ-LEGACY-2026-0018')   -- CCER - SPOT MDT → CCER - MDT PROMO
where exists (select 1 from projeto where id = 'PROJ-LEGACY-2026-0026' and nome not like '%(junto em%');

-- ── 6. Faturas repartidas como no Excel (linhas da própria fatura ou acerto manual do Excel) ──
create or replace function public.repartir_fatura(p_fatura text, p_partes jsonb) returns void language plpgsql set search_path = public as $$
begin
  if not exists (select 1 from fatura where id = p_fatura) then return; end if;
  if exists (select 1 from jsonb_each_text(p_partes) x where not exists (select 1 from projeto p where p.id = x.key)) then return; end if;
  delete from fatura_projeto where fatura_id = p_fatura;
  insert into fatura_projeto (fatura_id, projeto_id, valor) select p_fatura, key, value::numeric from jsonb_each_text(p_partes);
  update fatura set classificacao = 'projeto' where id = p_fatura;
end $$;
revoke all on function public.repartir_fatura(text, jsonb) from public;

select public.repartir_fatura('FT 2026/32', '{"PROJ-LEGACY-2026-0020": 700, "PROJ-LEGACY-2026-0021": 300}');            -- residência (Rui) + apoio técnico Nascentes
select public.repartir_fatura('FT 2026/47', '{"PROJ-LEGACY-2026-0009": 1350, "PROJ-LEGACY-2026-0010": 250}');           -- Ágora: vídeos + técnico de som
select public.repartir_fatura('FT 2025/100', '{"PROJ-LEGACY-2026-0060": 180}');                                         -- locução → Voz off Cidade Criativa
select public.repartir_fatura('FT 2026/51', '{"PROJ-LEGACY-2026-0070": 150}');                                          -- vídeo em LGP → CCER - Capítulo
select public.repartir_fatura('FT 2026/21', '{"PROJ-LEGACY-2026-0008": 3750}');                                         -- CM Pombal, 3 espetáculos por ordem: Taciturna,
select public.repartir_fatura('FT 2026/36', '{"PROJ-LEGACY-2026-0006": 3750}');                                         -- Cabo do Mundo
select public.repartir_fatura('FT 2026/57', '{"PROJ-2026-MANUAL-CASA-VARELA-NAPOLEAO": 3750}');                         -- e Napoleão
select public.repartir_fatura('FT 2026/52', '{"PROJ-LEGACY-2026-0001": 1500, "PROJ-LEGACY-2026-0002": 1000, "PROJ-LEGACY-2026-0033": 500}');   -- Flamingo → A Porta
select public.repartir_fatura('FT 2026/61', '{"PROJ-LEGACY-2026-0025": 900}');                                          -- reportagem dos ensaios → Omnilab Show
