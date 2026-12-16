"""Extrai versões de orçamento (cabeçalho + linhas) do Excel oficial para JSON de teste."""
import openpyxl, warnings, json, sys, datetime
warnings.filterwarnings("ignore")
src, out = sys.argv[1], sys.argv[2]
wb = openpyxl.load_workbook(src, data_only=True, read_only=True)
def rows(sh):
    it = wb[sh].iter_rows(min_row=3, values_only=True)
    hdr = [h for h in next(it)]
    for r in it:
        if r and r[0]:
            yield {hdr[i]: (v.isoformat() if isinstance(v, (datetime.date, datetime.datetime)) else v) for i, v in enumerate(r) if i < len(hdr) and hdr[i]}
vers = {r['ID_VERSAO']: {**r, 'linhas': []} for r in rows('02_ORCAMENTOS')}
for l in rows('03_LINHAS_ORCAMENTO'):
    if l['ID_VERSAO'] in vers: vers[l['ID_VERSAO']]['linhas'].append(l)
json.dump(list(vers.values()), open(out, 'w'), ensure_ascii=False, indent=1)
print(len(vers), 'versões;', sum(len(v['linhas']) for v in vers.values()), 'linhas')
