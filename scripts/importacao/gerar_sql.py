"""Gera os ficheiros SQL da importação de 2026 (horas, despesas, orçamentos + ativos).
Os ficheiros são idempotentes: podem correr mais do que uma vez sem duplicar dados.
Uso: python3 scripts/importacao/gerar_sql.py  (lê scripts/importacao/dados_2026.json e tests/fixtures/*.json)"""
import json, re, datetime, os

BASE = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.abspath(os.path.join(BASE, '..', '..'))
OUT = os.path.join(RAIZ, 'supabase', 'importacao')
os.makedirs(OUT, exist_ok=True)
dados = json.load(open(os.path.join(BASE, 'dados_2026.json')))
def ler(nome, recurso):
    p = os.path.join(BASE, nome)
    return json.load(open(p if os.path.exists(p) else os.path.join(RAIZ, 'tests', 'fixtures', recurso)))
orcs = ler('orcamentos_2026.json', 'orcamentos_2026.json')
ativos = ler('ativos_2026.json', 'ativos_2026.json')

def q(v):
    if v is None: return 'null'
    if isinstance(v, bool): return 'true' if v else 'false'
    if isinstance(v, (int, float)): return repr(round(v, 4)) if isinstance(v, float) else str(v)
    return "'" + str(v).replace("'", "''") + "'"

def valores(linhas):
    return ',\n'.join('(' + ', '.join(q(x) for x in l) + ')' for l in linhas)

PROJ_MESTRA = [(x['id'], x['nome']) for x in dados.get('projetos', [])]
PROJETOS_NOVOS = ("""
-- Projetos da lista mestra do Excel que ainda não existem na app (criados durante dezembro)
insert into projeto (id, nome, exercicio_origem, tipo, estado)
select v.id, v.nome, 2026, 'cliente', 'em_producao' from (values
""" + valores(PROJ_MESTRA) + """
) as v(id, nome)
where not exists (select 1 from projeto p where p.id = v.id)
  and not exists (select 1 from projeto p where p.nome_norm = public.normalizar(v.nome))
  and not exists (select 1 from projeto_alias a where a.texto_norm = public.normalizar(v.nome));
""") if PROJ_MESTRA else ''

# A partir desta data tudo se regista só na app. Do Excel só entram os dias anteriores e as férias/feriados já marcados depois.
CORTE = '2026-12-21'
AUSENCIAS = re.compile(r'^(f[ée]rias|feriado)$', re.I)

# ───────────────────────── 1. HORAS ─────────────────────────
# nomes das horas que correspondem a categorias internas com outro nome
SINONIMOS = {'GRAVAÇÕES THIS PAGE': 'THISPAGE - GRAVAÇÕES'}
horas, banco, ofertas, ignoradas = [], [], [], []
for h in dados['horas']:
    if h['horas'] is None or h['horas'] == 0: continue
    if h['data'] >= CORTE and not (h['horas'] > 0 and AUSENCIAS.match((h['projeto'] or '').strip())):
        ignoradas.append(h); continue
    proj = (h['projeto'] or '').strip()
    proj = SINONIMOS.get(proj.upper(), proj)
    if h['horas'] < 0:
        if re.search(r'banco', proj, re.I):
            banco.append((h['pessoa'], h['data'], -h['horas'], 'acerto' if re.search(r'acerto', h['tarefa'] or '', re.I) else 'pagamento', h['tarefa']))
        else:
            ofertas.append((h['pessoa'], proj, -h['horas'], f"{h['tarefa'] or 'Oferta'} ({h['data']})"))
        continue
    fase = h['fase'] if h['fase'] in ('Pré-produção', 'Produção', 'Pós-produção') else None
    horas.append((h['pessoa'], h['data'], proj or 'SEM PROJETO (2026)', h['tarefa'], h['horas'], fase))

