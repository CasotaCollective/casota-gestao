'use server';
import { revalidatePath } from 'next/cache';
import { sessao, eSocio } from '@/lib/sessao';
import { calcularFecho, PRIMEIRO_MES_APP } from './calculo';

export async function fecharMes(pessoaId: string, mes: string, horasPagar: number): Promise<{ erro?: string }> {
  const { sb, pessoa } = await sessao();
  if (!eSocio(pessoa)) return { erro: 'Só os sócios fecham o mês.' };
  if (mes < PRIMEIRO_MES_APP) return { erro: 'Os meses de 2026 foram fechados no Excel (os pagamentos já vieram na importação).' };
  try {
    const f = await calcularFecho(sb, pessoaId, mes, Math.round(Number(horasPagar) * 100) / 100);
    const { error } = await sb.rpc('registar_fecho', { p_pessoa: pessoaId, p_mes: `${mes}-01`, p: {
      extra_semanal: f.extraSemanal, horas_fim_semana: f.horasFimDeSemana, banco_antes: f.bancoAntes, horas_pagas: f.horasPagas,
      valor_hora_pago: f.regras.valorHoraAcimaLimite, valor_hora_fds: f.regras.valorHoraFimDeSemana, valor_horas: f.valorHoras,
      suplemento_fds: f.suplementoFimDeSemana, total_a_pagar: f.totalAPagar } });
    if (error) return { erro: error.message };
    revalidatePath('/horas', 'layout');
    return {};
  } catch (e) { return { erro: (e as Error).message }; }
}

export async function reabrirMes(id: number): Promise<{ erro?: string }> {
  const { sb, pessoa } = await sessao();
  if (!eSocio(pessoa)) return { erro: 'Só os sócios reabrem o mês.' };
  const { error } = await sb.rpc('reabrir_fecho', { p_id: id });
  if (error) return { erro: error.message };
  revalidatePath('/horas', 'layout');
  return {};
}
