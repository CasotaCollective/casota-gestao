import type { SupabaseClient } from '@supabase/supabase-js';
import { bancoDeHoras, fechoMensal } from '@/domain/horas';
import { regrasHoras } from '@/lib/regras';
import { num } from '@/lib/formato';

/** Os meses anteriores foram fechados no Excel; os pagamentos de 2026 vieram na importação. */
export const PRIMEIRO_MES_APP = '2027-01';

/** Fecho do mês de uma pessoa: horas extra por semana, fim de semana e banco no fim do mês (antes do pagamento deste fecho). */
export async function calcularFecho(sb: SupabaseClient, pessoaId: string, mes: string, horasPagar: number) {
  const ano = Number(mes.slice(0, 4));
  const regras = await regrasHoras(sb, ano);
  const fim = new Date(Date.UTC(ano, Number(mes.slice(5, 7)), 1)).toISOString().slice(0, 10);   // 1.º dia do mês seguinte
  const [{ data: regs }, { data: movs }, { data: ofertas }] = await Promise.all([
    sb.rpc('horas_por_dia', { p_pessoa: pessoaId, p_de: `${ano - 1}-12-25`, p_ate: new Date(new Date(fim + 'T00:00:00Z').getTime() - 86400000).toISOString().slice(0, 10) }),
    sb.from('movimento_banco').select('data, horas, tipo, fecho_id').eq('pessoa_id', pessoaId).gte('data', `${ano}-01-01`).lt('data', fim),
    sb.from('horas_oferecidas').select('data, horas').eq('pessoa_id', pessoaId).gte('data', `${ano}-01-01`).lt('data', fim),
  ]);
  const rs = ((regs ?? []) as { data: string; horas: number }[]).map((r) => ({ pessoa: pessoaId, data: r.data as string, horas: num(r.horas) }));
  const ms = [
    ...(movs ?? []).filter((m) => !(m.fecho_id && String(m.data).startsWith(mes))).map((m) => ({ pessoa: pessoaId, data: m.data as string, horas: num(m.horas), tipo: m.tipo as 'pagamento' })),
    ...(ofertas ?? []).map((o) => ({ pessoa: pessoaId, data: o.data as string, horas: num(o.horas), tipo: 'oferta' as const })),
  ];
  const banco = bancoDeHoras(rs, ms, pessoaId, ano, fim, regras);
  const f = fechoMensal(rs, pessoaId, mes, banco.saldo, horasPagar, regras);
  return { ...f, bancoAntes: banco.saldo, regras, horasMes: rs.filter((r) => r.data.startsWith(mes)).reduce((a, r) => a + r.horas, 0) };
}