sql_horas = f"""-- Importação de 2026 · 1/3 · Horas ({len(horas)} registos, {len(banco)} pagamentos/acertos do banco, {len(ofertas)} ofertas de horas)
-- Gerado por scripts/importacao/gerar_sql.py a partir dos Excel oficiais. Pode correr mais do que uma vez.
-- Nunca apaga nem substitui o que foi registado ou corrigido na app. Do Excel só entram os dias antes de {CORTE}
-- (e as férias/feriados já marcados depois); a partir daí as horas registam-se só na app.
begin;
{PROJETOS_NOVOS}
-- substitui só o que veio do Excel e não foi mexido na app
delete from registo_horas where origem = 'migracao_2026' and atualizado_por is null;
delete from movimento_banco where data between '2026-01-01' and '2026-12-31' and criado_por is null;
delete from horas_oferecidas where motivo like '%(2026-%' and criado_por is null;

create temp table imp_horas (pessoa text, data date, projeto text, tarefa text, horas numeric, fase text) on commit drop;
insert into imp_horas values
{valores(horas)};

create temp table imp_alvo on commit drop as
select distinct i.projeto,
  coalesce((select p.id from projeto p where p.nome_norm = public.normalizar(i.projeto) limit 1),
           (select a.projeto_id from projeto_alias a where a.texto_norm = public.normalizar(i.projeto) limit 1)) as projeto_id,
  (select a.id from atividade_interna a where public.normalizar(a.nome) = public.normalizar(i.projeto) limit 1) as atividade_id
from imp_horas i;

do $$ declare faltam text; begin
  select string_agg(distinct projeto, ' | ') into faltam from imp_alvo where projeto_id is null and atividade_id is null;
  if faltam is not null then raise exception 'Nomes de projeto sem correspondência: %', faltam; end if;
  select string_agg(distinct i.pessoa, ' | ') into faltam from imp_horas i where not exists (select 1 from pessoa p where p.nome = i.pessoa);
  if faltam is not null then raise exception 'Pessoas sem correspondência: %', faltam; end if;
end $$;

insert into registo_horas (pessoa_id, data, horas, projeto_id, atividade_id, fase, tarefa, origem)
select p.id, i.data, sum(i.horas),
       case when a.projeto_id is not null then a.projeto_id end,
       case when a.projeto_id is null then a.atividade_id end,
       case when a.projeto_id is not null then i.fase end,
       nullif(string_agg(distinct i.tarefa, ' · '), ''), 'migracao_2026'
from imp_horas i join pessoa p on p.nome = i.pessoa join imp_alvo a on a.projeto = i.projeto
group by p.id, i.data, a.projeto_id, a.atividade_id, case when a.projeto_id is not null then i.fase end
on conflict do nothing;   -- se a app já tem esse bloco (mesma pessoa, dia, projeto e fase), fica o da app
-- blocos do Excel que alguém apagou na app não voltam
delete from registo_horas r using registo_apagado a
where r.origem = 'migracao_2026' and r.atualizado_por is null and a.tabela = 'registo_horas' and a.chave = public.chave_horas(r);

insert into movimento_banco (pessoa_id, data, horas, tipo)
select p.id, v.data::date, v.horas, v.tipo from (values
{valores([(b[0], b[1], b[2], b[3]) for b in banco])}
) as v(pessoa, data, horas, tipo) join pessoa p on p.nome = v.pessoa;

insert into horas_oferecidas (projeto_id, pessoa_id, horas, motivo)
select coalesce((select x.id from projeto x where x.nome_norm = public.normalizar(v.projeto) limit 1),
                (select a.projeto_id from projeto_alias a where a.texto_norm = public.normalizar(v.projeto) limit 1)), p.id, v.horas, v.motivo
from (values
{valores(ofertas)}
) as v(pessoa, projeto, horas, motivo) join pessoa p on p.nome = v.pessoa;

select 'registos de horas' as o_que, count(*)::text as quantos from registo_horas where origem = 'migracao_2026'
union all select 'total de horas', to_char(sum(horas), 'FM999999D00') from registo_horas where origem = 'migracao_2026'
union all select 'pagamentos/acertos do banco', count(*)::text from movimento_banco where data between '2026-01-01' and '2026-12-31' and criado_por is null
union all select 'ofertas de horas', count(*)::text from horas_oferecidas where motivo like '%(2026-%' and criado_por is null
union all select 'blocos apagados na app (não voltam)', count(*)::text from registo_apagado where tabela = 'registo_horas'
union all select 'ATENÇÃO · dias com horas da app e do Excel (ver se não estão em duplicado)', coalesce(string_agg(x, ' | '), '—') from (
  select p.nome || ' ' || to_char(r.data, 'DD/MM') x from registo_horas r join pessoa p on p.id = r.pessoa_id
  where r.data < '{CORTE}' and r.origem = 'app' and exists (select 1 from registo_horas m where m.pessoa_id = r.pessoa_id and m.data = r.data and m.origem = 'migracao_2026')
  group by p.nome, r.data order by r.data) d;
commit;
"""

