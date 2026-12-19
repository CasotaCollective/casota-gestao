import type { SupabaseClient } from '@supabase/supabase-js';
import { REGRAS_2027, type RegrasHoras } from '@/domain/horas';

/** Valores configuráveis por exercício (Configuração). Vale o valor do ano pedido ou, se não existir, o do ano anterior mais recente. */
export const CHAVES = {
  horas_semana: 'Horas por semana', limite_banco: 'Limite do banco antes de pagar (h)', valor_hora_acima_limite: 'Valor por hora acima do limite (€)',
  valor_hora_fds: 'Suplemento por hora ao fim de semana (€)', taxa_ss_patronal: 'Segurança Social patronal (%)', iva: 'IVA por defeito nos orçamentos (%)',
} as const;

export async function parametros(sb: SupabaseClient, ano: number): Promise<Record<string, unknown>> {
  const { data } = await sb.from('parametro').select('exercicio, chave, valor').lte('exercicio', ano).order('exercicio', { ascending: true });
  const out: Record<string, unknown> = {};
  for (const p of data ?? []) out[p.chave] = p.valor;      // os anos mais recentes sobrepõem-se
  return out;
}

function lerSemanas(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v as Record<string, unknown>)) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Number.isFinite(Number(x))) out[k] = Number(x);
  return out;
}

export async function regrasHoras(sb: SupabaseClient, ano: number): Promise<RegrasHoras> {
  const p = await parametros(sb, ano);
  const n = (k: string, d: number) => (p[k] === undefined || p[k] === null || Number.isNaN(Number(p[k])) ? d : Number(p[k]));
  return {
    horasSemana: n('horas_semana', REGRAS_2027.horasSemana), limiteBanco: n('limite_banco', REGRAS_2027.limiteBanco),
    valorHoraAcimaLimite: n('valor_hora_acima_limite', REGRAS_2027.valorHoraAcimaLimite), valorHoraFimDeSemana: n('valor_hora_fds', REGRAS_2027.valorHoraFimDeSemana),
    semanasReduzidas: lerSemanas(p.semanas_reduzidas),
  };
}
