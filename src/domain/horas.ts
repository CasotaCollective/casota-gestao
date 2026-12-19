import { soma } from './dinheiro';

export interface RegistoHoras { pessoa: string; data: string; horas: number; }
/** O que desconta no banco: horas pagas, acertos e horas oferecidas a projetos (sempre valores positivos). */
export interface MovimentoBanco { pessoa: string; data: string; horas: number; tipo: 'pagamento' | 'acerto' | 'oferta'; }
export interface RegrasHoras {
  horasSemana: number; limiteBanco: number; valorHoraAcimaLimite: number; valorHoraFimDeSemana: number;
  /** semanas com horário reduzido para toda a equipa (segunda-feira → horas), ex.: fevereiro de 2026 */
  semanasReduzidas?: Record<string, number>;
}
export const REGRAS_2027: RegrasHoras = { horasSemana: 35, limiteBanco: 21, valorHoraAcimaLimite: 5, valorHoraFimDeSemana: 10 };

const d = (iso: string) => new Date(iso + 'T12:00:00Z');
const iso = (x: Date) => x.toISOString().slice(0, 10);
export const eFimDeSemana = (data: string) => [0, 6].includes(d(data).getUTCDay());
/** Segunda-feira da semana da data. */
export function semanaDe(data: string): string { const x = d(data); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return iso(x); }
/** Uma semana pertence ao ano da sua segunda-feira. Confirmado para 2027: a semana de 28/12/2026 fica em 2026
 *  e o ano de trabalho começa a 4/1/2027 (1 é feriado, 2 e 3 são fim de semana). O banco volta a zero a 1 de janeiro. */
export const anoDaSemana = (semana: string) => Number(semana.slice(0, 4));
/** Horas que a semana (segunda-feira) devia ter: 35 h, ou menos nas semanas reduzidas. */
export const metaSemana = (semana: string, r: RegrasHoras = REGRAS_2027) => r.semanasReduzidas?.[semana] ?? r.horasSemana;
const somarDias = (data: string, n: number) => { const x = d(data); x.setUTCDate(x.getUTCDate() + n); return iso(x); };

/** Banco de horas de uma pessoa num ano: soma de (horas da semana − 35) nas semanas fechadas, menos as horas pagas.
 *  Conta as semanas que começam antes de «ateSegunda» (por defeito, a segunda-feira da semana de «hoje», ou seja, só semanas já terminadas). */
export function bancoDeHoras(regs: RegistoHoras[], movs: MovimentoBanco[], pessoa: string, ano: number, hoje: string, r = REGRAS_2027, ateSegunda?: string) {
  const limite = ateSegunda ?? semanaDe(hoje);
  const porSemana = new Map<string, number>();
  for (const x of regs) if (x.pessoa === pessoa) { const s = semanaDe(x.data); if (anoDaSemana(s) === ano && s < limite) porSemana.set(s, (porSemana.get(s) ?? 0) + x.horas); }
  const semanas = [...porSemana.keys()].sort().map(s => ({ semana: s, horas: porSemana.get(s)!, meta: metaSemana(s, r), saldo: porSemana.get(s)! - metaSemana(s, r) }));
  const pagas = soma(movs.filter(m => m.pessoa === pessoa && m.data.startsWith(String(ano))).map(m => m.horas));
  return { semanas, saldo: soma(semanas.map(s => s.saldo)) - pagas };
}

/** Semanas de um mês: as que começam (segunda-feira) nesse mês. A semana de 28/12/2026 a 3/1/2027 é de dezembro de 2026. */
export function semanasDoMes(mes: string): string[] {
  const out: string[] = []; let s = semanaDe(`${mes}-01`); if (!s.startsWith(mes)) s = somarDias(s, 7);
  while (s.startsWith(mes)) { out.push(s); s = somarDias(s, 7); }
  return out;
}

/** Fecho mensal (semanas que começam no mês): extra semanal = total da semana − 35 (fim de semana incluído);
 *  horas de fim de semana têm também suplemento. */
export function fechoMensal(regs: RegistoHoras[], pessoa: string, mes: string, saldoBanco: number, horasAPagar: number, r = REGRAS_2027) {
  const doMes = regs.filter(x => x.pessoa === pessoa && semanaDe(x.data).startsWith(mes));
  const semanas = semanasDoMes(mes).map(s => {
    const h = doMes.filter(x => semanaDe(x.data) === s);
    const total = soma(h.map(x => x.horas)), fds = soma(h.filter(x => eFimDeSemana(x.data)).map(x => x.horas));
    return { semana: s, total, fimDeSemana: fds, meta: metaSemana(s, r), extra: Math.max(total - metaSemana(s, r), 0) };
  }).filter(s => s.total > 0);
  const acimaDoLimite = Math.max(saldoBanco - r.limiteBanco, 0);
  if (horasAPagar < 0 || horasAPagar > acimaDoLimite) throw new Error(`Só podem ser pagas até ${acimaDoLimite} h (acima das ${r.limiteBanco} h do banco).`);
  const fds = soma(semanas.map(s => s.fimDeSemana));
  return {
    semanas, horasMes: soma(doMes.map(x => x.horas)), extraSemanal: soma(semanas.map(s => s.extra)), horasFimDeSemana: fds, acimaDoLimite,
    horasPagas: horasAPagar, valorHoras: horasAPagar * r.valorHoraAcimaLimite, suplementoFimDeSemana: fds * r.valorHoraFimDeSemana,
    totalAPagar: horasAPagar * r.valorHoraAcimaLimite + fds * r.valorHoraFimDeSemana, bancoDepois: saldoBanco - horasAPagar,
    entraNoResumoFinanceiro: false as const,
  };
}