# ───────────────────────── 2. DESPESAS ─────────────────────────
EQUIPA = {'pedro': 'Pedro Marques', 'rui': 'Rui Gaspar', 'telmo': 'Telmo Soares', 'manel': 'Manuel Gil', 'manuel': 'Manuel Gil',
          'miguel': 'Miguel Ferraz', 'adriana': 'Adriana Valente', 'pedro / adriana': 'Pedro Marques'}
TIPO = {'Pago pela Casota': 'pago_pela_casota', 'Adiantamento': 'adiantamento', 'Suportado por sócio': 'suportado_por_socio', 'Por pagar': 'por_pagar'}

usados = set()
def anos_de(desp):
    """Anos de amortização de um investimento: o ativo com o mesmo ID de despesa ou, se não houver, um ativo sem ID de despesa
    com o mesmo valor (± 0,05 €) que ainda não esteja ligado a outra despesa."""
    for a in ativos:
        if a.get('idDespesa') and str(a['idDespesa']).strip() == desp['id']:
            usados.add(a['codigo']); return a['vida'], a['codigo']
    for a in ativos:
        if a.get('idDespesa') or a.get('provisorio') or a['codigo'] in usados: continue
        if abs((a['valor'] or 0) - (desp['total'] or 0)) < 0.05 or abs((a['valor'] or 0) - (desp['liquido'] or 0)) < 0.05:
            usados.add(a['codigo']); return a['vida'], a['codigo']
    return 3, None

desp, externos, ligacoes, desp_ignoradas = [], set(), [], []
for d in dados['despesas']:
    if d.get('registado') and str(d['registado'])[:10] >= CORTE:
        desp_ignoradas.append(d); continue
    data = d['data']; obs = [d['obs']] if d['obs'] else []
    if not data:
        if d['mes'] and d['ano']:
            data = f"{int(d['ano'])}-{int(d['mes']):02d}-01"; obs.append('data aproximada (o ficheiro de 2026 só tinha o mês)')
        else:
            data = d['registado'] or '2026-01-01'; obs.append('data aproximada (sem data no ficheiro de 2026)')
    tipo = TIPO.get(d['tipo'], 'pago_pela_casota')
    if d['tipo'] not in TIPO: obs.append(f"tipo no ficheiro de 2026: {d['tipo']}")
    nome_pago = (d['pago_por'] or '').strip()
    pessoa = EQUIPA.get(nome_pago.lower())
    externo = None
    if tipo == 'adiantamento' and not pessoa:
        externo = nome_pago or 'Outro'
        if externo.lower().startswith('sara'): externo = 'Sara (guarda-roupa)'
        externos.add(externo)
    if tipo not in ('adiantamento', 'suportado_por_socio'): pessoa = None
    proj_txt = (d['projeto'] or '').strip()
    geral = tipo == 'suportado_por_socio' or re.fullmatch(r'(despesas gerais|pa[cç]o)', proj_txt, re.I) is not None   # pagamentos de sócios não são projeto
    investimento = d['tratamento'] == 'Investimento'
    anos, codigo = anos_de(d) if investimento else (None, None)
    if codigo: ligacoes.append((codigo, d['id']))
    total = d['total'] or 0
    nota = d['tipo_doc'] == 'Nota de crédito' or total < 0
    reemb = (d['data_reembolso'] or data) if (d['reembolsado'] or '').lower() == 'sim' else None
    desp.append((d['id'], data, (d['item'] or 'Sem descrição').strip(), d['fornecedor'], total, d['regime'] or 'Sem IVA / Isento',
                 d['liquido'] if d['liquido'] is not None else total, d['categoria'] or 'Outros', 'investimento' if investimento else 'corrente', anos,
                 tipo, pessoa, externo, None if geral else (d['id_projeto'] or None), None if geral else (proj_txt or None),
                 reemb, 'nota_credito' if nota else 'fatura', d['meio'], d['subcategoria'], '; '.join(o for o in obs if o) or None))

