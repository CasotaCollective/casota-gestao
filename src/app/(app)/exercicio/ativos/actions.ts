'use server';
import { revalidatePath } from 'next/cache';
import { sessao, eSocio } from '@/lib/sessao';

async function socio() {
  const s = await sessao();
  if (!eSocio(s.pessoa)) throw new Error('Só os sócios gerem os ativos.');
  return s;
}
const fim = (error: { message: string } | null) => { if (error) return { erro: error.message }; revalidatePath('/exercicio', 'layout'); return {}; };
const n = (x: string | number) => (typeof x === 'number' ? x : Number(String(x).replace(/\s/g, '').replace(',', '.')));

export type DadosAtivo = { id?: string; descricao: string; categoria: string; inicio: string; valor: string; vida: string; socio: boolean; provisorio: boolean; despesaId: string; notas: string };

export async function guardarAtivo(d: DadosAtivo): Promise<{ erro?: string; id?: string }> {
  try {
    const { sb } = await socio();
    if (!d.descricao.trim()) return { erro: 'Escreve o que é o bem.' };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.inicio)) return { erro: 'Escolhe a data de compra.' };
    const valor = n(d.valor), vida = n(d.vida);
    if (!(valor > 0)) return { erro: 'Indica o valor sem IVA.' };
    if (!(vida > 0 && vida <= 50)) return { erro: 'Indica a vida útil em anos (ex.: 3).' };
    const dados = { descricao: d.descricao.trim(), categoria: d.categoria.trim() || null, inicio: d.inicio, valor, vida_anos: vida, suportado_por_socio: d.socio,
      provisorio: d.provisorio, despesa_id: d.despesaId || null, notas: d.notas.trim() || null };
    if (d.id) return fim((await sb.from('ativo').update(dados).eq('id', d.id)).error);
    const { data: cod, error: e1 } = await sb.rpc('novo_codigo_ativo', { p_data: d.inicio });
    if (e1) return { erro: e1.message };
    const { error } = await sb.from('ativo').insert({ id: cod as string, ...dados });
    return { ...fim(error), id: cod as string };
  } catch (e) { return { erro: (e as Error).message }; }
}

export async function confirmarAtivo(id: string, provisorio: boolean): Promise<{ erro?: string }> {
  try { const { sb } = await socio(); return fim((await sb.from('ativo').update({ provisorio }).eq('id', id)).error); } catch (e) { return { erro: (e as Error).message }; }
}

export async function abaterAtivo(id: string, data: string | null, valorVenda: string): Promise<{ erro?: string }> {
  try {
    const { sb } = await socio();
    if (data && !/^\d{4}-\d{2}-\d{2}$/.test(data)) return { erro: 'Escolhe a data.' };
    return fim((await sb.from('ativo').update({ abate_data: data, abate_valor: data ? n(valorVenda || '0') || 0 : null }).eq('id', id)).error);
  } catch (e) { return { erro: (e as Error).message }; }
}

export async function amortizacaoConfirmada(id: string, exercicio: number, valor: string): Promise<{ erro?: string }> {
  try {
    const { sb } = await socio();
    if (!valor.trim()) return fim((await sb.from('amortizacao_confirmada').delete().eq('ativo_id', id).eq('exercicio', exercicio)).error);
    const v = n(valor); if (!Number.isFinite(v) || v < 0) return { erro: 'Valor inválido.' };
    return fim((await sb.from('amortizacao_confirmada').upsert({ ativo_id: id, exercicio, valor: v })).error);
  } catch (e) { return { erro: (e as Error).message }; }
}

export async function apagarAtivo(id: string): Promise<{ erro?: string }> {
  try {
    const { sb } = await socio();
    await sb.from('amortizacao_confirmada').delete().eq('ativo_id', id);
    return fim((await sb.from('ativo').delete().eq('id', id)).error);
  } catch (e) { return { erro: (e as Error).message }; }
}

