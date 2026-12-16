-- 0008 · Orçamentos na app: criar, guardar versão, revisões, opções A–D, estados, mudar nome do projeto.
-- Tudo corre com as permissões de quem está ligado: só os sócios mexem em orçamentos (RLS socio_tudo).

alter table orcamento add column if not exists criado_por uuid references pessoa(id) default public.pessoa_atual();
alter table orcamento_versao alter column atualizado_por set default public.pessoa_atual();
alter table orcamento_versao add column if not exists data_envio date;
alter table orcamento_versao add column if not exists validade_dias int not null default 30;
alter table orcamento_versao add column if not exists notas text;

-- ── ID automático do orçamento: ORC-ano-número-NOME ──
create or replace function public.proximo_numero_orc(prefixo text) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform pg_advisory_xact_lock(hashtext('orcamento' || prefixo));
  select coalesce(max(substring(id from length(prefixo) + 1 for 4)::int), 0) + 1 into n
    from orcamento where id like prefixo || '____%' and substring(id from length(prefixo) + 1 for 4) ~ '^\d{4}$';
  return n;
end $$;

create or replace function public.custo_hora_atual() returns numeric language sql stable set search_path = public as $$
  select coalesce((select valor from custo_hora where pessoa_id is null and inicio <= current_date order by inicio desc limit 1), 24)
$$;

create or replace function public.id_versao(p_orc text, p_opcao char, p_versao int) returns text language sql immutable as $$
  select p_orc || case when p_opcao = 'A' then '' else '-' || p_opcao end || '-V' || lpad(p_versao::text, 2, '0')
$$;

-- Copia as linhas de uma versão para outra (só usada dentro destas funções)
create or replace function public.copiar_linhas(p_de text, p_para text) returns void language sql as $$
  insert into orcamento_linha (versao_id, ordem, servico_id, servico, papel, categoria, fase, tipo, unidade, equipa, quantidade,
                               preco_tabela, preco_aplicado, custo_ext_unit, horas_pessoa, incluir)
  select p_para, ordem, servico_id, servico, papel, categoria, fase, tipo, unidade, equipa, quantidade,
         preco_tabela, preco_aplicado, custo_ext_unit, horas_pessoa, incluir
  from orcamento_linha where versao_id = p_de order by ordem
$$;

-- ── Criar orçamento (opção A, V01, rascunho), opcionalmente a partir de outra versão ──
create or replace function public.criar_orcamento(p_projeto text, p_copiar_de text default null,
  p_imprevistos numeric default 0, p_desconto numeric default 0, p_nome_opcao text default null)