sql_desp = f"""-- Importação de 2026 · 2/3 · Despesas ({len(desp)} lançamentos). Todas entram com o scan BizDocs marcado como enviado.
-- Gerado por scripts/importacao/gerar_sql.py a partir dos Excel oficiais. Pode correr mais do que uma vez.
-- Nunca apaga nem substitui despesas lançadas ou corrigidas na app (nem os ativos criados ou mexidos na app).
-- Despesas registadas no Excel a partir de {CORTE} não entram: a partir daí lançam-se só na app.
begin;
{PROJETOS_NOVOS}
create temp table imp_manter on commit drop as
select id from despesa where (id like 'MIG-%' or id like 'DESP%') and editado_na_app is not null;
-- as fichas de ativo ligadas a despesas do Excel ficam; só se desliga e volta a ligar no fim (este ficheiro pode correr sozinho)
create temp table imp_ligacoes on commit drop as
select id as ativo, despesa_id from ativo
where despesa_id in (select id from despesa where (id like 'MIG-%' or id like 'DESP%') and id not in (select id from imp_manter));
update ativo set despesa_id = null where id in (select ativo from imp_ligacoes);
delete from despesa where (id like 'MIG-%' or id like 'DESP%') and id not in (select id from imp_manter);

insert into pessoa_externa (nome)
select v.nome from (values {', '.join('(' + q(e) + ')' for e in sorted(externos))}) as v(nome)
where not exists (select 1 from pessoa_externa x where x.nome = v.nome);

create temp table imp_desp (id text, data date, descricao text, fornecedor text, total numeric, regime text, liquido numeric, categoria text,
  tratamento text, anos int, tipo text, pessoa text, externo text, id_projeto text, projeto text, reembolsado date, tipo_documento text,
  meio text, subcategoria text, observacoes text) on commit drop;
insert into imp_desp values
{valores(desp)};

create temp table imp_proj on commit drop as
select distinct d.id_projeto, d.projeto,
  coalesce((select p.id from projeto p where p.id = d.id_projeto),
           (select p.id from projeto p where p.nome_norm = public.normalizar(d.projeto) limit 1),
           (select a.projeto_id from projeto_alias a where a.texto_norm = public.normalizar(d.projeto) limit 1)) as projeto_id
from imp_desp d where d.projeto is not null or d.id_projeto is not null;

do $$ declare faltam text; begin
  select string_agg(distinct coalesce(projeto, id_projeto), ' | ') into faltam from imp_proj where projeto_id is null;
  if faltam is not null then raise exception 'Projetos das despesas sem correspondência: %', faltam; end if;
end $$;

insert into despesa (id, data, fornecedor_texto, descricao, total, regime_iva, custo_liquido, categoria, tratamento, anos_amortizacao, tipo,
                     pago_por_pessoa, pago_por_externo, projeto_id, scan_bizdocs, reembolsado_em, tipo_documento, meio_pagamento, subcategoria, observacoes, criado_por)
select d.id, d.data, d.fornecedor, d.descricao, d.total, d.regime, d.liquido, d.categoria, d.tratamento, d.anos, d.tipo::tipo_pagamento,
       (select p.id from pessoa p where p.nome = d.pessoa), (select x.id from pessoa_externa x where x.nome = d.externo order by x.id limit 1),
       (select ip.projeto_id from imp_proj ip where ip.projeto is not distinct from d.projeto and ip.id_projeto is not distinct from d.id_projeto),
       true, d.reembolsado, d.tipo_documento, d.meio, d.subcategoria, d.observacoes, null
from imp_desp d where d.id not in (select id from imp_manter)
  and d.id not in (select chave from registo_apagado where tabela = 'despesa');   -- apagadas na app não voltam
update ativo a set despesa_id = l.despesa_id from imp_ligacoes l where a.id = l.ativo and exists (select 1 from despesa d where d.id = l.despesa_id);
-- despesas «por rever» no Excel (ex.: sem fatura nem pagamento): ficam registadas mas fora das contas
update despesa set por_rever = true where (id like 'MIG-%' or id like 'DESP%') and editado_na_app is null and observacoes like '%tipo no ficheiro de 2026: Por rever%';
-- categorias com outra grafia (ex.: «alugueres») passam à forma da lista
update despesa d set categoria = c.nome from categoria_despesa c where lower(d.categoria) = lower(c.nome) and d.categoria <> c.nome and (d.id like 'MIG-%' or d.id like 'DESP%') and d.editado_na_app is null;
-- permutas decididas pelos sócios: despesa paga em trabalho para outro projeto (custo na origem, receita no destino, fora do exercício)
update despesa set por_rever = false, compensa_projeto_id = 'PROJ-LEGACY-2026-0069',
  observacoes = 'Permuta: a Jenna não recebeu o cachet e usou-o para produzir connosco o videoclipe (YASMINNA - VIDEOCLIPE), a que juntou 1200 €.'
where id = 'MIG-0717' and editado_na_app is null and exists (select 1 from projeto where id = 'PROJ-LEGACY-2026-0069');

select 'despesas' as o_que, count(*)::text as quantos from despesa where id like 'MIG-%' or id like 'DESP%'
union all select 'total c/ IVA', to_char(sum(total), 'FM9999999D00') from despesa where id like 'MIG-%' or id like 'DESP%'
union all select 'custo líquido', to_char(sum(custo_liquido), 'FM9999999D00') from despesa where id like 'MIG-%' or id like 'DESP%'
union all select 'pagamentos de sócios', count(*)::text from despesa where (id like 'MIG-%' or id like 'DESP%') and tipo = 'suportado_por_socio'
union all select 'apagadas na app (não voltam)', count(*)::text from registo_apagado where tabela = 'despesa'
union all select 'adiantamentos por reembolsar', count(*)::text from despesa where (id like 'MIG-%' or id like 'DESP%') and tipo = 'adiantamento' and reembolsado_em is null
union all select 'mantidas como estão na app (corrigidas lá)', count(*)::text from imp_manter
union all select 'ATENÇÃO · possíveis duplicados (lançadas na app e também no Excel)', coalesce(string_agg(x, ' | '), '—') from (
  select a.id || ' = ' || m.id || ' (' || to_char(a.total, 'FM999990D00') || ' €)' x from despesa a join despesa m
    on m.id like any (array['MIG-%', 'DESP%']) and m.total = a.total and abs(m.data - a.data) <= 3
  where a.id not like 'MIG-%' and a.id not like 'DESP%' and a.data < '{CORTE}') d;
commit;
"""

