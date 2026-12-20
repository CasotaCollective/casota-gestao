/**
 * Lê as horas escritas de várias formas: «1,75», «1.75», «1:45», «1h45», «1h», «45m», «90 min», «2h30m».
 * Devolve NaN se não perceber.
 */
export function lerHoras(texto: string): number {
  const s = String(texto ?? '').trim().toLowerCase().replace(/\s+/g, '');
  if (!s) return NaN;
  let m = s.match(/^(\d+)(?:h|:)(\d{1,2})?(?:m|min)?$/);            // 1:45 · 1h45 · 1h · 2h30m
  if (m) { const min = Number(m[2] ?? 0); return min < 60 ? arred(Number(m[1]) + min / 60) : NaN; }
  m = s.match(/^(\d+)(?:m|min)$/);                                   // 45m · 90min
  if (m) return arred(Number(m[1]) / 60);
  m = s.match(/^(\d*)[.,](\d+)h?$|^(\d+)h?$/);                       // 1,75 · 1.75 · ,5 · 3 · 3h
  if (m) return arred(Number(m[3] ?? `${m[1] || 0}.${m[2]}`));
  return NaN;
}
const arred = (x: number) => Math.round(x * 100) / 100;

/** 1.75 → «1,75 h (1h45)» */
export function mostrarHoras(h: number): string {
  if (!Number.isFinite(h)) return '';
  const hh = Math.floor(h), mm = Math.round((h - hh) * 60);
  return `${String(h).replace('.', ',')} h${mm ? ` (${hh}h${String(mm).padStart(2, '0')})` : ''}`;
}
