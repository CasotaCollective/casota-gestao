import type { SupabaseClient } from '@supabase/supabase-js';
import { parametros } from '@/lib/regras';
import { todos } from '@/lib/todos';
import { num } from '@/lib/formato';
import { resumoFixas, type LinhaFixa, type Periodicidade } from '@/domain/fixas';
import { calcExercicio, type DespesaEx, type AtivoEx } from '@/domain/exercicio';

/** Junta tudo o que o resumo do exercício precisa (faturação, outros proveitos, fixas, despesas, ativos, taxas) e faz as contas. */
export async function carregarExercicio(sb: SupabaseClient, ano: number, ateMes = 12) {
  const fimPeriodo = ateMes >= 12 ? `${ano}-12-31` : new Date(Date.UTC(ano, ateMes, 0)).toISOString().slice(0, 10);
  const [p, faturas, outros, rFixas, rValores, despesas, rAtivos, { data: nomeSocios }, rPpc] = await Promise.all([
    parametros(sb, ano),
    todos<{ base: number }>((de, ate) => sb.from('fatura').select('base').eq('anulada', false).gte('data', `${ano}-01-01`).lte('data', fimPeriodo).range(de, ate)),
    sb.from('outro_proveito').select('id, data, entidade, descricao, valor, projeto_id, observacoes, origem, projeto(nome)').gte('data', `${ano}-01-01`).lte('data', `${ano}-12-31`).order('data'),
    sb.from('despesa_fixa').select('*'),
    sb.from('despesa_fixa_valor').select('fixa_id, mes, valor').gte('mes', `${ano}-01-01`).lte('mes', `${ano}-12-01`),
    todos<Record<string, unknown>>((de, ate) => sb.from('despesa')
      .select('id, data, descricao, fornecedor_texto, custo_liquido, tipo, tratamento, projeto_id, por_rever, reembolsado_em, anos_amortizacao, categoria, subcategoria, compensa_projeto_id')
      .or(`and(data.gte.${ano}-01-01,data.lte.${ano}-12-31),tratamento.eq.investimento`).order('id').range(de, ate)),
    sb.from('ativo').select('id, descricao, valor, vida_anos, inicio, acumulada_toc_inicial, suportado_por_socio, provisorio, despesa_id, abate_data, amortizacao_confirmada(exercicio, valor)'),
    sb.from('pagamentos_socios_nome').select('nome').eq('exercicio', ano).maybeSingle(),
    sb.from('parametro').select('chave, valor').eq('exercicio', ano).in('chave', ['pagamentos_por_conta', 'irc_ajustamentos', 'irc_tributacoes_autonomas', 'irc_notas']),   // só deste ano
  ]);
  // nunca fazer contas com uma leitura falhada: melhor um erro visível do que números errados
  for (const [nome, r] of [['outros proveitos', outros], ['despesas fixas', rFixas], ['valores das fixas', rValores], ['ativos', rAtivos], ['parâmetros do IRC', rPpc]] as const)
    if (r.error) throw new Error(`Não foi possível ler ${nome}: ${r.error.message}`);
  const fixasDb = rFixas.data, valores = rValores.data, ativosDb = rAtivos.data, ppc = rPpc.data;
  const taxa = Number(p.taxa_ss_patronal ?? 0.2375);
  const linhas = (fixasDb ?? []).map((l) => {
    const reais: Record<number, number> = {};
    for (const v of valores ?? []) if (v.fixa_id === l.id) reais[Number(String(v.mes).slice(5, 7))] = num(v.valor);
    return { id: l.id, grupo: l.grupo, categoria: l.categoria, descricao: l.descricao, periodicidade: l.periodicidade as Periodicidade, valor: num(l.valor),
      nPessoas: num(l.n_pessoas), inicio: l.inicio, fim: l.fim, sujeitoSS: l.sujeito_ss, taxaSS: l.taxa_ss === null ? null : num(l.taxa_ss), taxaSSFim: l.taxa_ss_fim ?? null, reais } as LinhaFixa & { reais: Record<number, number> };
  });
  const fx = resumoFixas(linhas, ano, taxa);
  const fixas = fx.meses.slice(0, ateMes).reduce((a, x) => a + x, 0);
  const pessoal = fx.categorias.filter((c) => c.nome.startsWith('Pessoal')).reduce((a, c) => a + c.meses.slice(0, ateMes).reduce((x, y) => x + y, 0), 0);
  const ds: DespesaEx[] = despesas.map((d) => ({
    id: String(d.id), data: String(d.data), custo: num(d.custo_liquido), tipo: String(d.tipo), tratamento: String(d.tratamento), projeto: !!d.projeto_id,
    porRever: !!d.por_rever, reembolsado: !!d.reembolsado_em, anos: d.anos_amortizacao == null ? null : num(d.anos_amortizacao),
    descricao: [d.descricao, d.fornecedor_texto].filter(Boolean).join(' · '),
    categoria: (d.categoria as string) ?? null, subcategoria: (d.subcategoria as string) ?? null, permuta: !!d.compensa_projeto_id,
  }));
  const as: AtivoEx[] = (ativosDb ?? []).map((a) => {
    const conf = ((a.amortizacao_confirmada ?? []) as { exercicio: number; valor: number }[]).find((c) => c.exercicio === ano);
    return { id: a.id, descricao: a.descricao, valor: num(a.valor), vida: num(a.vida_anos), inicio: a.inicio, socio: a.suportado_por_socio, provisorio: !!a.provisorio,
      acumuladaAnterior: a.acumulada_toc_inicial == null ? null : num(a.acumulada_toc_inicial), confirmada: conf ? num(conf.valor) : null, despesaId: a.despesa_id, abate: a.abate_data ?? null };
  });
  const listaOutros = (outros.data ?? []).map((o) => ({ ...o, valor: num(o.valor), projeto: (Array.isArray(o.projeto) ? o.projeto[0] : o.projeto) as { nome: string } | null }));
  const outrosPeriodo = listaOutros.filter((o) => o.data <= fimPeriodo).reduce((a, o) => a + o.valor, 0);
  const doAno = (k: string) => ((ppc ?? []) as { chave: string; valor: unknown }[]).find((x) => x.chave === k)?.valor;
  const n = (k: string, d: number) => (p[k] === undefined || p[k] === null || Number.isNaN(Number(p[k])) ? d : Number(p[k]));
  const taxas = { pme: n('irc_pme', 0.15), geral: n('irc_geral', 0.19), limitePme: n('irc_limite_pme', 50000), derrama: n('derrama', 0.015), pagamentosPorConta: Number(doAno('pagamentos_por_conta') ?? 0) || 0,
    ajustamentos: Number(doAno('irc_ajustamentos')) || 0, tributacoesAutonomas: Number(doAno('irc_tributacoes_autonomas')) || 0 };
  const r = calcExercicio({ ano, ateMes, faturado: faturas.reduce((a, f) => a + num(f.base), 0), outrosProveitos: outrosPeriodo, fixas, despesas: ds, ativos: as, taxas });
  const notasIrc = typeof doAno('irc_notas') === 'string' ? (doAno('irc_notas') as string) : '';
  return { ...r, pessoal: Math.round(pessoal * 100) / 100, taxas, notasIrc, outros: listaOutros, nomeSocios: nomeSocios?.nome ?? 'Pagamentos de sócios', fimPeriodo, nFaturas: faturas.length };
}