# ───────────────────────── 3. ORÇAMENTOS + ATIVOS ─────────────────────────
ESTADO = {'Rascunho': 'rascunho', 'Finalizado': 'finalizado', 'Enviado': 'enviado', 'Adjudicado': 'adjudicado', 'Substituído': 'substituido',
          'Perdido': 'perdido', 'Cancelado': 'cancelado', 'Adjudicação anulada': 'adjudicacao_anulada'}
TIPO_V = {'Inicial': 'inicial', 'Baseline': 'baseline', 'Pós-adjudicação / aditamento': 'aditamento', 'Revisão': 'revisao'}
por_orc = {}
for v in orcs: por_orc.setdefault(v['ID_ORCAMENTO'], []).append(v)
orc_rows, ver_rows, lin_rows = [], [], []
for oid, vs in por_orc.items():
    vs.sort(key=lambda v: v['VERSAO'])
    pid = next((v['ID_PROJETO'] for v in vs if v['ID_PROJETO']), None)
    ultimo = vs[-1]
    orc_rows.append((oid, pid, ultimo['PROJETO'], ultimo['CLIENTE'], str(vs[0]['DATA'])[:10]))
    adjud = [v for v in vs if v['ESTADO'] == 'Adjudicado']
    for v in vs:
        est = ESTADO[v['ESTADO']]
        if est == 'adjudicado' and v is not adjud[-1]: est = 'substituido'      # aditamentos posteriores substituem a adjudicação anterior
        n = int(re.sub(r'\D', '', v['VERSAO']) or 1)
        ver_rows.append((v['ID_VERSAO'], oid, n, est, TIPO_V.get(v.get('TIPO_VERSAO'), 'inicial'),
                         v.get('MODELO_FINANCEIRO') if v.get('MODELO_FINANCEIRO') == 'TOTAL_PROJETO_V211' else 'LEGADO',
                         v.get('TAXA_IVA') or 0.23, v.get('IMPREVISTOS_PCT') or 0, v.get('DESCONTO_PCT') or 0, v.get('CUSTO_HORA_PLANEAMENTO') or 24,
                         v.get('VERSAO_ORIGEM'), v.get('MOTIVO_REVISAO'), str(v['DATA_ADJUDICACAO'])[:19] if v.get('DATA_ADJUDICACAO') else None,
                         v.get('OBSERVACOES'), str(v.get('ULTIMA_ATUALIZACAO') or v['DATA'])[:19]))
        for l in v['linhas']:
            tit = mes = terr = None
            papel = l['PAPEL_DETALHE']
            if l['TIPO'] in ('Direitos Casota', 'Direitos terceiros') and papel and ' · ' in str(papel):
                partes = [x.strip() for x in str(papel).split(' · ')]
                tit = partes[0] or None
                mes = int(partes[1]) if len(partes) > 1 and partes[1].isdigit() else None
                terr = partes[2] if len(partes) > 2 else None
                papel = None
            lin_rows.append((v['ID_VERSAO'], int(l['ORDEM'] or 0), l['SERVICO'], papel, l['CATEGORIA'], l['FASE'], l['TIPO'], l['UNIDADE'],
                             l['EQUIPA'] or 0, l['QUANTIDADE'] or 0, l['PRECO_TABELA'], l['PRECO_APLICADO'] or 0, l['CUSTO_EXT_UNIT'],
                             l['HORAS_PESSOA'] or 0, tit, mes, terr))

