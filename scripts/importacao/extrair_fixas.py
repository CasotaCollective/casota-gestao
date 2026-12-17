"""Despesas fixas e pessoal do ficheiro de gestão financeira (04_DESPESAS_FIXAS, 05_PESSOAL) → JSON."""
import json, sys, os, glob, datetime, openpyxl
UP = sys.argv[1] if len(sys.argv) > 1 else '/mnt/user-data/uploads'
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), 'fixas_2026.json')
f = sorted(glob.glob(os.path.join(UP, '*Gest*Financeira*.xlsx')), key=os.path.getmtime)[-1]
wb = openpyxl.load_workbook(f, read_only=True, data_only=True)
iso = lambda d: d.date().isoformat() if isinstance(d, datetime.datetime) else None
PER = {'Mensal': 'mensal', 'Trimestral': 'trimestral', 'Semestral': 'semestral', 'Anual': 'anual', 'Único': 'unico', 'Unico': 'unico'}
out = {'estrutura': [], 'pessoal': [], 'variaveis': [], 'resumo': {}}
rows = list(wb['04_DESPESAS_FIXAS'].iter_rows(values_only=True))
for r in rows[5:15]:
    if r and r[0]: out['resumo'][r[0]] = [float(x or 0) for x in r[1:13]]
for r in rows[19:]:
    if not r or not r[0] or not r[2] or r[3] is None or not iso(r[5]): continue
    out['estrutura'].append({'categoria': r[0], 'descricao': r[1] or f'{r[0]} (sem nome)', 'periodicidade': PER[r[2]], 'valor': float(r[3]), 'inicio': iso(r[5]), 'fim': iso(r[6]), 'obs': r[8]})
rows = list(wb['05_PESSOAL'].iter_rows(values_only=True))
for r in rows[11:71]:
    if not r or not r[0] or not r[2] or r[5] is None or not iso(r[6]): continue
    out['pessoal'].append({'categoria': r[0], 'pessoas': r[1], 'descricao': r[2], 'n': float(r[3] or 1), 'periodicidade': PER.get(r[4], 'mensal'), 'valor': float(r[5]), 'inicio': iso(r[6]), 'fim': iso(r[7]), 'obs': r[9]})
for r in rows[73:90]:
    if not r or not r[0] or not r[2]: continue
    out['variaveis'].append({'categoria': r[0], 'pessoas': (r[1] or '').strip(), 'descricao': r[2], 'meses': [float(x) if isinstance(x, (int, float)) else None for x in r[6:18]]})
json.dump(out, open(OUT, 'w'), ensure_ascii=False)
print(os.path.basename(f), {k: len(v) for k, v in out.items()})
for v in out['variaveis']: print(v['categoria'], v['descricao'], v['meses'])
