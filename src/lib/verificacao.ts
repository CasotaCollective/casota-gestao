import type { SupabaseClient } from '@supabase/supabase-js';

/** Migrações (ficheiros SQL entregues para correr no SQL Editor) e uma coluna que cada uma cria.
 *  Se a coluna não existir, a migração não foi corrida e há contas que saem erradas. */
const MARCAS: { m: string; ficheiro: string; tabela: string; coluna: string; o_que: string }[] = [
  { m: '0017', ficheiro: 'casota_fixas_pesquisa_completo.sql', tabela: 'despesa', coluna: 'pesquisa', o_que: 'pesquisa sem acentos' },
  { m: '0018', ficheiro: 'casota_projetos_exercicio.sql', tabela: 'outro_proveito', coluna: 'id', o_que: 'projetos e exercício' },
  { m: '0019', ficheiro: 'casota_categorias_permutas.sql', tabela: 'despesa', coluna: 'compensa_projeto_id', o_que: 'categorias e permutas' },
  { m: '0020', ficheiro: 'casota_ativos_contabilidade.sql', tabela: 'ativo', coluna: 'abate_data', o_que: 'ativos e contabilidade (sem ela as amortizações e o investimento saem errados)' },
  { m: '0021', ficheiro: 'casota_producao.sql', tabela: 'callsheet', coluna: 'id', o_que: 'produção' },
  { m: '0022', ficheiro: 'casota_calendario_casting.sql', tabela: 'marco', coluna: 'hora_inicio', o_que: 'calendário e casting' },
  { m: '0023', ficheiro: 'casota_atualizacao_19dez.sql', tabela: 'projeto', coluna: 'cor', o_que: 'passagem para a app' },
  { m: '0024', ficheiro: 'casota_atualizacao_19dez.sql', tabela: 'pessoal_tarefa', coluna: 'id', o_que: 'o meu espaço, gestor e fecho de projeto' },
  { m: '0027', ficheiro: 'casota_previsao_estado.sql', tabela: 'projeto', coluna: 'previsao_ano', o_que: 'previsão por ano' },
  { m: '0030', ficheiro: 'casota_apagar_despesas.sql', tabela: 'registo_apagado', coluna: 'chave', o_que: 'apagar despesas e horas sem voltarem na importação' },
];

export async function migracoesEmFalta(sb: SupabaseClient) {
  const r = await Promise.all(MARCAS.map(async (x) => { const { error } = await sb.from(x.tabela).select(x.coluna).limit(1); return { ...x, falta: !!error, erro: error?.message ?? '' }; }));
  const rpc = await sb.rpc('producao_resumo');
  const faltam = r.filter((x) => x.falta);
  if (rpc.error && /function|does not exist|Could not find/i.test(rpc.error.message)) faltam.push({ m: '0026', ficheiro: 'casota_projetos_equipa.sql', tabela: '', coluna: '', o_que: 'lista de projetos da equipa', falta: true, erro: rpc.error.message });
  return faltam.sort((a, b) => a.m.localeCompare(b.m));
}

export type Verificacao = { nivel: 'erro' | 'aviso'; texto: string; href: string; detalhe?: string };
const menosDias = (n: number) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);