/** O bem deixa de ser investimento: a ficha sai e a despesa ligada passa a custo corrente (conta inteira no ano da compra). */
export async function passarACusto(id: string): Promise<{ erro?: string; despesa?: string }> {
  try {
    const { sb } = await socio();
    const { data: a } = await sb.from('ativo').select('id, descricao, valor, inicio, despesa_id, suportado_por_socio').eq('id', id).maybeSingle();
    if (!a) return { erro: 'Ativo não encontrado.' };
    let despesaId = a.despesa_id as string | null;
    if (despesaId) {
      const { error } = await sb.from('despesa').update({ tratamento: 'corrente', anos_amortizacao: null, possivel_investimento: false }).eq('id', despesaId);
      if (error) return { erro: error.message };
    } else {
      // bem lançado só na Gestão (sem despesa): cria a despesa corrente com o valor da ficha
      if (a.suportado_por_socio) return { erro: 'Este bem foi pago por um sócio e não tem despesa. Lança a despesa PAÇO em Despesas (sem marcar investimento) e depois apaga esta ficha.' };
      const { data: nova, error } = await sb.from('despesa').insert({
        data: a.inicio, descricao: a.descricao, total: a.valor, custo_liquido: a.valor, regime_iva: 'Misto / manual', categoria: 'Equipamento',
        tratamento: 'corrente', tipo: 'pago_pela_casota', projeto_id: null, scan_bizdocs: false,
        observacoes: `Passado a custo direto a partir do ativo ${a.id} (lançado só na Gestão).`,
      }).select('id').single();
      if (error) return { erro: error.message };
      despesaId = nova.id;
    }
    await sb.from('amortizacao_confirmada').delete().eq('ativo_id', id);
    const { error: e2 } = await sb.from('ativo').delete().eq('id', id);
    if (e2) return { erro: e2.message };
    revalidatePath('/despesas', 'layout');
    revalidatePath('/exercicio', 'layout');
    return { despesa: despesaId ?? undefined };
  } catch (e) { return { erro: (e as Error).message }; }
}

// ---------- documentos da contabilidade ----------
export async function guardarDocumento(d: { id?: number; exercicio: number; tipo: string; data: string; nome: string | null; caminho: string | null; valores: Record<string, number>; notas: string }): Promise<{ erro?: string }> {
  try {
    const { sb } = await socio();
    const dados = { exercicio: d.exercicio, tipo: d.tipo, data_documento: d.data || null, valores: d.valores, notas: d.notas.trim() || null, ...(d.caminho ? { caminho: d.caminho, nome_ficheiro: d.nome } : {}) };
    return fim((d.id ? await sb.from('documento_contabilidade').update(dados).eq('id', d.id) : await sb.from('documento_contabilidade').insert(dados)).error);
  } catch (e) { return { erro: (e as Error).message }; }
}

export async function apagarDocumento(id: number): Promise<{ erro?: string }> {
  try {
    const { sb } = await socio();
    const { data } = await sb.from('documento_contabilidade').select('caminho').eq('id', id).maybeSingle();
    if (data?.caminho) await sb.storage.from('contabilidade').remove([data.caminho]);
    return fim((await sb.from('documento_contabilidade').delete().eq('id', id)).error);
  } catch (e) { return { erro: (e as Error).message }; }
}

export async function abrirDocumento(id: number): Promise<{ erro?: string; url?: string }> {
  try {
    const { sb } = await socio();
    const { data } = await sb.from('documento_contabilidade').select('caminho').eq('id', id).maybeSingle();
    if (!data?.caminho) return { erro: 'Este documento não tem ficheiro.' };
    const { data: s, error } = await sb.storage.from('contabilidade').createSignedUrl(data.caminho, 120);
    return error ? { erro: error.message } : { url: s.signedUrl };
  } catch (e) { return { erro: (e as Error).message }; }
}