# portes DHL (150 €) da fatura CVP 420046043 repartidos pelos 6 ativos dessa fatura (igual à migração 0029)
PORTES = {'2026.00020': (2482.78, 2555.52), '2026.00021': (740.42, 762.11), '2026.00022': (676.69, 696.51),
          '2026.00023': (137.86, 141.90), '2026.00024': (569.02, 585.69), '2026.00025': (513.54, 528.58)}
for x in ativos:
    if x['codigo'] in PORTES and abs((x['valor'] or 0) - PORTES[x['codigo']][0]) < 0.005: x['valor'] = PORTES[x['codigo']][1]
at_rows = [(a['codigo'], a['descricao'], a['valor'], a['vida'], a['inicio'], a['acumTOC2025'], a['tipoPagamento'] == 'Suportado por sócio', bool(a.get('provisorio')), a['confirmada2026'])
           for a in ativos]

bloco_ativos = f"""-- cadastro de ativos (amortizações de 2026); os ativos criados ou mexidos na app (confirmados, vendidos, corrigidos) ficam como estão
create temp table at_manter on commit drop as
select id from ativo where id in ({', '.join(q(a[0]) for a in at_rows)}) and (criado_por is not null or editado_na_app is not null
  or exists (select 1 from amortizacao_confirmada c where c.ativo_id = ativo.id and c.editado_na_app is not null));
delete from amortizacao_confirmada where ativo_id in ({', '.join(q(a[0]) for a in at_rows)}) and ativo_id not in (select id from at_manter);
delete from ativo where id in ({', '.join(q(a[0]) for a in at_rows)}) and id not in (select id from at_manter);
insert into ativo (id, descricao, valor, vida_anos, inicio, acumulada_toc_inicial, suportado_por_socio, provisorio)
select id, descricao, valor::numeric, vida::numeric, inicio::date, acum::numeric, socio::boolean, prov::boolean from (values
{valores([a[:8] for a in at_rows])}
) as v(id, descricao, valor, vida, inicio, acum, socio, prov) where v.id not in (select id from at_manter)
  and v.id not in (select chave from registo_apagado where tabela = 'ativo');   -- apagados ou passados a custo na app não voltam
insert into amortizacao_confirmada (ativo_id, exercicio, valor)
select v.id, 2026, v.valor::numeric from (values {', '.join('(' + q(a[0]) + ', ' + q(a[8]) + ')' for a in at_rows if a[8] is not None) or "(null::text, null::numeric)"}) as v(id, valor)
where v.id is not null and v.id not in (select id from at_manter) and exists (select 1 from ativo x where x.id = v.id) on conflict do nothing;
update ativo a set despesa_id = v.despesa from (values {', '.join('(' + q(c) + ', ' + q(d) + ')' for c, d in ligacoes) or "(null::text, null::text)"}) as v(ativo, despesa)
where a.id = v.ativo and a.id not in (select id from at_manter) and exists (select 1 from despesa d where d.id = v.despesa) and not exists (select 1 from ativo x where x.despesa_id = v.despesa);

"""

