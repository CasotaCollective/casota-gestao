"""Lê os Excel oficiais de 2026 (só leitura) e grava os dados brutos em JSON para a importação."""
import json, sys, datetime, os, glob, openpyxl
UP = sys.argv[1] if len(sys.argv) > 1 else '/mnt/user-data/uploads'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'scripts/importacao/dados_2026.json'
iso = lambda d: d.date().isoformat() if isinstance(d, datetime.datetime) else (d.isoformat() if isinstance(d, datetime.date) else None)
num = lambda x: float(x) if isinstance(x, (int, float)) else None

def achar(padrao):
    """Aceita os nomes originais ou os de uma nova transferência do Google Sheets (ex.: «Registo_Horas…(1).xlsx»)."""
    c = sorted(glob.glob(os.path.join(UP, f'*{padrao}*.xlsx')), key=os.path.getmtime)
    if not c: raise SystemExit(f'Não encontrei o ficheiro «{padrao}» em {UP}')
    return os.path.basename(c[-1])

CORRIGIR_DESDE = datetime.date(2026, 12, 1)   # só se corrige o mês que ainda não está fechado
DIAS = {'SEGUNDA': 0, 'TERÇA': 1, 'TERCA': 1, 'QUARTA': 2, 'QUINTA': 3, 'SEXTA': 4, 'SÁBADO': 5, 'SABADO': 5, 'DOMINGO': 6}

def data_certa(r):
    """Se a data e o dia da semana escrito ao lado não batem (ex.: semana toda lançada com a data de segunda),
    usa o dia da semana dentro da mesma semana e avisa."""
    d = r[1].date()
    dia = DIAS.get(str(r[2] or '').strip().upper())
    if dia is None or dia == d.weekday(): return d.isoformat()
    if d < CORRIGIR_DESDE: return d.isoformat()          # meses já fechados e conferidos com o Excel: não se mexe
    if dia > d.weekday():
        nova = d + datetime.timedelta(days=dia - d.weekday())
        print(f'ATENÇÃO · data corrigida pelo dia da semana: {r[0]} {d.isoformat()} ({r[2]}) → {nova.isoformat()} · {r[3]} {r[5]} h')
        return nova.isoformat()
    print(f'ATENÇÃO · data e dia da semana não batem (não corrigido): {r[0]} {d.isoformat()} ({r[2]}) · {r[3]} {r[5]} h')
    return d.isoformat()

def horas(ficheiro):
    wb = openpyxl.load_workbook(f'{UP}/{ficheiro}', read_only=True, data_only=True)
    out = []
    for r in wb['EXPORT_HORAS'].iter_rows(min_row=2, values_only=True):
        if not r or not r[0] or not isinstance(r[1], datetime.datetime): continue
        if str(r[0]).upper().startswith(('TOTAL', 'HORAS POR')): continue
        out.append({'pessoa': str(r[0]).strip(), 'data': data_certa(r), 'projeto': (str(r[3]).strip() if r[3] else None),
                    'tarefa': (str(r[4]).strip() if r[4] else None), 'horas': num(r[5]), 'fase': (str(r[6]).strip() if r[6] else None)})
    return out

def despesas(ficheiro):
    wb = openpyxl.load_workbook(f'{UP}/{ficheiro}', read_only=True, data_only=True)
    ws = wb['BASE_DESPESAS']; rows = list(ws.iter_rows(values_only=True))
    h = list(rows[4]); ix = {k: i for i, k in enumerate(h)}
    g = lambda r, k: r[ix[k]] if ix[k] < len(r) else None
    out = []
    for r in rows[5:]:
        if not r or not r[0]: continue
        out.append({'id': str(r[0]).strip(), 'data': iso(g(r, 'Data')), 'registado': iso(g(r, 'Registado em')), 'item': g(r, 'Item'), 'fornecedor': g(r, 'Fornecedor'),
                    'projeto': g(r, 'Projeto'), 'id_projeto': g(r, 'ID_PROJETO'), 'categoria': g(r, 'Categoria'), 'subcategoria': g(r, 'Subcategoria'),
                    'total': num(g(r, 'Valor total')), 'regime': g(r, 'Regime IVA'), 'liquido': num(g(r, 'Custo líquido')), 'tipo': g(r, 'Tipo pagamento'),
                    'meio': g(r, 'Meio pagamento'), 'pago_por': g(r, 'Pago / adiantado por'), 'iban': g(r, 'IBAN reembolso'), 'reembolsado': g(r, 'Reembolsado?'),
                    'data_reembolso': iso(g(r, 'Data reembolso')), 'bizdocs': g(r, 'BizDocs?'), 'obs': g(r, 'Observações'), 'tratamento': g(r, 'Tratamento'),
                    'data_pagamento': iso(g(r, 'Data pagamento fornecedor')), 'tipo_doc': g(r, 'Tipo documento'), 'mes': g(r, 'Mês'), 'ano': g(r, 'Ano')})
    return out

def projetos(ficheiro):
    """Lista mestra de projetos do ficheiro de horas (TIPO = PROJETO, com ID): projetos novos criados durante dezembro entram sozinhos."""
    wb = openpyxl.load_workbook(f'{UP}/{ficheiro}', read_only=True, data_only=True)
    out = []
    for r in wb['_CASOTA_PROJETOS_GESTAO'].iter_rows(min_row=2, values_only=True):
        if r and len(r) > 2 and r[0] == 'PROJETO' and r[1] and r[2] and str(r[2]).startswith('PROJ-'):
            out.append({'id': str(r[2]).strip(), 'nome': str(r[1]).strip(), 'cliente': r[3], 'estado': r[5] if len(r) > 5 else None})
    return out

F_HORAS, F_ADRIANA, F_DESP = achar('Registo_Horas'), achar('Horas_ADRIANA'), achar('DespesasOperacional')
print('ficheiros:', F_HORAS, F_ADRIANA, F_DESP)
dados = {'projetos': projetos(F_HORAS), 'horas': horas(F_HORAS) + horas(F_ADRIANA), 'despesas': despesas(F_DESP)}
json.dump(dados, open(OUT, 'w'), ensure_ascii=False, default=str)
print({k: len(v) for k, v in dados.items()})
