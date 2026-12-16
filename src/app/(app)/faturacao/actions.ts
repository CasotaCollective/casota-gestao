'use server';
import { revalidatePath } from 'next/cache';
import { sessao, eSocio } from '@/lib/sessao';
import type { SaftLido } from '@/lib/saft';

async function socio() { const s = await sessao(); if (!eSocio(s.pessoa)) throw new Error('Só os sócios veem a faturação.'); return s; }

export async function importarSaft(dados: SaftLido & { ficheiro: string; sha256: string }):
  Promise<{ novas?: number; atualizadas?: number; recebimentos?: number; por_atribuir?: number; erro?: string }> {
  try {
    const { sb } = await socio();
    const { data, error } = await sb.rpc('importar_saft', { p: dados });
    if (error) return { erro: error.message };
    revalidatePath('/faturacao');
    return data as { novas: number; atualizadas: number; recebimentos: number; por_atribuir: number };
  } catch (e) { return { erro: (e as Error).message }; }
}

/** Atribui a fatura a um ou mais projetos (repartição) ou marca-a como outro proveito. */
export async function atribuirFatura(faturaId: string, partes: { projetoId: string; valor: number }[] | 'outro_proveito' | null): Promise<{ erro?: string }> {
  try {
    const { sb } = await socio();
    const { data: f } = await sb.from('fatura').select('base').eq('id', faturaId).single();
    if (!f) return { erro: 'Fatura não encontrada.' };
    if (Array.isArray(partes)) {
      const soma = Math.round(partes.reduce((a, p) => a + Number(p.valor), 0) * 100) / 100;
      if (Math.abs(soma - Number(f.base)) > 0.01) return { erro: `A repartição soma ${soma.toFixed(2)} €, mas a fatura tem ${Number(f.base).toFixed(2)} € sem IVA.` };
      if (new Set(partes.map((p) => p.projetoId)).size !== partes.length) return { erro: 'O mesmo projeto aparece duas vezes.' };
    }
    const { error: e1 } = await sb.from('fatura_projeto').delete().eq('fatura_id', faturaId);
    if (e1) return { erro: e1.message };
    const { error: e2 } = await sb.from('fatura').update({ classificacao: partes === 'outro_proveito' ? 'outro_proveito' : 'projeto' }).eq('id', faturaId);
    if (e2) return { erro: e2.message };
    if (Array.isArray(partes) && partes.length) {
      const { error } = await sb.from('fatura_projeto').insert(partes.map((p) => ({ fatura_id: faturaId, projeto_id: p.projetoId, valor: Math.round(p.valor * 100) / 100 })));
      if (error) return { erro: error.message };
    }
    revalidatePath('/faturacao');
    return {};
  } catch (e) { return { erro: (e as Error).message }; }
}
