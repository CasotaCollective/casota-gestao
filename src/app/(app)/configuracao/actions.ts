'use server';
import { revalidatePath } from 'next/cache';
import { sessao, eSocio } from '@/lib/sessao';

async function socio() { const s = await sessao(); if (!eSocio(s.pessoa)) throw new Error('Só os sócios mudam a configuração.'); return s; }
const ok = (e: { message: string } | null) => (e ? { erro: e.message } : (revalidatePath('/', 'layout'), {}));

export async function guardarParametros(ano: number, valores: Record<string, number | string | Record<string, number>>): Promise<{ erro?: string }> {
  try {
    const { sb } = await socio();
    const linhas = Object.entries(valores).filter(([, v]) => v !== '' && v !== null).map(([chave, v]) => ({ exercicio: ano, chave, valor: typeof v === 'number' ? v : v }));
    const { error } = await sb.from('parametro').upsert(linhas, { onConflict: 'exercicio,chave' });
    return ok(error);
  } catch (e) { return { erro: (e as Error).message }; }
}

export async function novoCustoHora(pessoaId: string | null, valor: number, inicio: string): Promise<{ erro?: string }> {
  try {
    const { sb } = await socio();
    if (!(valor >= 0)) return { erro: 'Valor inválido.' };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(inicio)) return { erro: 'Data inválida.' };
    let q = sb.from('custo_hora').update({ fim: new Date(new Date(inicio + 'T00:00:00Z').getTime() - 86400000).toISOString().slice(0, 10) }).is('fim', null).lt('inicio', inicio);
    q = pessoaId ? q.eq('pessoa_id', pessoaId) : q.is('pessoa_id', null);
    const { error: e1 } = await q;
    if (e1) return { erro: e1.message };
    const { error } = await sb.from('custo_hora').insert({ pessoa_id: pessoaId, valor, inicio });
    return ok(error);
  } catch (e) { return { erro: (e as Error).message }; }
}

export async function guardarNomeSocios(ano: number, nome: string): Promise<{ erro?: string }> {
  try { const { sb } = await socio(); const { error } = await sb.from('pagamentos_socios_nome').upsert({ exercicio: ano, nome: nome.trim() }); return ok(error); }
  catch (e) { return { erro: (e as Error).message }; }
}

export async function guardarPessoa(p: { id?: string; nome: string; email: string; perfil: string; ativo: boolean }): Promise<{ erro?: string }> {
  try {
    const { sb } = await socio();
    if (!p.nome.trim()) return { erro: 'Falta o nome.' };
    const dados = { nome: p.nome.trim(), email: p.email.trim().toLowerCase() || null, perfil: p.perfil, ativo: p.ativo };
    const { error } = p.id ? await sb.from('pessoa').update(dados).eq('id', p.id) : await sb.from('pessoa').insert(dados);
    return ok(error);
  } catch (e) { return { erro: (e as Error).message }; }
}

export async function alternarCategoria(nome: string, ativa: boolean): Promise<{ erro?: string }> {
  try { const { sb } = await socio(); const { error } = await sb.from('categoria_despesa').update({ ativa }).eq('nome', nome); return ok(error); }
  catch (e) { return { erro: (e as Error).message }; }
}

export async function novaCategoria(nome: string): Promise<{ erro?: string }> {
  try {
    const { sb } = await socio();
    const n = nome.trim().replace(/\s+/g, ' ');
    if (!n) return { erro: 'Escreve o nome da categoria.' };
    const { data: existe } = await sb.from('categoria_despesa').select('nome').ilike('nome', n).maybeSingle();
    if (existe) return { erro: `Já existe a categoria «${existe.nome}».` };
    const { data: ult } = await sb.from('categoria_despesa').select('ordem').order('ordem', { ascending: false }).limit(1).maybeSingle();
    const { error } = await sb.from('categoria_despesa').insert({ nome: n, ordem: (Number(ult?.ordem) || 0) + 1 });
    return ok(error);
  } catch (e) { return { erro: (e as Error).message }; }
}

const ESTADOS_PROJ = ['sem_orcamento', 'em_orcamento', 'adjudicado', 'em_producao', 'concluido', 'cancelado'];
const limpa = (m: string) => m.replace(/^.*?ERROR:\s*/i, '');

export async function mudarEstadoProjeto(id: string, estado: string): Promise<{ erro?: string }> {
  try {
    const { sb } = await socio();
    if (!ESTADOS_PROJ.includes(estado)) return { erro: 'Estado inválido.' };
    const { error } = await sb.from('projeto').update({ estado }).eq('id', id);
    return ok(error);
  } catch (e) { return { erro: (e as Error).message }; }
}

export async function renomearProjetoConfig(id: string, nome: string): Promise<{ erro?: string }> {
  try { const { sb } = await socio(); const { error } = await sb.rpc('renomear_projeto', { p_id: id, p_nome: nome }); return error ? { erro: limpa(error.message) } : ok(null); }
  catch (e) { return { erro: (e as Error).message }; }
}

export async function novoProjetoConfig(nome: string, forcar: boolean): Promise<{ erro?: string; id?: string; parecidos?: { id: string; nome: string }[] }> {
  try {
    const { sb } = await socio();
    const { data, error } = await sb.rpc('criar_projeto', { p_nome: nome, p_forcar: forcar });
    if (error) return { erro: limpa(error.message) };
    const r = data as { id?: string; parecidos?: { id: string; nome: string }[] };
    if (r.id) revalidatePath('/', 'layout');
    return r;
  } catch (e) { return { erro: (e as Error).message }; }
}

export async function novaAtividadeConfig(nome: string): Promise<{ erro?: string }> {
  try { const { sb } = await socio(); const { error } = await sb.rpc('criar_atividade', { p_nome: nome }); return error ? { erro: limpa(error.message) } : ok(null); }
  catch (e) { return { erro: (e as Error).message }; }
}
