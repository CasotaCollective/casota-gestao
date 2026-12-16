-- 0006 · Supervisão das horas, categorias internas novas e categorias de despesa editáveis

-- ── Horas: quem alterou por último ───────────────────────────────
alter table registo_horas add column if not exists atualizado_por uuid references pessoa(id);
create or replace function public.marcar_alteracao_horas() returns trigger language plpgsql as $$
begin
  new.atualizado_por := coalesce(public.pessoa_atual(), new.atualizado_por);
  new.atualizado_em := now();
  return new;
end $$;
drop trigger if exists marcar_alteracao_horas on registo_horas;
create trigger marcar_alteracao_horas before insert or update on registo_horas
  for each row execute function public.marcar_alteracao_horas();

-- ── Horas: um sócio pode registar horas por outra pessoa (supervisão) ──
drop function if exists public.registar_horas(date, numeric, text, text, text, text);
create or replace function public.registar_horas(
  p_data date, p_horas numeric, p_projeto text default null, p_atividade text default null,
  p_fase text default null, p_tarefa text default null, p_pessoa uuid default null)
returns bigint language plpgsql set search_path = public as $$
declare v_id bigint; v_pessoa uuid := coalesce(p_pessoa, public.pessoa_atual());
begin
  if public.pessoa_atual() is null then raise exception 'A tua conta ainda não está ligada a uma pessoa da equipa.'; end if;
  if v_pessoa <> public.pessoa_atual() and not public.e_socio() then
    raise exception 'Só os sócios podem registar horas por outra pessoa.';
  end if;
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
      else registo_horas.tarefa || ' · ' || excluded.tarefa end
  returning id into v_id;
  return v_id;
end $$;

-- ── Categorias internas novas (ex.: «Tempo criativo», «Comercial») ──
create unique index if not exists atividade_nome_norm on atividade_interna (public.normalizar(nome));
create or replace function public.criar_atividade(p_nome text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_nome text := upper(trim(regexp_replace(coalesce(p_nome, ''), '\s+', ' ', 'g'))); v_id text; v_igual text;
begin
  if public.perfil_atual() is null or public.perfil_atual() not in ('socio', 'colaboradora') then
    raise exception 'Não tens permissão para criar categorias internas.';
  end if;
  if v_nome = '' then raise exception 'O nome da categoria não pode ficar vazio.'; end if;
  select nome into v_igual from atividade_interna where public.normalizar(nome) = public.normalizar(v_nome);
  if v_igual is not null then raise exception 'Já existe a categoria interna «%». Escolhe-a na lista.', v_igual; end if;
  select nome into v_igual from projeto where nome_norm = public.normalizar(v_nome);
  if v_igual is not null then raise exception 'Já existe um projeto chamado «%».', v_igual; end if;
  v_id := left(trim(both '_' from regexp_replace(public.normalizar(v_nome), '[^a-z0-9]+', '_', 'g')), 40);
  insert into atividade_interna (id, nome, ausencia) values (v_id, v_nome, false);
  return jsonb_build_object('id', v_id, 'nome', v_nome);
end $$;

-- ── Categorias de despesa (lista editável) ───────────────────────
create table if not exists categoria_despesa (
  nome text primary key,
  nome_norm text generated always as (public.normalizar(nome)) stored unique,
  ordem int not null default 100,
  ativa boolean not null default true
);
insert into categoria_despesa (nome, ordem) values
  ('Alimentação', 1), ('Supermercado', 2), ('Gasolina', 3), ('Gasóleo', 4), ('Ferramentas / Outros', 5), ('Portagens', 6),
  ('Produção/Materiais', 7), ('Adereços', 8), ('Alugueres', 9), ('Subcontratações', 10), ('Escritório', 11),
  ('Administrativo', 12), ('Equipamento', 13), ('Outros', 99)
on conflict do nothing;
alter table categoria_despesa enable row level security;
grant select, insert, update on categoria_despesa to authenticated;
drop policy if exists socio_tudo on categoria_despesa;
create policy socio_tudo on categoria_despesa for all to authenticated using (public.e_socio()) with check (public.e_socio());
drop policy if exists equipa_le on categoria_despesa;
create policy equipa_le on categoria_despesa for select to authenticated using (public.e_colab() or public.e_leitura());
drop policy if exists colab_cria_categoria on categoria_despesa;
create policy colab_cria_categoria on categoria_despesa for insert to authenticated with check (public.e_colab());
