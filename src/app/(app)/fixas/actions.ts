'use server';
import { revalidatePath } from 'next/cache';
import { sessao, eSocio } from '@/lib/sessao';

async function socio() { const s = await sessao(); if (!eSocio(s.pessoa)) throw new Error('Só os sócios mexem nas despesas fixas.'); return s; }
const data = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const fim = (e: { message: string } | null) => (e ? { erro: e.message } : (revalidatePath('/fixas'), {}));
export interface DadosFixa { grupo: string; categoria: string; descricao: string; pessoas: string; nPessoas: number; periodicidade: string; valor: number; inicio: string; fim: string; sujeitoSS: boolean; taxaSS: string; taxaSSFim?: string; observacoes: string }

export async function guardarFixa(d: DadosFixa, id?: number): Promise<{ erro?: string }> {
  try {
    const { sb } = await socio();
    if (!d.descricao.trim() || !d.categoria.trim()) return { erro: 'Falta a descrição ou a categoria.' };
    if (!data(d.inicio)) return { erro: 'Indica a data de início.' };
    if (d.fim && (!data(d.fim) || d.fim < d.inicio)) return { erro: 'A data de fim tem de ser depois do início.' };
    if (!(Number(d.valor) >= 0) || !(Number(d.nPessoas) > 0)) return { erro: 'Valor ou n.º de pessoas inválido.' };
    const linha = {
      grupo: d.grupo, categoria: d.categoria.trim(), descricao: d.descricao.trim(), pessoas: d.pessoas.trim() || null, n_pessoas: Number(d.nPessoas),
      periodicidade: d.periodicidade, valor: Number(d.valor), inicio: d.inicio, fim: d.fim || null, sujeito_ss: d.grupo === 'pessoal' && d.sujeitoSS,
      taxa_ss: d.taxaSS.trim() ? Number(d.taxaSS.replace(',', '.')) / 100 : null, taxa_ss_fim: d.taxaSS.trim() && d.taxaSSFim ? d.taxaSSFim : null, observacoes: d.observacoes.trim() || null,
    };
    const { error } = id ? await sb.from('despesa_fixa').update(linha).eq('id', id) : await sb.from('despesa_fixa').insert(linha);
    return fim(error);
  } catch (e) { return { erro: (e as Error).message }; }
}

/** Mudança de valor a partir de uma data: a linha atual termina na véspera e nasce uma igual com o valor novo. */
export async function mudarValor(id: number, valor: number, aPartirDe: string): Promise<{ erro?: string }> {
  try {
    const { sb } = await socio();
    if (!data(aPartirDe) || !(valor >= 0)) return { erro: 'Data ou valor inválido.' };
    const { data: l } = await sb.from('despesa_fixa').select('*').eq('id', id).single();
    if (!l) return { erro: 'Linha não encontrada.' };
    if (aPartirDe <= l.inicio) { const { error } = await sb.from('despesa_fixa').update({ valor }).eq('id', id); return fim(error); }
    const vespera = new Date(new Date(aPartirDe + 'T00:00:00Z').getTime() - 86400000).toISOString().slice(0, 10);
    const { error: e1 } = await sb.from('despesa_fixa').update({ fim: vespera }).eq('id', id);
    if (e1) return { erro: e1.message };
    const { id: _i, criado_em: _c, criado_por: _p, origem: _o, ...resto } = l;
    const { error } = await sb.from('despesa_fixa').insert({ ...resto, valor, inicio: aPartirDe, fim: l.fim && l.fim >= aPartirDe ? l.fim : null });
    return fim(error);
  } catch (e) { return { erro: (e as Error).message }; }
}

export async function terminarFixa(id: number, dataFim: string | null): Promise<{ erro?: string }> {
  try { const { sb } = await socio(); const { error } = await sb.from('despesa_fixa').update({ fim: dataFim }).eq('id', id); return fim(error); }
  catch (e) { return { erro: (e as Error).message }; }
}

export async function apagarFixa(id: number): Promise<{ erro?: string }> {
  try { const { sb } = await socio(); const { error } = await sb.from('despesa_fixa').delete().eq('id', id); return fim(error); }
  catch (e) { return { erro: (e as Error).message }; }
}

/** Valores reais de cada mês de um ano (vazio = usa o previsto). */
export async function guardarReais(id: number, ano: number, meses: (number | null)[]): Promise<{ erro?: string }> {
  try {
    const { sb } = await socio();
    const { error: e1 } = await sb.from('despesa_fixa_valor').delete().eq('fixa_id', id).gte('mes', `${ano}-01-01`).lte('mes', `${ano}-12-01`);
    if (e1) return { erro: e1.message };
    const linhas = meses.flatMap((v, i) => (v === null ? [] : [{ fixa_id: id, mes: `${ano}-${String(i + 1).padStart(2, '0')}-01`, valor: v }]));
    if (linhas.length) { const { error } = await sb.from('despesa_fixa_valor').insert(linhas); return fim(error); }
    return fim(null);
  } catch (e) { return { erro: (e as Error).message }; }
}
