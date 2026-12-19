import type { SupabaseClient } from '@supabase/supabase-js';
import { bancoDeHoras, fechoMensal } from '@/domain/horas';
import { regrasHoras } from '@/lib/regras';
import { num } from '@/lib/formato';

/** Os meses anteriores foram fechados no Excel; os pagamentos até novembro de 2026 vieram na importação. Dezembro de 2026 fecha-se na app. */
export const PRIMEIRO_MES_APP = '2026-12';
/** A partir deste dia tudo se regista só na app (avisos de semanas incompletas, despesas, etc.). */
export const INICIO_APP = '2026-12-21';

const somarDiasIso = (data: string, n: number) => new Date(new Date(data + 'T00:00:00Z').getTime() + n * 86400000).toISOString().slice(0, 10);
/** Primeira segunda-feira depois do mês: as semanas do mês são as que começam antes dela (a semana de 28/12/2026 é de dezembro). */
export function limiteDoMes(mes: string) {
  const fim = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 1)).toISOString().slice(0, 10);   // 1.º dia do mês seguinte
  const dow = (new Date(fim + 'T00:00:00Z').getUTCDay() + 6) % 7;                                                    // 0 = segunda
  return { fim, segunda: dow === 0 ? fim : somarDiasIso(fim, 7 - dow) };
}

/** Fecho do mês de uma pessoa: horas extra por semana, fim de semana e banco no fim do mês (antes do pagamento deste fecho). */
export async function calcularFecho(sb: SupabaseClient, pessoaId: string, mes: string, horasPagar: number) {
  const ano = Number(mes.slice(0, 4));
  const regras = await regrasHoras(sb, ano);
  const { segunda } = limiteDoMes(mes);
  const [{ data: regs }, { data: movs }, { data: ofertas }] = await Promise.all([
    sb.rpc('horas_por_dia', { p_pessoa: pessoaId, p_de: `${ano - 1}-12-25`, p_ate: somarDiasIso(segunda, -1) }),
    sb.from('movimento_banco').select('data, horas, tipo, fecho_id').eq('pessoa_id', pessoaId).gte('data', `${ano}-01-01`).lt('data', segunda),
    sb.from('horas_oferecidas').select('data, horas').eq('pessoa_id', pessoaId).gte('data', `${ano}-01-01`).lt('data', segunda),
  ]);
  const rs = ((regs ?? []) as { data: string; horas: number }[]).map((r) => ({ pessoa: pessoaId, data: r.data as string, horas: num(r.horas) }));
  const ms = [
    ...(movs ?? []).filter((m) => !(m.fecho_id && String(m.data).startsWith(mes))).map((m) => ({ pessoa: pessoaId, data: m.data as string, horas: num(m.horas), tipo: m.tipo as 'pagamento' })),
    ...(ofertas ?? []).map((o) => ({ pessoa: pessoaId, data: o.data as string, horas: num(o.horas), tipo: 'oferta' as const })),
  ];
  const banco = bancoDeHoras(rs, ms.filter((m) => m.data.startsWith(String(ano))), pessoaId, ano, segunda, regras, segunda);
  const f = fechoMensal(rs, pessoaId, mes, banco.saldo, horasPagar, regras);
  return { ...f, bancoAntes: banco.saldo, regras };
}
