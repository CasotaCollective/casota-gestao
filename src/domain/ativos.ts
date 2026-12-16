/** Amortização em linha reta por duodécimos: começa no mês de início (inclusive), como o CadastroAtivos.gs atual. */
const mesIdx = (iso: string) => { const [y, m] = iso.split('-').map(Number); return y * 12 + (m - 1); };

export function amortizacaoDoAno(valor: number, vidaAnos: number, inicio: string, ano: number): number {
  const total = Math.round(vidaAnos * 12);
  if (!valor || total <= 0) return 0;
  const ini = mesIdx(inicio), fim = ini + total - 1;
  const meses = Math.min(fim, ano * 12 + 11) - Math.max(ini, ano * 12) + 1;
  return meses > 0 ? (valor / total) * meses : 0;
}

export function amortizacaoAcumulada(valor: number, vidaAnos: number, inicio: string, ano: number): number {
  const total = Math.round(vidaAnos * 12);
  if (!valor || total <= 0) return 0;
  const ini = mesIdx(inicio);
  const meses = Math.max(0, Math.min(total, ano * 12 + 11 - ini + 1));
  return Math.min(valor, (valor / total) * meses);
}

/** Amortização usada na gestão (regra do Excel atual, verificada contra o _CADASTRO_ATIVOS de 2026):
 *  - no ano de aquisição: duodécimos a partir do mês de início (estimativa da Casota);
 *  - nos anos seguintes: a quota anual completa (valor / vida), limitada ao que falta amortizar
 *    segundo a contabilidade (acumulada confirmada pelo TOC no fim do ano anterior, quando existe);
 *  - uma amortização confirmada pela contabilidade para o ano substitui sempre a estimativa. */
export function amortizacaoGestao(a: { valor: number; vida: number; inicio: string; acumuladaAnterior?: number | null; confirmada?: number | null }, ano: number): number {
  if (a.confirmada != null) return a.confirmada;
  const anoIni = Number(a.inicio.slice(0, 4));
  if (ano < anoIni || !a.valor || a.vida <= 0) return 0;
  if (ano === anoIni) return amortizacaoDoAno(a.valor, a.vida, a.inicio, ano);
  const quota = a.valor / a.vida;
  if (a.acumuladaAnterior != null) return Math.min(quota, Math.max(a.valor - a.acumuladaAnterior, 0));
  return ano - anoIni < a.vida ? quota : 0;
}
