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

const revalidar = () => { for (const p of ['/projetos', '/producao', '/horas', '/espaco', '/']) revalidatePath(p, 'layout'); };

export async function definirGestor(id: string, gestorId: string | null): Promise<{ erro?: string }> {
  const { sb, pessoa } = await sessao();
  if (!eSocio(pessoa)) return { erro: 'Só os sócios escolhem o gestor do projeto.' };
  const { error } = await sb.from('projeto').update({ gestor_id: gestorId || null }).eq('id', id);
  if (error) return { erro: error.message };
  revalidar(); return {};
}

export async function fecharProjeto(id: string, nota: string): Promise<{ erro?: string }> {
  const { sb } = await sessao();
  const { error } = await sb.rpc('fechar_projeto', { p_id: id, p_nota: nota });
  if (error) return { erro: error.message };
  revalidar(); return {};
}

export async function reabrirProjeto(id: string): Promise<{ erro?: string }> {
  const { sb } = await sessao();
  const { error } = await sb.rpc('reabrir_projeto', { p_id: id });
  if (error) return { erro: error.message };
  revalidar(); return {};
}