sql_orc = f"""-- Importação de 2026 · 3/3 · Orçamentos ({len(orc_rows)} orçamentos, {len(ver_rows)} versões, {len(lin_rows)} linhas) e cadastro de ativos ({len(at_rows)})
-- Gerado por scripts/importacao/gerar_sql.py a partir dos Excel oficiais. Pode correr mais do que uma vez.
begin;
-- reimportação limpa
create temp table imp_ids (id text) on commit drop;
insert into imp_ids values {', '.join('(' + q(o[0]) + ')' for o in orc_rows)};
-- orçamentos mexidos na app (nova versão, linhas, estado) ficam como estão
delete from imp_ids where id in (select orcamento_id from orcamento_versao where atualizado_por is not null);
update orcamento_versao set estado = 'rascunho' where orcamento_id in (select id from imp_ids);
delete from orcamento_linha where versao_id in (select id from orcamento_versao where orcamento_id in (select id from imp_ids));
delete from orcamento_versao where orcamento_id in (select id from imp_ids);
delete from orcamento where id in (select id from imp_ids);

create temp table imp_orc (id text, projeto_id text, projeto text, cliente text, criado date) on commit drop;
insert into imp_orc values
{valores(orc_rows)};

-- clientes que ainda não existem
insert into cliente (nome) select distinct i.cliente from imp_orc i
where i.cliente is not null and not exists (select 1 from cliente c where c.nome_norm = public.normalizar(i.cliente));

-- projetos dos rascunhos que ainda não existiam (orçamento sem projeto no Excel)
update imp_orc i set projeto_id = coalesce(
  (select p.id from projeto p where p.id = i.projeto_id),
  (select p.id from projeto p where p.nome_norm = public.normalizar(i.projeto) limit 1),
  (select a.projeto_id from projeto_alias a where a.texto_norm = public.normalizar(i.projeto) limit 1));
insert into projeto (nome, exercicio_origem, tipo, estado, cliente_id)
select i.projeto, 2026, 'cliente', 'em_orcamento', (select c.id from cliente c where c.nome_norm = public.normalizar(i.cliente))
from imp_orc i where i.projeto_id is null and i.id in (select id from imp_ids);
update imp_orc i set projeto_id = (select p.id from projeto p where p.nome_norm = public.normalizar(i.projeto) limit 1) where i.projeto_id is null;

insert into orcamento (id, projeto_id, cliente_id, criado_em, criado_por)
select i.id, i.projeto_id, (select c.id from cliente c where c.nome_norm = public.normalizar(i.cliente)), i.criado, null from imp_orc i where i.id in (select id from imp_ids);

create temp table imp_ver (id text, orcamento_id text, versao int, estado text, tipo text, modelo text, taxa_iva numeric, imprevistos numeric,
  desconto numeric, custo_hora numeric, origem text, motivo text, data_adj timestamptz, notas text, atualizado timestamptz) on commit drop;
insert into imp_ver values
{valores(ver_rows)};
delete from imp_ver where orcamento_id not in (select id from imp_ids);
-- primeiro em rascunho (para poder pôr as linhas), depois o estado verdadeiro
insert into orcamento_versao (id, orcamento_id, opcao, versao, estado, tipo, modelo, taxa_iva, imprevistos_pct, desconto_pct, custo_hora, motivo, notas, atualizado_em, atualizado_por)
select id, orcamento_id, 'A', versao, 'rascunho', tipo, modelo::modelo_financeiro, taxa_iva, imprevistos, desconto, custo_hora, motivo, notas, atualizado, null from imp_ver order by orcamento_id, versao;
update orcamento_versao v set versao_origem = i.origem from imp_ver i where v.id = i.id and i.origem in (select id from imp_ver);

insert into orcamento_linha (versao_id, ordem, servico_id, servico, papel, categoria, fase, tipo, unidade, equipa, quantidade, preco_tabela, preco_aplicado,
                             custo_ext_unit, horas_pessoa, incluir, direitos_titular, direitos_meses, direitos_territorio)
select v.versao, v.ordem::int, (select s.id from servico_catalogo s where s.servico = v.servico and s.fase = v.fase), v.servico, v.papel::text, v.categoria, v.fase, v.tipo,
       v.unidade, v.equipa::numeric, v.quantidade::numeric, v.preco_tabela::numeric, v.preco::numeric, v.custo_ext::numeric, v.horas::numeric, true,
       v.titular::text, v.meses::int, v.territorio::text
from (values
{valores(lin_rows)}
) as v(versao, ordem, servico, papel, categoria, fase, tipo, unidade, equipa, quantidade, preco_tabela, preco, custo_ext, horas, titular, meses, territorio)
where v.versao in (select id from imp_ver);

update orcamento_versao v set estado = i.estado::estado_versao, data_adjudicacao = i.data_adj from imp_ver i where v.id = i.id;
update projeto p set estado = 'adjudicado' where estado in ('sem_orcamento', 'em_orcamento')
  and exists (select 1 from orcamento o join orcamento_versao v on v.orcamento_id = o.id where o.projeto_id = p.id and v.estado = 'adjudicado');
update projeto p set estado = 'em_orcamento' where estado = 'sem_orcamento' and exists (select 1 from orcamento o where o.projeto_id = p.id);

{bloco_ativos}
select 'orçamentos' as o_que, count(*)::text as quantos from orcamento where id in (select id from imp_ids)
union all select 'versões', count(*)::text from orcamento_versao where orcamento_id in (select id from imp_ids)
union all select 'linhas', count(*)::text from orcamento_linha where versao_id in (select v.id from orcamento_versao v where v.orcamento_id in (select id from imp_ids))
union all select 'ativos', count(*)::text from ativo where id in ({', '.join(q(a[0]) for a in at_rows)});
commit;
"""

