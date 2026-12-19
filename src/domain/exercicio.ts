// Resumo do exercício: resultado antes de impostos, IRC, derrama e resultado líquido (regras do 00_RESUMO do Excel de gestão).
import { amortizacaoGestao, amortizacaoDoAno } from './ativos';

export interface DespesaEx {
  id: string; data: string; custo: number; tipo: 'pago_pela_casota' | 'por_pagar' | 'adiantamento' | 'suportado_por_socio' | string;
  tratamento: 'corrente' | 'investimento' | string; projeto: boolean; porRever: boolean; reembolsado: boolean; anos?: number | null; descricao?: string;
  categoria?: string | null; subcategoria?: string | null; /** permuta: paga em trabalho para outro projeto (anula-se no exercício) */ permuta?: boolean;
}
export interface AtivoEx {
  id: string; descricao: string; valor: number; vida: number; inicio: string; acumuladaAnterior?: number | null; confirmada?: number | null;
  socio: boolean; provisorio: boolean; despesaId?: string | null; abate?: string | null;
}
export interface TaxasIrc {
  pme: number; geral: number; limitePme: number; derrama: number; pagamentosPorConta?: number;
  /** correções fiscais (+ gastos não aceites, − benefícios) indicadas pela contabilidade: somam-se à base */
  ajustamentos?: number;
  /** tributações autónomas indicadas pela contabilidade (viaturas, representação, ajudas de custo…): somam-se ao imposto */
  tributacoesAutonomas?: number;
}

const r2 = (x: number) => Math.round(x * 100) / 100;
const mesIdx = (iso: string) => { const [y, m] = iso.split('-').map(Number); return y * 12 + (m - 1); };

/** Amortização de um bem até ao fim do mês «ateMes» (1–12) do ano: a do ano inteiro, só com os meses já decorridos. */
export function amortizacaoAteMes(a: AtivoEx, ano: number, ateMes = 12): number {
  const doAno = amortizacaoGestao({ valor: a.valor, vida: a.vida, inicio: a.inicio, acumuladaAnterior: a.acumuladaAnterior, confirmada: a.confirmada, abate: a.abate }, ano);
  if (ateMes >= 12 || !doAno) return doAno;
  const total = Math.round(a.vida * 12), ini = mesIdx(a.inicio), fim = Math.min(ini + total - 1, a.abate ? mesIdx(a.abate) : Infinity);
  const mesesAno = Math.min(fim, ano * 12 + 11) - Math.max(ini, ano * 12) + 1;
  const mesesAte = Math.min(fim, ano * 12 + ateMes - 1) - Math.max(ini, ano * 12) + 1;
  if (mesesAno <= 0 || mesesAte <= 0) return 0;
  return doAno * (mesesAte / mesesAno);
}

/** IRC estimado: taxa reduzida das PME até ao limite, taxa geral no excedente; derrama sobre a base. */
export function irc(base: number, t: TaxasIrc) {
  const b = Math.max(base + (t.ajustamentos ?? 0), 0);
  const pme = r2(Math.min(b, t.limitePme) * t.pme);
  const excedente = r2(Math.max(b - t.limitePme, 0) * t.geral);
  const derrama = r2(b * t.derrama);
  const autonomas = r2(t.tributacoesAutonomas ?? 0);
  const total = r2(pme + excedente + derrama + autonomas);
  return { base: r2(b), pme, excedente, derrama, autonomas, total, aPagar: r2(total - (t.pagamentosPorConta ?? 0)) };
}

