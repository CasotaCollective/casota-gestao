'use server';
import { revalidatePath } from 'next/cache';
import { sessao, eSocio } from '@/lib/sessao';

export async function mudarCorProjeto(id: string, cor: string): Promise<{ erro?: string }> {
  const { sb, pessoa } = await sessao();
  if (!eSocio(pessoa)) return { erro: 'Só os sócios mudam a cor do projeto.' };
  if (!/^#[0-9A-Fa-f]{6}$/.test(cor)) return { erro: 'Cor inválida.' };
  const { error } = await sb.from('projeto').update({ cor }).eq('id', id);
  if (error) return { erro: error.message };
  revalidatePath('/projetos', 'layout'); revalidatePath('/horas', 'layout');
  return {};
}
