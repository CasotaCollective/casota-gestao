"""Cadastro de ativos do ficheiro de gestão financeira (folha _CADASTRO_ATIVOS) → JSON para a importação."""
import json, sys, os, glob, datetime, openpyxl
UP = sys.argv[1] if len(sys.argv) > 1 else '/mnt/user-data/uploads'
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), 'ativos_2026.json')
f = sorted(glob.glob(os.path.join(UP, '*Gest*Financeira*.xlsx')), key=os.path.getmtime)[-1]
wb = openpyxl.load_workbook(f, read_only=True, data_only=True)
rows = list(wb['_CADASTRO_ATIVOS'].iter_rows(values_only=True))
h = {k: i for i, k in enumerate(rows[0])}
g = lambda r, k: r[h[k]] if k in h and h[k] < len(r) else None
iso = lambda d: d.date().isoformat() if isinstance(d, datetime.datetime) else d
out = []
for r in rows[1:]:
    if not r or not g(r, 'Código ativo'): continue
    out.append({'codigo': str(g(r, 'Código ativo')), 'descricao': g(r, 'Descrição'), 'valor': g(r, 'Valor aquisição'), 'vida': g(r, 'Vida útil · anos'),
                'inicio': iso(g(r, 'Início depreciação') or g(r, 'Data aquisição')), 'tipoPagamento': g(r, 'Tipo pagamento'), 'idDespesa': g(r, 'ID despesa'),
                'confirmada2026': g(r, 'Amortização confirmada'), 'acumTOC2025': g(r, 'Depreciação acumulada a 31/12/2025 · TOConline')})
json.dump(out, open(OUT, 'w'), ensure_ascii=False)
print(os.path.basename(f), len(out), 'ativos')
