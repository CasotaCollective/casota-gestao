'use server';
import { revalidatePath } from 'next/cache';
import { sessao } from '@/lib/sessao';

type R = { erro?: string };
const fim = (e: { message: string } | null): R => (e ? { erro: e.message } : (revalidatePath('/espaco'), revalidatePath('/'), {}));
async function eu() { const s = await sessao(); if (!s.pessoa) throw new Error('Sem pessoa associada.'); return s; }
const tenta = async (fn: () => Promise<R>): Promise<R> => { try { return await fn(); } catch (e) { return { erro: (e as Error).message }; } };

export const novaTarefa = async (texto: string, prazo: string | null) => tenta(async () => {
  const { sb, pessoa } = await eu(); if (!texto.trim()) return { erro: 'Escreve a tarefa.' };
  return fim((await sb.from('pessoal_tarefa').insert({ pessoa_id: pessoa!.id, texto: texto.trim(), prazo: prazo || null })).error);
});
export const marcarTarefa = async (id: number, feita: boolean) => tenta(async () => {
  const { sb } = await eu(); return fim((await sb.from('pessoal_tarefa').update({ feita, feita_em: feita ? new Date().toISOString() : null }).eq('id', id)).error);
});
export const editarTarefa = async (id: number, texto: string, prazo: string | null) => tenta(async () => {
  const { sb } = await eu(); return fim((await sb.from('pessoal_tarefa').update({ texto: texto.trim(), prazo: prazo || null }).eq('id', id)).error);
});
export const apagarTarefa = async (id: number) => tenta(async () => { const { sb } = await eu(); return fim((await sb.from('pessoal_tarefa').delete().eq('id', id)).error); });
export const limparFeitas = async () => tenta(async () => { const { sb, pessoa } = await eu(); return fim((await sb.from('pessoal_tarefa').delete().eq('pessoa_id', pessoa!.id).eq('feita', true)).error); });
export const guardarNotas = async (texto: string) => tenta(async () => {
  const { sb, pessoa } = await eu();
  const { error } = await sb.from('pessoal_nota').upsert({ pessoa_id: pessoa!.id, texto, atualizado_em: new Date().toISOString() }, { onConflict: 'pessoa_id' });
  return error ? { erro: error.message } : {};
});
export const novoLink = async (titulo: string, url: string) => tenta(async () => {
  const { sb, pessoa } = await eu();
  let u = url.trim(); if (!u) return { erro: 'Cola o link.' }; if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
  return fim((await sb.from('pessoal_link').insert({ pessoa_id: pessoa!.id, titulo: titulo.trim() || u.replace(/^https?:\/\//, '').slice(0, 60), url: u })).error);
});
export const apagarLink = async (id: number) => tenta(async () => { const { sb } = await eu(); return fim((await sb.from('pessoal_link').delete().eq('id', id)).error); });
