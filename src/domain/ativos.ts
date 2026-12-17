/** Amortização em linha reta por duodécimos: começa no mês de início (inclusive), como o CadastroAtivos.gs atual. */
const mesIdx = (iso: string) => { const [y, m] = iso.split('-').map(Number); return y * 12 + (m - 1); };

export function amortizacaoDoAno(valor: number, vidaAnos: number, inicio: string, ano: number, abate?: string | null): number {
  const total = Math.round(vidaAnos * 12);
  if (!valor || total <= 0) return 0;
  const ini = mesIdx(inicio), fim = Math.min(ini + total - 1, abate ? mesIdx(abate) : Infinity);   // vendido/abatido: amortiza até esse mês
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

/** Amortização usada na gestão (regra da contabilidade, confirmada em dezembro de 2026): cada bem amortiza mensalmente,
 *  a partir do mês da compra (inclusive) — comprado em dezembro, conta só 1 mês no ano; nos anos seguintes 12 meses; no último,
 *  só os meses que faltam. Quando há a amortização acumulada confirmada pela contabilidade a 31/12/2025, nunca se passa do que
 *  falta amortizar. Uma amortização confirmada pela contabilidade para o ano substitui sempre a estimativa. */
export function amortizacaoGestao(a: { valor: number; vida: number; inicio: string; acumuladaAnterior?: number | null; confirmada?: number | null; abate?: string | null }, ano: number): number {
  if (a.confirmada != null) return a.confirmada;
  if (!a.valor || a.vida <= 0) return 0;
  const doAno = amortizacaoDoAno(a.valor, a.vida, a.inicio, ano, a.abate);
  if (a.acumuladaAnterior == null || ano < 2026) return doAno;
  let ja = a.acumuladaAnterior;
  for (let y = 2026; y < ano; y++) ja += amortizacaoDoAno(a.valor, a.vida, a.inicio, y, a.abate);
  return Math.min(doAno, Math.max(a.valor - ja, 0));
}

/** Amortização acumulada (gestão) até ao fim de um ano, e valor líquido contabilístico estimado. */
export function acumuladaGestao(a: { valor: number; vida: number; inicio: string; acumuladaAnterior?: number | null; abate?: string | null; confirmadas?: Record<number, number> }, ano: number): number {
  let ja = 0; const de = Number(a.inicio.slice(0, 4));
  if (a.acumuladaAnterior != null && ano >= 2026) { ja = a.acumuladaAnterior; for (let y = 2026; y <= ano; y++) ja += amortizacaoGestao({ ...a, confirmada: a.confirmadas?.[y] ?? null }, y); }
  else for (let y = de; y <= ano; y++) ja += amortizacaoGestao({ ...a, acumuladaAnterior: null, confirmada: a.confirmadas?.[y] ?? null }, y);
  return Math.min(Math.round(ja * 100) / 100, a.valor);
}
