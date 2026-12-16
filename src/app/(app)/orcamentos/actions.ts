'use server';
import { revalidatePath } from 'next/cache';
import { sessao, eSocio } from '@/lib/sessao';

const limpa = (m: string) => /row-level security/.test(m) ? 'Só os sócios podem mexer em orçamentos.' : m;

async function socio() {
  const s = await sessao();
  if (!eSocio(s.pessoa)) throw new Error('Só os sócios podem mexer em orçamentos.');
  return s;
}

export async function criarOrcamento(f: { projetoId: string; nomeCorrigido?: string; copiarDe?: string | null; imprevistos: number; desconto: number; nomeOpcao?: string }):
  Promise<{ orc?: string; versao?: string; erro?: string }> {
  try {
    const { sb } = await socio();
    if (f.nomeCorrigido?.trim()) {
      const { error } = await sb.rpc('renomear_projeto', { p_id: f.projetoId, p_nome: f.nomeCorrigido });
      if (error) return { erro: limpa(error.message) };
    }
    const { data, error } = await sb.rpc('criar_orcamento', {
      p_projeto: f.projetoId, p_copiar_de: f.copiarDe || null, p_imprevistos: f.imprevistos / 100, p_desconto: f.desconto / 100, p_nome_opcao: f.nomeOpcao ?? null,
    });
    if (error) return { erro: limpa(error.message) };
    const versao = data as string;
    const { data: v } = await sb.from('orcamento_versao').select('orcamento_id').eq('id', versao).single();
    revalidatePath('/orcamentos');
    return { orc: v?.orcamento_id, versao };
  } catch (e) { return { erro: (e as Error).message }; }
}

export async function guardarVersao(versao: string, params: Record<string, unknown>, linhas: Record<string, unknown>[]): Promise<{ erro?: string }> {
  try {
    const { sb } = await socio();
    const { error } = await sb.rpc('guardar_versao', { p_versao: versao, p_params: params, p_linhas: linhas });
    if (error) return { erro: limpa(error.message) };
    revalidatePath('/orcamentos', 'layout');
    return {};
  } catch (e) { return { erro: (e as Error).message }; }
}

export async function mudarEstado(versao: string, estado: string): Promise<{ erro?: string }> {
  try {
    const { sb } = await socio();
    const { error } = await sb.rpc('mudar_estado_versao', { p_versao: versao, p_estado: estado });
    if (error) return { erro: limpa(error.message) };
    revalidatePath('/orcamentos', 'layout');
    return {};
  } catch (e) { return { erro: (e as Error).message }; }
}

export async function novaVersao(origem: string, novaOpcao: boolean, motivo?: string): Promise<{ versao?: string; erro?: string }> {
  try {
    const { sb } = await socio();
    const { data, error } = await sb.rpc('nova_versao', { p_origem: origem, p_nova_opcao: novaOpcao, p_motivo: motivo ?? null });
    if (error) return { erro: limpa(error.message) };
    revalidatePath('/orcamentos', 'layout');
    return { versao: data as string };
  } catch (e) { return { erro: (e as Error).message }; }
}

export async function renomearProjeto(id: string, nome: string): Promise<{ erro?: string }> {
  try {
    const { sb } = await socio();
    const { error } = await sb.rpc('renomear_projeto', { p_id: id, p_nome: nome });
    if (error) return { erro: limpa(error.message) };
    revalidatePath('/', 'layout');
    return {};
  } catch (e) { return { erro: (e as Error).message }; }
}

export async function guardarCliente(orc: string, c: Record<string, string>): Promise<{ erro?: string }> {
  try {
    const { sb } = await socio();
    const { error } = await sb.rpc('guardar_cliente_orcamento', { p_orc: orc, p_cliente: c });
    if (error) return { erro: limpa(error.message) };
    revalidatePath('/orcamentos', 'layout');
    return {};
  } catch (e) { return { erro: (e as Error).message }; }
}