export function calcExercicio(e: {
  ano: number; ateMes?: number; faturado: number; outrosProveitos: number; fixas: number;
  despesas: DespesaEx[]; ativos: AtivoEx[]; taxas: TaxasIrc;
}) {
  const ateMes = e.ateMes ?? 12;
  const doAno = e.despesas.filter((d) => d.data.startsWith(String(e.ano)) && Number(d.data.slice(5, 7)) <= ateMes);
  const correntes = doAno.filter((d) => d.tratamento === 'corrente' && !d.porRever && !d.permuta);
  const permutas = doAno.filter((d) => d.permuta && !d.porRever);
  const soma = (l: DespesaEx[]) => r2(l.reduce((a, d) => a + d.custo, 0));
  const gerais = soma(correntes.filter((d) => d.tipo !== 'suportado_por_socio' && !d.projeto));
  const projetos = soma(correntes.filter((d) => d.tipo !== 'suportado_por_socio' && d.projeto));
  const socios = soma(correntes.filter((d) => d.tipo === 'suportado_por_socio'));
  const porRever = doAno.filter((d) => d.porRever);
  const adiantamentos = doAno.filter((d) => d.tipo === 'adiantamento' && !d.reembolsado);

  // despesas por categoria e subcategoria (subcontratações, alugueres, …)
  const cats = new Map<string, { total: number; n: number; subs: Map<string, { total: number; n: number }> }>();
  for (const d of correntes) {
    const k = d.categoria || 'Sem categoria', sk = d.subcategoria || '—';
    const c = cats.get(k) ?? { total: 0, n: 0, subs: new Map() }; c.total += d.custo; c.n++;
    const sc = c.subs.get(sk) ?? { total: 0, n: 0 }; sc.total += d.custo; sc.n++; c.subs.set(sk, sc); cats.set(k, c);
  }
  const porCategoria = [...cats.entries()].map(([nome, c]) => ({ nome, total: r2(c.total), n: c.n,
    subs: [...c.subs.entries()].map(([nome, x]) => ({ nome, total: r2(x.total), n: x.n })).sort((a, b) => b.total - a.total) })).sort((a, b) => b.total - a.total);

  // amortizações: cadastro de ativos + investimentos lançados nas despesas que ainda não têm ativo (provisórios)
  const ligadas = new Set(e.ativos.map((a) => a.despesaId).filter(Boolean));
  const semAtivo: AtivoEx[] = e.despesas.filter((d) => d.tratamento === 'investimento' && !d.porRever && !ligadas.has(d.id))
    .map((d) => ({ id: d.id, descricao: d.descricao ?? d.id, valor: d.custo, vida: d.anos ?? 3, inicio: d.data, socio: d.tipo === 'suportado_por_socio', provisorio: true, despesaId: d.id }));
  const bens = [...e.ativos, ...semAtivo].map((a) => ({ ...a, amortizacao: r2(amortizacaoAteMes(a, e.ano, ateMes)) })).filter((a) => a.amortizacao > 0);
  const amortizacoes = r2(bens.reduce((a, b) => a + b.amortizacao, 0));
  const porAnoCompra = new Map<string, number>();
  for (const b of bens) { const k = b.provisorio ? 'provisórios' : b.inicio.slice(0, 4); porAnoCompra.set(k, r2((porAnoCompra.get(k) ?? 0) + b.amortizacao)); }

  // investimento do ano (informativo: não entra no resultado, só a amortização)
  const novos = [...e.ativos, ...semAtivo].filter((a) => a.inicio.startsWith(String(e.ano)) && Number(a.inicio.slice(5, 7)) <= ateMes);
  const investCasota = r2(novos.filter((a) => !a.socio).reduce((s, a) => s + a.valor, 0));
  const investSocios = r2(novos.filter((a) => a.socio).reduce((s, a) => s + a.valor, 0));

  const proveitos = r2(e.faturado + e.outrosProveitos);
  const custos = r2(e.fixas + gerais + projetos + socios + amortizacoes);
  const resultado = r2(proveitos - custos);
  const imp = irc(resultado, e.taxas);
  return {
    faturado: r2(e.faturado), outrosProveitos: r2(e.outrosProveitos), proveitos, fixas: r2(e.fixas), gerais, projetos, socios, amortizacoes, custos,
    resultado, irc: imp, liquido: r2(resultado - imp.total),
    porRever: { n: porRever.length, valor: soma(porRever), lista: porRever },
    adiantamentos: { n: adiantamentos.length, valor: soma(adiantamentos) },
    permutas: { n: permutas.length, valor: soma(permutas), lista: permutas }, porCategoria,
    investimento: { casota: investCasota, socios: investSocios, total: r2(investCasota + investSocios) },
    bens: bens.sort((a, b) => b.amortizacao - a.amortizacao), porAnoCompra: [...porAnoCompra.entries()].sort(),
  };
}

export { amortizacaoDoAno };
