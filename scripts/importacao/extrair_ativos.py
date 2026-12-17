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
                'confirmada2026': g(r, 'Amortização confirmada'), 'acumTOC2025': g(r, 'Depreciação acumulada a 31/12/2025 · TOConline'), 'provisorio': False})

# Investimentos lançados só no ficheiro de gestão (folha _BASE_GESTAO) que ainda não estão no cadastro: entram como provisórios
# (estimativa de gestão, a confirmar com a contabilidade), com a vida útil indicada na gestão (3 anos se não houver).
ligados = {str(a['idDespesa']) for a in out if a['idDespesa']}
rb = list(wb['_BASE_GESTAO'].iter_rows(values_only=True))
hb = {k: i for i, k in enumerate(rb[0])}
gb = lambda r, k: r[hb[k]] if k in hb and hb[k] < len(r) else None
for r in rb[1:]:
    gid = gb(r, 'ID')
    if not gid or not str(gid).startswith('GEST') or gb(r, 'Tratamento') != 'Investimento': continue
    if str(gid) in ligados or gb(r, 'Sinalização') == 'Reclassificado' or str(gb(r, 'Validação gestão') or '').startswith('Excluído'): continue
    out.append({'codigo': str(gid), 'descricao': gb(r, 'Item'), 'valor': gb(r, 'Custo líquido'), 'vida': gb(r, 'Vida útil estimada · anos') or 3,
                'inicio': iso(gb(r, 'Data')), 'tipoPagamento': gb(r, 'Tipo pagamento'), 'idDespesa': None, 'confirmada2026': None, 'acumTOC2025': None, 'provisorio': True})
json.dump(out, open(OUT, 'w'), ensure_ascii=False)
print(os.path.basename(f), len(out), 'ativos', sum(a['provisorio'] for a in out), 'provisórios')