returns text language plpgsql set search_path = public as $$
declare v_proj projeto%rowtype; v_orc text; v_ver text; v_pre text; v_iva numeric; v_ano int := extract(year from current_date)::int;
begin
  if not public.e_socio() then raise exception 'Só os sócios criam orçamentos.'; end if;
  select * into v_proj from projeto where id = p_projeto;
  if not found then raise exception 'Projeto não encontrado.'; end if;
  v_pre := 'ORC-' || v_ano || '-';
  v_orc := v_pre || lpad(public.proximo_numero_orc(v_pre)::text, 4, '0') || '-' || public.slug_id(v_proj.nome);
  insert into orcamento (id, projeto_id, cliente_id) values (v_orc, p_projeto, v_proj.cliente_id);
  select coalesce((select (valor #>> '{}')::numeric from parametro where exercicio = v_ano and chave = 'iva'), 0.23) into v_iva;
  v_ver := public.id_versao(v_orc, 'A', 1);
  insert into orcamento_versao (id, orcamento_id, opcao, nome_opcao, versao, modelo, taxa_iva, imprevistos_pct, desconto_pct, custo_hora, versao_origem)
  values (v_ver, v_orc, 'A', nullif(trim(p_nome_opcao), ''), 1, 'TOTAL_PROJETO_V211', v_iva, coalesce(p_imprevistos, 0), coalesce(p_desconto, 0),
          public.custo_hora_atual(), p_copiar_de);
  if p_copiar_de is not null then perform public.copiar_linhas(p_copiar_de, v_ver); end if;
  if v_proj.estado = 'sem_orcamento' then update projeto set estado = 'em_orcamento' where id = p_projeto; end if;
  return v_ver;
end $$;

-- ── Guardar uma versão em rascunho: parâmetros + todas as linhas (de uma vez, numa transação) ──
create or replace function public.guardar_versao(p_versao text, p_params jsonb, p_linhas jsonb)
returns void language plpgsql set search_path = public as $$
declare v_estado estado_versao;
begin
  select estado into v_estado from orcamento_versao where id = p_versao;
  if not found then raise exception 'Versão não encontrada.'; end if;
  if v_estado <> 'rascunho' then raise exception 'Esta versão está fechada (%). Cria uma revisão para alterar.', v_estado; end if;
  update orcamento_versao set
    nome_opcao = nullif(trim(p_params->>'nome_opcao'), ''),
    imprevistos_pct = coalesce((p_params->>'imprevistos_pct')::numeric, imprevistos_pct),
    desconto_pct = coalesce((p_params->>'desconto_pct')::numeric, desconto_pct),
    taxa_iva = coalesce((p_params->>'taxa_iva')::numeric, taxa_iva),
    validade_dias = coalesce((p_params->>'validade_dias')::int, validade_dias),
    notas = nullif(trim(p_params->>'notas'), ''),
    atualizado_em = now(), atualizado_por = public.pessoa_atual()
  where id = p_versao;
  delete from orcamento_linha where versao_id = p_versao;
  insert into orcamento_linha (versao_id, ordem, servico_id, servico, papel, categoria, fase, tipo, unidade, equipa, quantidade,
                               preco_tabela, preco_aplicado, custo_ext_unit, horas_pessoa, incluir)
  select p_versao, (x->>'ordem')::int, nullif(x->>'servico_id', '')::bigint, x->>'servico', nullif(trim(x->>'papel'), ''), x->>'categoria',
         x->>'fase', x->>'tipo', x->>'unidade', coalesce((x->>'equipa')::numeric, 1), coalesce((x->>'quantidade')::numeric, 1),
         nullif(x->>'preco_tabela', '')::numeric, coalesce((x->>'preco_aplicado')::numeric, 0), nullif(x->>'custo_ext_unit', '')::numeric,
         coalesce((x->>'horas_pessoa')::numeric, 0), coalesce((x->>'incluir')::boolean, true)
  from jsonb_array_elements(p_linhas) x;
end $$;

-- ── Nova revisão (mesma opção, versão seguinte) ou nova opção (letra seguinte, V01), copiando as linhas ──
create or replace function public.nova_versao(p_origem text, p_nova_opcao boolean default false, p_motivo text default null)
returns text language plpgsql set search_path = public as $$
declare o orcamento_versao%rowtype; v_opcao char(1); v_num int; v_id text; v_n int;
begin
  if not public.e_socio() then raise exception 'Só os sócios alteram orçamentos.'; end if;
  select * into o from orcamento_versao where id = p_origem;
  if not found then raise exception 'Versão não encontrada.'; end if;
  if p_nova_opcao then
    select count(distinct opcao) into v_n from orcamento_versao where orcamento_id = o.orcamento_id;
    if v_n >= 4 then raise exception 'No máximo 4 opções (A–D).'; end if;
    select chr(ascii(max(opcao)) + 1) into v_opcao from orcamento_versao where orcamento_id = o.orcamento_id;
    v_num := 1;
  else
    if exists (select 1 from orcamento_versao where orcamento_id = o.orcamento_id and opcao = o.opcao and estado = 'rascunho') then
      raise exception 'Já existe uma versão em rascunho desta opção. Continua essa.';
    end if;
    v_opcao := o.opcao;
    select max(versao) + 1 into v_num from orcamento_versao where orcamento_id = o.orcamento_id and opcao = o.opcao;
  end if;
  v_id := public.id_versao(o.orcamento_id, v_opcao, v_num);
  insert into orcamento_versao (id, orcamento_id, opcao, nome_opcao, versao, tipo, modelo, taxa_iva, imprevistos_pct, desconto_pct,
                                custo_hora, versao_origem, motivo, validade_dias, notas)
  values (v_id, o.orcamento_id, v_opcao, case when p_nova_opcao then null else o.nome_opcao end, v_num,
          case when p_nova_opcao then 'inicial' else 'revisao' end, 'TOTAL_PROJETO_V211', o.taxa_iva, o.imprevistos_pct, o.desconto_pct,
          public.custo_hora_atual(), p_origem, nullif(trim(p_motivo), ''), o.validade_dias, o.notas);
  perform public.copiar_linhas(p_origem, v_id);
  return v_id;
end $$;

-- ── Mudar estado (mesmas regras do script v2.12) ──
create or replace function public.mudar_estado_versao(p_versao text, p_estado estado_versao)
returns void language plpgsql set search_path = public as $$
declare o orcamento_versao%rowtype; v_proj text; ok boolean;
begin
  if not public.e_socio() then raise exception 'Só os sócios alteram orçamentos.'; end if;
  select * into o from orcamento_versao where id = p_versao;
  if not found then raise exception 'Versão não encontrada.'; end if;
  ok := case o.estado
    when 'rascunho' then p_estado in ('finalizado', 'cancelado')
    when 'finalizado' then p_estado in ('enviado', 'adjudicado', 'substituido', 'cancelado')
    when 'enviado' then p_estado in ('adjudicado', 'perdido', 'substituido', 'cancelado')
    when 'adjudicado' then p_estado in ('adjudicacao_anulada', 'substituido')
    else false end;
  if not ok then raise exception 'Não é possível passar de «%» para «%».', o.estado, p_estado; end if;
  if p_estado = 'finalizado' and not exists (select 1 from orcamento_linha where versao_id = p_versao and incluir) then
    raise exception 'O orçamento não tem linhas.';
  end if;
  if p_estado = 'adjudicado' and exists (select 1 from orcamento_versao where orcamento_id = o.orcamento_id and estado = 'adjudicado' and id <> p_versao) then
    raise exception 'Já há outra opção adjudicada neste orçamento. Só uma pode ser adjudicada.';
  end if;
  update orcamento_versao set estado = p_estado, atualizado_em = now(), atualizado_por = public.pessoa_atual(),
    data_envio = case when p_estado = 'enviado' then current_date else data_envio end,
    data_adjudicacao = case when p_estado = 'adjudicado' then now() when p_estado = 'adjudicacao_anulada' then null else data_adjudicacao end
  where id = p_versao;
  -- ao fechar uma revisão, as versões anteriores ainda abertas da mesma opção ficam substituídas
  if p_estado = 'finalizado' then
    update orcamento_versao set estado = 'substituido', atualizado_em = now()
    where orcamento_id = o.orcamento_id and opcao = o.opcao and versao < o.versao and estado in ('finalizado', 'enviado');
  end if;
  select projeto_id into v_proj from orcamento where id = o.orcamento_id;
  if p_estado = 'adjudicado' then
    update projeto set estado = 'adjudicado' where id = v_proj and estado in ('sem_orcamento', 'em_orcamento');
    -- as outras opções em aberto deixam de estar em jogo
    update orcamento_versao set estado = 'perdido', atualizado_em = now()
    where orcamento_id = o.orcamento_id and opcao <> o.opcao and estado in ('finalizado', 'enviado');
  elsif p_estado = 'adjudicacao_anulada' then
    update projeto set estado = 'em_orcamento' where id = v_proj and estado = 'adjudicado';
  end if;
end $$;

-- ── Mudar o nome de um projeto: o ID não muda; o nome antigo fica como alias ──
create or replace function public.renomear_projeto(p_id text, p_nome text)
returns void language plpgsql set search_path = public as $$
declare v_antigo text; v_novo text := trim(regexp_replace(coalesce(p_nome, ''), '\s+', ' ', 'g')); v_igual text;
begin
  if not public.e_socio() then raise exception 'Só os sócios mudam nomes de projetos.'; end if;
  if v_novo = '' then raise exception 'O nome não pode ficar vazio.'; end if;
  select nome into v_antigo from projeto where id = p_id;
  if not found then raise exception 'Projeto não encontrado.'; end if;
  if public.normalizar(v_antigo) = public.normalizar(v_novo) then
    update projeto set nome = v_novo where id = p_id; return;       -- só acentos/maiúsculas
  end if;
  select p.nome into v_igual from projeto p where p.nome_norm = public.normalizar(v_novo) and p.id <> p_id
  union all select p.nome from projeto_alias a join projeto p on p.id = a.projeto_id where a.texto_norm = public.normalizar(v_novo) and a.projeto_id <> p_id
  limit 1;
  if v_igual is not null then raise exception 'Já existe um projeto com este nome: «%».', v_igual; end if;
  delete from projeto_alias where projeto_id = p_id and texto_norm = public.normalizar(v_novo);
  insert into projeto_alias (texto, projeto_id) values (v_antigo, p_id) on conflict do nothing;
  update projeto set nome = v_novo where id = p_id;
end $$;