/** Verificações automáticas aos dados: o que costuma estar errado sem dar nas vistas. Só devolve problemas. */
export async function verificarDados(sb: SupabaseClient): Promise<Verificacao[]> {
  const out: Verificacao[] = [];
  const ano = new Date().getFullYear();
  const [fats, desp, ativos, projs, horas, despRec] = await Promise.all([
    sb.from('fatura').select('id, base, classificacao, fatura_projeto(valor)').eq('anulada', false).gte('data', `${ano - 1}-01-01`),
    sb.from('despesa').select('id, descricao').eq('tratamento', 'investimento').eq('por_rever', false),
    sb.from('ativo').select('id, descricao, valor, vida_anos, inicio, despesa_id'),
    sb.from('projeto').select('id, nome, estado, fechado_em').not('fechado_em', 'is', null),
    sb.from('registo_horas').select('pessoa_id, data, horas, projeto_id, pessoa:pessoa!registo_horas_pessoa_id_fkey(nome), atividade_interna(ausencia)').gte('data', menosDias(60)).limit(5000),
    sb.from('despesa').select('id, data, total, fornecedor_texto, descricao').gte('data', menosDias(120)).limit(5000),
  ]);
  for (const [nome, r] of [['faturas', fats], ['despesas', desp], ['ativos', ativos], ['projetos', projs], ['horas', horas]] as const)
    if (r.error) out.push({ nivel: 'erro', texto: `Não foi possível ler ${nome}: ${r.error.message}`, href: '/configuracao#base' });

  // faturação
  const semProjeto = (fats.data ?? []).filter((f) => f.classificacao === 'projeto' && !((f.fatura_projeto ?? []) as unknown[]).length);
  if (semProjeto.length) out.push({ nivel: 'aviso', texto: `${semProjeto.length} ${semProjeto.length === 1 ? 'fatura sem projeto' : 'faturas sem projeto'}`, href: '/faturacao', detalhe: semProjeto.map((f) => f.id).join(', ') });
  const malRepartidas = (fats.data ?? []).filter((f) => { const ps = (f.fatura_projeto ?? []) as { valor: number }[]; return ps.length > 0 && Math.abs(ps.reduce((a, x) => a + Number(x.valor), 0) - Number(f.base)) > 0.01; });
  if (malRepartidas.length) out.push({ nivel: 'erro', texto: `${malRepartidas.length} ${malRepartidas.length === 1 ? 'fatura repartida' : 'faturas repartidas'} por projetos com valores que não somam o total da fatura`, href: '/faturacao', detalhe: malRepartidas.map((f) => f.id).join(', ') });

  // ativos e investimentos
  const ligadas = new Set((ativos.data ?? []).map((a) => a.despesa_id).filter(Boolean));
  const semAtivo = (desp.data ?? []).filter((d) => !ligadas.has(d.id));
  if (semAtivo.length) out.push({ nivel: 'aviso', texto: `${semAtivo.length} ${semAtivo.length === 1 ? 'investimento sem ficha de ativo' : 'investimentos sem ficha de ativo'} (amortizam com valores provisórios)`, href: '/exercicio/ativos', detalhe: semAtivo.slice(0, 8).map((d) => `${d.id} ${d.descricao}`).join(' · ') });
  const ativosMal = (ativos.data ?? []).filter((a) => !(Number(a.valor) > 0) || !(Number(a.vida_anos) > 0) || !a.inicio);
  if (ativosMal.length) out.push({ nivel: 'erro', texto: `${ativosMal.length} ${ativosMal.length === 1 ? 'ativo' : 'ativos'} sem valor, vida útil ou data`, href: '/exercicio/ativos', detalhe: ativosMal.map((a) => a.id).join(', ') });

  // projetos fechados (carimbo «FECHADO») com horas em dias depois do fecho: alguém registou num projeto já fechado
  // (concluído não chega: é normal um projeto concluído ter horas das últimas semanas, até ser fechado)
  const fechoDe = new Map((projs.data ?? []).map((p) => [p.id, String(p.fechado_em).slice(0, 10)]));
  const depois = new Map<string, number>();
  for (const h of horas.data ?? []) {
    const f = h.projeto_id ? fechoDe.get(h.projeto_id) : undefined;
    if (f && h.data > f) depois.set(h.projeto_id!, (depois.get(h.projeto_id!) ?? 0) + Number(h.horas));
  }
  const parados = (projs.data ?? []).filter((p) => depois.has(p.id));
  if (parados.length) out.push({ nivel: 'aviso', texto: `${parados.length} ${parados.length === 1 ? 'projeto fechado com horas registadas depois do fecho' : 'projetos fechados com horas registadas depois do fecho'}`, href: '/projetos?ano=todos', detalhe: parados.map((p) => `${p.nome} (${depois.get(p.id)} h depois de ${fechoDe.get(p.id)!.split('-').reverse().join('/')})`).join(' · ') });

  // horas: dias com mais de 16 h de trabalho (sem contar férias e feriados): provável duplicado
  const porDia = new Map<string, { nome: string; data: string; h: number }>();
  for (const h of (horas.data ?? []).filter((x) => !((Array.isArray(x.atividade_interna) ? x.atividade_interna[0] : x.atividade_interna) as { ausencia?: boolean } | null)?.ausencia)) { const k = `${h.pessoa_id}|${h.data}`; const x = porDia.get(k) ?? { nome: ((Array.isArray(h.pessoa) ? h.pessoa[0] : h.pessoa) as { nome: string } | null)?.nome ?? '', data: h.data, h: 0 }; x.h += Number(h.horas); porDia.set(k, x); }
  const longos = [...porDia.values()].filter((x) => x.h > 16);
  if (longos.length) out.push({ nivel: 'aviso', texto: `${longos.length} ${longos.length === 1 ? 'dia' : 'dias'} com mais de 16 h de trabalho registadas por uma pessoa (pode ser um registo em duplicado)`, href: '/horas', detalhe: longos.slice(0, 8).map((x) => `${x.nome.split(' ')[0]} ${x.data.split('-').reverse().join('/')}: ${x.h} h`).join(' · ') });

  // despesas possivelmente duplicadas (mesmo dia, valor, fornecedor e descrição)
  const dup = gruposDuplicados(despRec.data ?? []);
  if (dup.length) out.push({ nivel: 'aviso', texto: `${dup.length} ${dup.length === 1 ? 'possível despesa duplicada' : 'possíveis despesas duplicadas'} (mesmo dia, valor, fornecedor e descrição, acima de 20 €)`, href: '/despesas?dup=1', detalhe: dup.slice(0, 6).map((ids) => ids.join(' = ')).join(' · ') });
  return out;
}

type DespesaCurta = { id: string; data: string; total: number | string; fornecedor_texto: string | null; descricao: string | null };
/** Grupos de despesas com o mesmo dia, total, fornecedor e descrição (acima de 20 €): provável lançamento em duplicado. */
export function gruposDuplicados(lista: DespesaCurta[]): string[][] {
  const vistas = new Map<string, string[]>();
  const norm = (x: string | null) => (x ?? '').toLowerCase().trim().replace(/\s+/g, ' ');
  for (const d of lista.filter((x) => Math.abs(Number(x.total)) >= 20)) {
    const k = `${d.data}|${Number(d.total).toFixed(2)}|${norm(d.fornecedor_texto)}|${norm(d.descricao)}`;
    vistas.set(k, [...(vistas.get(k) ?? []), d.id]);
  }
  return [...vistas.values()].filter((ids) => ids.length > 1);
}

/** Despesas possivelmente duplicadas dos últimos 120 dias. */
export async function despesasDuplicadas(sb: SupabaseClient): Promise<string[][]> {
  const { data } = await sb.from('despesa').select('id, data, total, fornecedor_texto, descricao').gte('data', menosDias(120)).limit(5000);
  return gruposDuplicados((data ?? []) as DespesaCurta[]);
}
