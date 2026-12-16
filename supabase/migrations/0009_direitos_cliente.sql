-- 0009 · Direitos com titular/duração/território, descrição para o cliente e dados do cliente.
alter table orcamento_linha add column if not exists direitos_titular text;
alter table orcamento_linha add column if not exists direitos_meses int;
alter table orcamento_linha add column if not exists direitos_territorio text;
alter table orcamento_versao add column if not exists descricao text;           -- texto que aparece na proposta ao cliente
alter table cliente add column if not exists morada text;
alter table cliente add column if not exists email text;
alter table cliente add column if not exists telefone text;
alter table cliente add column if not exists contacto text;                     -- pessoa de contacto

create or replace function public.copiar_linhas(p_de text, p_para text) returns void language sql as $$
  insert into orcamento_linha (versao_id, ordem, servico_id, servico, papel, categoria, fase, tipo, unidade, equipa, quantidade,
                               preco_tabela, preco_aplicado, custo_ext_unit, horas_pessoa, incluir, direitos_titular, direitos_meses, direitos_territorio)
  select p_para, ordem, servico_id, servico, papel, categoria, fase, tipo, unidade, equipa, quantidade,
         preco_tabela, preco_aplicado, custo_ext_unit, horas_pessoa, incluir, direitos_titular, direitos_meses, direitos_territorio
  from orcamento_linha where versao_id = p_de order by ordem
$$;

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
    descricao = nullif(trim(p_params->>'descricao'), ''),
    atualizado_em = now(), atualizado_por = public.pessoa_atual()
  where id = p_versao;
  delete from orcamento_linha where versao_id = p_versao;
  insert into orcamento_linha (versao_id, ordem, servico_id, servico, papel, categoria, fase, tipo, unidade, equipa, quantidade,
                               preco_tabela, preco_aplicado, custo_ext_unit, horas_pessoa, incluir, direitos_titular, direitos_meses, direitos_territorio)
  select p_versao, (x->>'ordem')::int, nullif(x->>'servico_id', '')::bigint, x->>'servico', nullif(trim(x->>'papel'), ''), x->>'categoria',
         x->>'fase', x->>'tipo', x->>'unidade', coalesce((x->>'equipa')::numeric, 1), coalesce((x->>'quantidade')::numeric, 1),
         nullif(x->>'preco_tabela', '')::numeric, coalesce((x->>'preco_aplicado')::numeric, 0), nullif(x->>'custo_ext_unit', '')::numeric,
         coalesce((x->>'horas_pessoa')::numeric, 0), coalesce((x->>'incluir')::boolean, true),
         nullif(trim(x->>'direitos_titular'), ''), nullif(x->>'direitos_meses', '')::int, nullif(trim(x->>'direitos_territorio'), '')
  from jsonb_array_elements(p_linhas) x;
end $$;

-- nova_versao também passa a copiar a descrição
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
                                custo_hora, versao_origem, motivo, validade_dias, notas, descricao)
  values (v_id, o.orcamento_id, v_opcao, case when p_nova_opcao then null else o.nome_opcao end, v_num,
          case when p_nova_opcao then 'inicial' else 'revisao' end, 'TOTAL_PROJETO_V211', o.taxa_iva, o.imprevistos_pct, o.desconto_pct,
          public.custo_hora_atual(), p_origem, nullif(trim(p_motivo), ''), o.validade_dias, o.notas, o.descricao);
  perform public.copiar_linhas(p_origem, v_id);
  return v_id;
end $$;

-- Dados do cliente de um orçamento (cria o cliente se for novo; nome repetido reaproveita o existente)
create or replace function public.guardar_cliente_orcamento(p_orc text, p_cliente jsonb)
returns uuid language plpgsql set search_path = public as $$
declare v_id uuid; v_nome text := trim(coalesce(p_cliente->>'nome', ''));
begin
  if not public.e_socio() then raise exception 'Só os sócios alteram orçamentos.'; end if;
  if v_nome = '' then update orcamento set cliente_id = null where id = p_orc; return null; end if;
  select id into v_id from cliente where nome_norm = public.normalizar(v_nome);
  if v_id is null then insert into cliente (nome) values (v_nome) returning id into v_id; end if;
  update cliente set nome = v_nome, nif = nullif(trim(p_cliente->>'nif'), ''), morada = nullif(trim(p_cliente->>'morada'), ''),
    email = nullif(trim(p_cliente->>'email'), ''), telefone = nullif(trim(p_cliente->>'telefone'), ''), contacto = nullif(trim(p_cliente->>'contacto'), '')
  where id = v_id;
  update orcamento set cliente_id = v_id where id = p_orc;
  update projeto set cliente_id = v_id where id = (select projeto_id from orcamento where id = p_orc) and cliente_id is null;
  return v_id;
end $$;
