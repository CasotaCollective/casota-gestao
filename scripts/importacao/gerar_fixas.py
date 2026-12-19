"""Gera supabase/importacao/5_despesas_fixas_2026.sql a partir de scripts/importacao/fixas_2026.json.
Linhas que acabavam a 31/12/2026 passam a continuar em 2027 (sem fim); as que acabaram a meio de 2026 ficam terminadas."""
import json, os
BASE = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.abspath(os.path.join(BASE, '..', '..'))
d = json.load(open(os.path.join(BASE, 'fixas_2026.json')))
q = lambda v: 'null' if v is None else ('true' if v is True else 'false' if v is False else (repr(round(v, 5)) if isinstance(v, float) else str(v)) if isinstance(v, (int, float)) else "'" + str(v).replace("'", "''") + "'")
fim = lambda f: None if f in (None, '2026-12-31') else f
linhas = []
for x in d['estrutura']:
    linhas.append(('estrutura', x['categoria'], x['descricao'], None, 1.0, x['periodicidade'], x['valor'], x['inicio'], fim(x['fim']), False, None, x['obs']))
for x in d['pessoal']:
    taxa = 0.11875 if x['categoria'] == 'Colaboradores' and x['inicio'] >= '2026-07-01' else None
    linhas.append(('pessoal', x['categoria'], x['descricao'], x['pessoas'], x['n'], x['periodicidade'], x['valor'], x['inicio'], fim(x['fim']), True, taxa,
                   'Segurança Social patronal com redução de 50% durante 5 anos (até junho de 2031)' if taxa else x['obs']))
reais = []
for x in d['variaveis']:
    estimativa = next((v for v in reversed(x['meses']) if v), 0)
    linhas.append(('pessoal', x['categoria'], x['descricao'], x['pessoas'], 1.0, 'mensal', estimativa, '2026-01-01', None, False, None,
                   'Valor variável: estimativa mensal do grupo; o valor real de cada mês substitui-a.'))
    for i, v in enumerate(x['meses']):
        if v is not None: reais.append((x['categoria'], x['descricao'], f'2026-{i + 1:02d}-01', v))
vals = ',\n'.join('(' + ', '.join(q(c) for c in l) + ')' for l in linhas)
rvals = ',\n'.join('(' + ', '.join(q(c) for c in r) + ')' for r in reais)
sql = f"""-- Importação de 2026 · 5 · Despesas fixas e pessoal ({len(linhas)} linhas, {len(reais)} valores reais mensais). Pode correr mais do que uma vez.
-- Nunca apaga nem substitui linhas (ou valores reais) mexidas na app.
begin;
create temp table fix_manter on commit drop as
select f.id from despesa_fixa f where f.origem = 'migracao_2026'
  and (f.editado_na_app is not null or exists (select 1 from despesa_fixa_valor v where v.fixa_id = f.id and v.editado_na_app is not null));
delete from despesa_fixa_valor where fixa_id in (select id from despesa_fixa where origem = 'migracao_2026' and id not in (select id from fix_manter));
delete from despesa_fixa where origem = 'migracao_2026' and id not in (select id from fix_manter);
insert into despesa_fixa (grupo, categoria, descricao, pessoas, n_pessoas, periodicidade, valor, inicio, fim, sujeito_ss, taxa_ss, taxa_ss_fim, observacoes, origem, criado_por)
select grupo, categoria, descricao, pessoas, n::numeric, periodicidade, valor::numeric, inicio::date, fim::date, ss::boolean, taxa::numeric,
  case when taxa::numeric = 0.11875 then '2031-06-30'::date end, obs, 'migracao_2026', null from (values
{vals}
) as v(grupo, categoria, descricao, pessoas, n, periodicidade, valor, inicio, fim, ss, taxa, obs)
where not exists (select 1 from despesa_fixa f where f.id in (select id from fix_manter) and f.grupo = v.grupo and f.categoria = v.categoria
                  and f.descricao = v.descricao and f.inicio = v.inicio::date);
insert into despesa_fixa_valor (fixa_id, mes, valor)
select f.id, v.mes::date, v.valor::numeric from (values
{rvals}
) as v(categoria, descricao, mes, valor)
join despesa_fixa f on f.origem = 'migracao_2026' and f.categoria = v.categoria and f.descricao = v.descricao and f.periodicidade = 'mensal' and f.sujeito_ss = false and f.grupo = 'pessoal'
  and f.id not in (select id from fix_manter);
select 'linhas de despesas fixas e pessoal' as o_que, count(*)::text as quantos from despesa_fixa where origem = 'migracao_2026'
union all select 'valores reais mensais', count(*)::text from despesa_fixa_valor where fixa_id in (select id from despesa_fixa where origem = 'migracao_2026');
commit;
"""
open(os.path.join(RAIZ, 'supabase', 'importacao', '5_despesas_fixas_2026.sql'), 'w').write(sql)
print('5_despesas_fixas_2026.sql:', len(linhas), 'linhas,', len(reais), 'valores reais')