/** Previsão do fim do ano: o que já está registado + o que falta faturar nos projetos adjudicados + as despesas externas
 *  ainda previstas nos orçamentos desses projetos, com as despesas fixas e as amortizações do ano completo. */
export async function previsaoFimDoAno(sb: SupabaseClient, ano: number) {
  const { orcados, numeros } = await import('@/lib/projetos');
  const { irc } = await import('@/domain/exercicio');
  const [r, orc, nums, { data: projs }] = await Promise.all([
    carregarExercicio(sb, ano, 12), orcados(sb), numeros(sb),
    sb.from('projeto').select('id, nome, estado, exercicio_origem, previsao_ano').in('estado', ['adjudicado', 'em_producao']).lte('exercicio_origem', ano),
  ]);
  const todosP = (projs ?? []).map((p) => {
    const o = orc.get(p.id), n = nums.get(p.id);
    const porFaturar = Math.max((o?.venda ?? 0) - (n?.faturado ?? 0), 0);
    const despesasPorFazer = o?.custosExternos != null ? Math.max(o.custosExternos - (n?.despesas ?? 0), 0) : 0;
    return { id: p.id, nome: p.nome, porFaturar, despesasPorFazer, adiado: (p.previsao_ano ?? 0) > ano };
  }).filter((p) => p.porFaturar > 0.01 || p.despesasPorFazer > 0.01).sort((a, b) => b.porFaturar - a.porFaturar);
  const projetos = todosP.filter((p) => !p.adiado);
  const porFaturar = projetos.reduce((a, p) => a + p.porFaturar, 0);
  const despesasPorFazer = projetos.reduce((a, p) => a + p.despesasPorFazer, 0);
  const resultado = Math.round((r.resultado + porFaturar - despesasPorFazer) * 100) / 100;
  const imp = irc(resultado, r.taxas);
  return { base: r, porFaturar, despesasPorFazer, resultado, irc: imp, liquido: Math.round((resultado - imp.total) * 100) / 100, projetos, adiados: todosP.filter((p) => p.adiado) };
}
