"""Atribuição das faturas de 2026 a projetos, a partir do ficheiro de gestão financeira (02_FATURACAO, repartições, outros proveitos).
Corre DEPOIS de importar o SAF-T de 2026 na app (Faturação → Importar SAF-T). Não mexe em faturas já atribuídas na app."""
import sys, os, glob, openpyxl
UP = sys.argv[1] if len(sys.argv) > 1 else '/mnt/user-data/uploads'
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
f = sorted(glob.glob(os.path.join(UP, '*Gest*Financeira*.xlsx')), key=os.path.getmtime)[-1]
wb = openpyxl.load_workbook(f, read_only=True, data_only=True)
q = lambda v: 'null' if v is None else (repr(round(float(v), 2)) if isinstance(v, (int, float)) else "'" + str(v).replace("'", "''") + "'")

rep = [(str(r[0]).strip(), r[2], r[3], r[4]) for r in wb['_REPARTICAO_FATURAS_2026'].iter_rows(min_row=2, values_only=True) if r and r[0]]
repartidas = {x[0] for x in rep}
linhas = [(str(r[1]).strip(), None, str(r[0]).strip(), r[3]) for r in wb['02_FATURACAO'].iter_rows(min_row=6, values_only=True)
          if r and r[1] and r[0] and str(r[1]).strip() not in repartidas]
outros, ids_class = [], []
for r in wb['_CLASSIFICACAO_RECEITAS_SAFT'].iter_rows(min_row=2, values_only=True):
    if not r or not r[1]: continue
    if r[7] == 'OUTRO_PROVEITO_FATURADO': outros.append(str(r[1]).strip())
    elif r[6] and r[7] == 'SERVICO_DE_PROJETO': ids_class.append((str(r[1]).strip(), r[6], None, r[5]))
todas = [l for l in linhas if l[0] not in {x[0] for x in ids_class} | set(outros)] + ids_class + rep
# repartições que o Excel fazia à mão (_AJUSTES_MANUAIS_PROJETOS) ou que vêm das linhas da própria fatura (iguais à migração 0023)
CORRECOES = {
    'FT 2026/32': [('PROJ-LEGACY-2026-0020', 700), ('PROJ-LEGACY-2026-0021', 300)],
    'FT 2026/47': [('PROJ-LEGACY-2026-0009', 1350), ('PROJ-LEGACY-2026-0010', 250)],
    'FT 2025/100': [('PROJ-LEGACY-2026-0060', 180)],
    'FT 2026/51': [('PROJ-LEGACY-2026-0070', 150)],
    'FT 2026/21': [('PROJ-LEGACY-2026-0008', 3750)],                      # CM Pombal: Taciturna, Cabo do Mundo, Napoleão (por esta ordem)
    'FT 2026/36': [('PROJ-LEGACY-2026-0006', 3750)],
    'FT 2026/57': [('PROJ-2026-MANUAL-CASA-VARELA-NAPOLEAO', 3750)],
    'FT 2026/52': [('PROJ-LEGACY-2026-0001', 1500), ('PROJ-LEGACY-2026-0002', 1000), ('PROJ-LEGACY-2026-0033', 500)],
    'FT 2026/61': [('PROJ-LEGACY-2026-0025', 900)],
}
todas = [l for l in todas if l[0] not in CORRECOES] + [(ft, pid, None, v) for ft, partes in CORRECOES.items() for pid, v in partes]
vals = ',\n'.join(f'({q(a)}, {q(b)}, {q(c)}, {q(d)})' for a, b, c, d in todas)
sql = f"""-- Importação de 2026 · 4/4 · Faturação: atribuir as faturas de 2026 aos projetos ({len(todas)} atribuições)
-- Corre DEPOIS de importar o SAF-T de 2026 na app (Faturação → Importar SAF-T). Não mexe em faturas já atribuídas na app.
begin;
create temp table imp_fat (fatura text, projeto_id text, projeto text, valor numeric) on commit drop;
insert into imp_fat values
{vals};
update imp_fat i set projeto_id = coalesce(
  (select p.id from projeto p where p.id = i.projeto_id),
  (select p.id from projeto p where p.nome_norm = public.normalizar(i.projeto) limit 1),
  (select a.projeto_id from projeto_alias a where a.texto_norm = public.normalizar(i.projeto) limit 1));
create temp table imp_livres on commit drop as
select f.id from fatura f where not exists (select 1 from fatura_projeto fp where fp.fatura_id = f.id) and f.classificacao = 'projeto';
-- faturas com uma só linha ficam com o valor total da fatura (o Excel guardava o valor; a fatura manda)
insert into fatura_projeto (fatura_id, projeto_id, valor)
select i.fatura, i.projeto_id, case when count(*) over (partition by i.fatura) = 1 then f.base else i.valor end
from imp_fat i join fatura f on f.id = i.fatura
where i.projeto_id is not null and i.fatura in (select id from imp_livres)
on conflict do nothing;
update fatura set classificacao = 'outro_proveito' where id in ({', '.join(q(o) for o in outros) or "''"}) and id in (select id from imp_livres);
select 'faturas atribuídas a projetos' as o_que, count(distinct fatura_id)::text as quantos from fatura_projeto
union all select 'outros proveitos', count(*)::text from fatura where classificacao = 'outro_proveito'
union all select 'por atribuir (escolher na app)', count(*)::text from fatura f where not f.anulada and f.classificacao = 'projeto' and not exists (select 1 from fatura_projeto fp where fp.fatura_id = f.id)
union all select 'projetos do Excel sem correspondência', coalesce(string_agg(distinct coalesce(projeto, '?') || ' (' || fatura || ')', ' | '), '—') from imp_fat where projeto_id is null
union all select 'faturas do Excel que não estão no SAF-T importado', coalesce(string_agg(distinct fatura, ' | '), '—') from imp_fat where fatura not in (select id from fatura);
commit;
"""
open(os.path.join(RAIZ, 'supabase', 'importacao', '4_faturacao_2026.sql'), 'w').write(sql)
print('4_faturacao_2026.sql:', len(todas), 'atribuições;', len(outros), 'outros proveitos')
