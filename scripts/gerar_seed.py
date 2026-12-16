"""Gera supabase/seed/0100_dados_iniciais.sql a partir dos Excel oficiais (só leitura)."""
import openpyxl, warnings, json, re, sys, unicodedata, datetime
warnings.filterwarnings("ignore")
gestao, orc, out = sys.argv[1:4]
G = openpyxl.load_workbook(gestao, data_only=True, read_only=True)
O = openpyxl.load_workbook(orc, data_only=True, read_only=True)
norm = lambda t: re.sub(r'[^a-z0-9]+', ' ', unicodedata.normalize('NFD', str(t)).encode('ascii', 'ignore').decode().lower()).strip()
q = lambda v: 'null' if v is None or v == '' else ("'" + str(v).replace("'", "''") + "'")
slug = lambda t: norm(t).replace(' ', '_')[:40]
L = ['-- Dados iniciais gerados a partir dos Excel oficiais de 2026 (Gestão v2.6.70, Orçamentos v2.12.26).',
     '-- Correr no SQL Editor depois do esquema. Pode correr-se de novo sem duplicar (on conflict do nothing).', 'begin;']
# pessoas e custo/hora
for r in G['15_CUSTO_HORA_EQUIPE'].iter_rows(min_row=5, values_only=True):
    if not r or not r[0]: continue
    perfil = 'socio' if str(r[1]).startswith('S') else 'colaboradora'
    L.append(f"insert into pessoa (nome, perfil) values ({q(r[0])}, '{perfil}') on conflict (nome) do nothing;")
    ini = r[2].date().isoformat() if isinstance(r[2], datetime.datetime) else '2026-01-01'
    L.append(f"insert into custo_hora (pessoa_id, valor, inicio) select id, {r[4]}, '{ini}' from pessoa where nome = {q(r[0])} and not exists (select 1 from custo_hora c join pessoa p on p.id = c.pessoa_id where p.nome = {q(r[0])} and c.inicio = '{ini}');")
L.append("insert into custo_hora (pessoa_id, valor, inicio) select null, 24, '2026-01-01' where not exists (select 1 from custo_hora where pessoa_id is null and inicio = '2026-01-01');")
# atividades internas (horas fora de projetos)
lista = [r for r in G['11_LISTA_MESTRA'].iter_rows(min_row=5, values_only=True) if r and r[0]]
AUSENCIAS = {'feriado', 'ferias', 'folga', 'aniversario', 'doenca'}
vistos = set()
for r in lista:
    if r[2] == 'Projeto cliente': continue
    nome = str(r[1]).strip()
    if norm(nome) in ('banco de horas', 'orcamentos') or norm(nome) in vistos: continue
    vistos.add(norm(nome))
    L.append(f"insert into atividade_interna (id, nome, ausencia) values ({q(slug(nome))}, {q(nome)}, {'true' if norm(nome) in AUSENCIAS else 'false'}) on conflict do nothing;")
# clientes e projetos
master = [r for r in G['_PROJETOS_MASTER'].iter_rows(min_row=4, values_only=True) if r and r[0]]
for c in sorted({r[1] for r in master if r[1]}):
    L.append(f"insert into cliente (nome) values ({q(c)}) on conflict (nome_norm) do nothing;")
ESTADO = {'Adjudicado': 'adjudicado', 'Faturado': 'adjudicado', 'Parcialmente faturado': 'adjudicado', 'Parcialmente recebido': 'adjudicado', 'Recebido': 'concluido', 'Sem valor financeiro': 'sem_orcamento'}
nomes_proj = set()
for r in master:
    nomes_proj.add(norm(r[2]))
    cli = f"(select id from cliente where nome_norm = public.normalizar({q(r[1])}))" if r[1] else 'null'
    L.append(f"insert into projeto (id, nome, cliente_id, tipo, estado, exercicio_origem) values ({q(r[0])}, {q(r[2])}, {cli}, 'cliente', '{ESTADO.get(r[5], 'adjudicado')}', 2026) on conflict do nothing;")
ids = {r[0] for r in master}
aliases = set()
for r in lista:
    if r[2] != 'Projeto cliente' or r[13] not in ids: continue
    a = str(r[0]).strip()
    if norm(a) in nomes_proj or norm(a) in aliases: continue
    aliases.add(norm(a))
    L.append(f"insert into projeto_alias (texto, projeto_id) values ({q(a)}, {q(r[13])}) on conflict do nothing;")
# catálogo de serviços
vistos = set()
for r in O['06_CATALOGO_SERVICOS'].iter_rows(min_row=9, values_only=True):
    if not r or not r[0] or len(r) < 8 or not r[2] or r[2] == 'Fase': continue
    k = (r[0], r[2])
    if k in vistos: continue
    vistos.add(k)
    L.append("insert into servico_catalogo (servico, categoria, fase, tipo, unidade, preco_tabela, conta_horas, ativo) values "
             f"({q(r[0])}, {q(r[1])}, {q(r[2])}, {q(r[3] or 'Custo direto')}, {q(r[4] or 'Unidade')}, {r[5] or 0}, {'true' if r[6] == 'Sim' else 'false'}, {'false' if r[7] == 'Não' else 'true'}) on conflict (servico, fase) do nothing;")
# pagamentos de sócios e parâmetros
L.append("insert into pagamentos_socios_nome values (2026, 'PAÇO') on conflict do nothing;")
for ano in (2026, 2027):
    for k, v in [('horas_semana', 35), ('limite_banco', 21), ('valor_hora_acima_limite', 5), ('valor_hora_fds', 10), ('iva', 0.23)]:
        L.append(f"insert into parametro values ({ano}, '{k}', '{v}') on conflict do nothing;")
for k, v in [('derrama', 0.015), ('irc_pme', 0.15), ('irc_geral', 0.19), ('limite_pme', 50000)]:
    L.append(f"insert into parametro values (2026, '{k}', '{v}') on conflict do nothing;")
L.append('commit;')
open(out, 'w').write('\n'.join(L) + '\n')
print(len(master), 'projetos;', len(aliases), 'aliases;', len(vistos), 'rubricas;', out)