gp = os.path.join(BASE, 'gestao_2026.json')
gestao = json.load(open(gp if os.path.exists(gp) else os.path.join(RAIZ, 'tests', 'fixtures', 'gestao_2026.json')))
# apoios associados a um projeto (só para ler na ficha; o 20_TRATAMENTO_RENTABILIDADE liga o apoio da DGArtes ao KHANA_DGARTES)
LIGAR = {'khana': 'PROJ-LEGACY-2026-0049'}
proj_de = lambda o: next((pid for k, pid in LIGAR.items() if k in f"{o['descricao']} {o['entidade'] or ''}".lower()), None)
prov_rows = [(o['data'], o['entidade'], o['descricao'], o['valor'], o['observacoes'], proj_de(o)) for o in gestao['outros_proveitos']]
prev_rows = [(x['id'], x['adjudicado'], x['horas'], x['pre'], x['prod'], x['pos']) for x in gestao['previsto']]
sql_gestao = f"""-- Importação de 2026 · 6 · Outros proveitos ({len(prov_rows)}), valores previstos por projeto ({len(prev_rows)}) e cadastro de ativos ({len(at_rows)}, dos quais {sum(1 for a in at_rows if a[7])} provisórios)
-- Gerado por scripts/importacao/gerar_sql.py a partir do ficheiro de gestão financeira. Pode correr mais do que uma vez.
begin;
delete from outro_proveito where origem = 'migracao_2026' and editado_na_app is null;
insert into outro_proveito (data, entidade, descricao, valor, observacoes, projeto_id, origem, criado_por)
select v.data::date, v.entidade::text, v.descricao::text, v.valor::numeric, v.obs::text, (select p.id from projeto p where p.id = v.proj), 'migracao_2026', null from (values
{valores(prov_rows)}
) as v(data, entidade, descricao, valor, obs, proj)
where not exists (select 1 from outro_proveito o where o.origem = 'migracao_2026' and o.data = v.data::date and o.descricao = v.descricao::text);

delete from projeto_previsto where origem = 'migracao_2026' and editado_na_app is null;
insert into projeto_previsto (projeto_id, adjudicado, horas_previstas, horas_pre, horas_prod, horas_pos, origem)
select v.id, v.adj::numeric, v.horas::numeric, v.pre::numeric, v.prod::numeric, v.pos::numeric, 'migracao_2026' from (values
{valores(prev_rows)}
) as v(id, adj, horas, pre, prod, pos)
where exists (select 1 from projeto p where p.id = v.id) and not exists (select 1 from projeto_previsto x where x.projeto_id = v.id);

{bloco_ativos}
select 'outros proveitos' as o_que, to_char(sum(valor), 'FM9999999D00') as quantos from outro_proveito where origem = 'migracao_2026'
union all select 'projetos com previsto', count(*)::text from projeto_previsto where origem = 'migracao_2026'
union all select 'ativos', count(*)::text from ativo where id in ({', '.join(q(a[0]) for a in at_rows)})
union all select 'ativos provisórios', count(*)::text from ativo where provisorio;
commit;
"""

for nome, txt in [('1_horas_2026.sql', sql_horas), ('2_despesas_2026.sql', sql_desp), ('3_orcamentos_ativos_2026.sql', sql_orc), ('6_gestao_2026.sql', sql_gestao)]:
    open(os.path.join(OUT, nome), 'w').write(txt)
    print(nome, f'{len(txt) / 1024:.0f} KB')
print('externos:', sorted(externos), '| investimentos ligados a ativos:', len(ligacoes))
if ignoradas: print(f'ATENÇÃO: {len(ignoradas)} linhas de horas do Excel a partir de {CORTE} não entram (registar na app):', sorted({(h["pessoa"], h["data"]) for h in ignoradas}))
if desp_ignoradas: print(f'ATENÇÃO: {len(desp_ignoradas)} despesas registadas no Excel a partir de {CORTE} não entram (lançar na app):', [(d["id"], d["registado"], d["total"]) for d in desp_ignoradas])
