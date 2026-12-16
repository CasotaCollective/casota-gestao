-- 0010 · Proposta ao cliente: título do serviço e texto dos direitos incluídos (opcional).
alter table orcamento_versao add column if not exists servico_proposta text;   -- ex.: «Campanha publicitária para Redes Sociais e TV»
alter table orcamento_versao add column if not exists texto_direitos text;     -- ex.: «Com direitos de imagem para Digital/Redes Sociais + Evento por 1 ano»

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
    servico_proposta = nullif(trim(p_params->>'servico_proposta'), ''),
    texto_direitos = nullif(trim(p_params->>'texto_direitos'), ''),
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
                                custo_hora, versao_origem, motivo, validade_dias, notas, descricao, servico_proposta, texto_direitos)
  values (v_id, o.orcamento_id, v_opcao, case when p_nova_opcao then null else o.nome_opcao end, v_num,
          case when p_nova_opcao then 'inicial' else 'revisao' end, 'TOTAL_PROJETO_V211', o.taxa_iva, o.imprevistos_pct, o.desconto_pct,
          public.custo_hora_atual(), p_origem, nullif(trim(p_motivo), ''), o.validade_dias, o.notas, o.descricao, o.servico_proposta, o.texto_direitos);
  perform public.copiar_linhas(p_origem, v_id);
  return v_id;
end $$;

