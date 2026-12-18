"""Ficheiro de gestão financeira → JSON: outros proveitos (08_PROVEITOS) e valores previstos por projeto (01_PROJETOS: adjudicado e horas previstas)."""
import json, sys, os, glob, datetime, openpyxl
UP = sys.argv[1] if len(sys.argv) > 1 else '/mnt/user-data/uploads'
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), 'gestao_2026.json')
f = sorted(glob.glob(os.path.join(UP, '*Gest*Financeira*.xlsx')), key=os.path.getmtime)[-1]
wb = openpyxl.load_workbook(f, read_only=True, data_only=True)
iso = lambda d: d.date().isoformat() if isinstance(d, datetime.datetime) else d
num = lambda v: float(v) if isinstance(v, (int, float)) else None

prov = []
rows = list(wb['08_PROVEITOS'].iter_rows(values_only=True))
ih = next(i for i, r in enumerate(rows) if r and r[0] == 'Data')
for r in rows[ih + 1:]:
    if not r or not isinstance(r[0], datetime.datetime) or num(r[3]) is None: continue
    prov.append({'data': iso(r[0]), 'entidade': r[1], 'descricao': r[2] or 'Outro proveito', 'valor': num(r[3]), 'observacoes': r[6] if len(r) > 6 else None})

prev = []
rows = list(wb['01_PROJETOS'].iter_rows(values_only=True))
ih = next(i for i, r in enumerate(rows) if r and r[0] == 'Cliente' and r[1] == 'Projeto')
h = {k: i for i, k in enumerate(rows[ih]) if k}
for r in rows[ih + 1:]:
    pid = r[h['ID_PROJETO']] if len(r) > h['ID_PROJETO'] else None
    if not pid: continue
    prev.append({'id': str(pid), 'adjudicado': num(r[h['Adjudicado s/IVA']]), 'horas': num(r[h['Horas previstas']]),
                 'pre': num(r[h['Pré · previstas']]), 'prod': num(r[h['Produção · previstas']]), 'pos': num(r[h['Pós · previstas']])})
# totais do 00_RESUMO (para o teste confirmar que a app chega aos mesmos números)
resumo = {}
for r in wb['00_RESUMO'].iter_rows(values_only=True):
    if r and isinstance(r[0], str) and len(r) > 1 and isinstance(r[1], (int, float)): resumo.setdefault(r[0].strip(), float(r[1]))
json.dump({'outros_proveitos': prov, 'previsto': prev, 'resumo': resumo}, open(OUT, 'w'), ensure_ascii=False)
print(os.path.basename(f), len(prov), 'outros proveitos', round(sum(p['valor'] for p in prov), 2), '€ |', len(prev), 'projetos com previsto')
