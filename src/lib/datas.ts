// Datas no fuso de Lisboa, sempre como 'AAAA-MM-DD'.
export function hojeLisboa(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
const d = (s: string) => new Date(s + 'T00:00:00Z');
const iso = (x: Date) => x.toISOString().slice(0, 10);
export const somarDias = (s: string, n: number) => { const x = d(s); x.setUTCDate(x.getUTCDate() + n); return iso(x); };
export const segundaDe = (s: string) => { const x = d(s); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return iso(x); };
export const diasDaSemana = (seg: string) => Array.from({ length: 7 }, (_, i) => somarDias(seg, i));
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const nomeDia = (s: string) => DIAS[d(s).getUTCDay()];
export const curta = (s: string) => `${Number(s.slice(8, 10))} ${MESES[Number(s.slice(5, 7)) - 1]}`;
export const comAno = (s: string) => `${curta(s)} ${s.slice(0, 4)}`;
export const eFds = (s: string) => [0, 6].includes(d(s).getUTCDay());
export const valida = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
