'use server';
import { revalidatePath } from 'next/cache';
import { sessao, eSocio } from '@/lib/sessao';

export type Proveito = { id?: number; data: string; entidade: string; descricao: string; valor: number; projeto_id: string | null; observacoes: string };

export async function guardarProveito(p: Proveito): Promise<{ erro?: string }> {
  const { sb, pessoa } = await sessao();
  if (!eSocio(pessoa)) return { erro: 'Só os sócios lançam outros proveitos.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.data)) return { erro: 'Escolhe a data.' };
  if (!p.descricao.trim()) return { erro: 'Escreve a descrição.' };
  if (!Number.isFinite(p.valor) || p.valor === 0) return { erro: 'Indica o valor.' };
  const dados = { data: p.data, entidade: p.entidade.trim() || null, descricao: p.descricao.trim(), valor: Math.round(p.valor * 100) / 100,
    projeto_id: p.projeto_id || null, observacoes: p.observacoes.trim() || null };
  const { error } = p.id ? await sb.from('outro_proveito').update(dados).eq('id', p.id) : await sb.from('outro_proveito').insert(dados);
  if (error) return { erro: error.message };
  revalidatePath('/exercicio'); return {};
}

export async function apagarProveito(id: number): Promise<{ erro?: string }> {
  const { sb, pessoa } = await sessao();
  if (!eSocio(pessoa)) return { erro: 'Só os sócios apagam outros proveitos.' };
  const { error } = await sb.from('outro_proveito').delete().eq('id', id);
  if (error) return { erro: error.message };
  revalidatePath('/exercicio'); return {};
}
