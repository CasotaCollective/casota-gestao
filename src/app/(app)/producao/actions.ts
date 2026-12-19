'use server';
import { revalidatePath } from 'next/cache';
import { sessao } from '@/lib/sessao';

// Campos que cada tabela de produção aceita (o resto é ignorado)
const CAMPOS: Record<string, string[]> = {
  marco: ['projeto_id', 'nome', 'tipo', 'inicio', 'fim', 'dia_inteiro', 'local', 'notas', 'feito', 'hora_inicio', 'hora_fim', 'cor', 'pessoas', 'convidados', 'links'],
  tarefa: ['projeto_id', 'seccao', 'titulo', 'feita', 'responsavel', 'prazo', 'notas', 'ordem'],
  projeto_equipa: ['projeto_id', 'pessoa_id', 'nome', 'funcao', 'telefone', 'email', 'ordem'],
  local_producao: ['projeto_id', 'nome', 'tipo', 'regiao', 'morada', 'mapa_url', 'farmacia_url', 'hospital_url', 'contacto', 'notas', 'fotos', 'ordem'],
  anexo: ['projeto_id', 'nome', 'url', 'caminho', 'tipo_mime'],
  shot: ['projeto_id', 'cena', 'numero', 'int_ext', 'local', 'altura_dia', 'tipo_plano', 'angulo', 'movimento', 'audio', 'personagens', 'descricao', 'notas', 'referencia', 'filmado', 'ordem'],
  callsheet: ['projeto_id', 'data', 'titulo', 'objetivo', 'cenas', 'local_ids', 'horario_rodagem', 'wrap', 'scripts_url', 'notas'],
  callsheet_linha: ['callsheet_id', 'horas', 'tarefa', 'equipa', 'ordem'],
  casting_papel: ['projeto_id', 'nome', 'perfil', 'dias', 'cachet_previsto', 'ordem', 'referencias', 'video_url'],
  casting_candidato: ['papel_id', 'nome', 'idade', 'altura_cm', 'cidade', 'telefone', 'email', 'instagram', 'agencia', 'selftape_url', 'disponibilidade', 'cachet', 'estado', 'avaliacao', 'notas', 'fotos', 'autorizacao_imagem', 'video_url'],
};
const NUMEROS = new Set(['numero', 'ordem', 'idade', 'altura_cm', 'avaliacao', 'cachet', 'cachet_previsto', 'callsheet_id', 'papel_id']);

async function equipa() {
  const s = await sessao();
  if (!s.pessoa || !['socio', 'colaboradora', 'producao'].includes(s.pessoa.perfil)) throw new Error('Sem acesso à produção.');
  return s;
}
const limpar = (tabela: string, dados: Record<string, unknown>) => {
  const out: Record<string, unknown> = {};
  for (const k of CAMPOS[tabela] ?? []) if (k in dados) {
    let v = dados[k];
    if (typeof v === 'string') { v = v.trim(); if (v === '') v = null; }
    if (v != null && NUMEROS.has(k)) { const n = Number(String(v).replace(/\s/g, '').replace(',', '.')); v = Number.isFinite(n) ? n : null; }
    if (k === 'responsavel' || k === 'pessoa_id') v = v || null;
    if (k === 'local_ids') v = Array.isArray(v) ? v.map(Number).filter(Number.isFinite) : [];
    if (k === 'pessoas') v = Array.isArray(v) ? v.filter(Boolean) : [];
    out[k] = v;
  }
  return out;
};

export async function guardar(tabela: string, dados: Record<string, unknown>, id?: number): Promise<{ erro?: string; id?: number }> {
  try {
    if (!CAMPOS[tabela]) return { erro: 'Tabela desconhecida.' };
    const { sb } = await equipa();
    const d = limpar(tabela, dados);
    const { data, error } = id ? await sb.from(tabela).update(d).eq('id', id).select('id').single() : await sb.from(tabela).insert(d).select('id').single();
    if (error) return { erro: error.message };
    revalidatePath('/producao', 'layout'); revalidatePath('/projetos', 'layout');
    return { id: data.id as number };
  } catch (e) { return { erro: (e as Error).message }; }
}

export async function apagar(tabela: string, id: number): Promise<{ erro?: string }> {
  try {
    if (!CAMPOS[tabela]) return { erro: 'Tabela desconhecida.' };
    const { sb } = await equipa();
    const { error } = await sb.from(tabela).delete().eq('id', id);
    if (error) return { erro: error.message };
    revalidatePath('/producao', 'layout'); revalidatePath('/projetos', 'layout'); return {};
  } catch (e) { return { erro: (e as Error).message }; }
}

export async function ordenar(tabela: string, ids: number[]): Promise<{ erro?: string }> {
  try {
    if (!CAMPOS[tabela]?.includes('ordem')) return { erro: 'Esta lista não se ordena.' };
    const { sb } = await equipa();
    for (let i = 0; i < ids.length; i++) await sb.from(tabela).update({ ordem: i + 1 }).eq('id', ids[i]);
    revalidatePath('/producao', 'layout'); revalidatePath('/projetos', 'layout'); return {};
  } catch (e) { return { erro: (e as Error).message }; }
}

export async function dadosProjeto(projeto: string, drive: string, notas: string): Promise<{ erro?: string }> {
  try {
    const { sb } = await equipa();
    const { error } = await sb.rpc('dados_producao', { p_projeto: projeto, p_drive: drive, p_notas: notas });
    if (error) return { erro: error.message };
    revalidatePath('/producao', 'layout'); revalidatePath('/projetos', 'layout'); return {};
  } catch (e) { return { erro: (e as Error).message }; }
}

/** Liga temporária para ver uma foto do armazenamento de produção. */
export async function urlsFotos(caminhos: string[]): Promise<Record<string, string>> {
  const { sb } = await equipa();
  if (!caminhos.length) return {};
  const { data } = await sb.storage.from('producao').createSignedUrls(caminhos, 3600);
  return Object.fromEntries((data ?? []).filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl]));
}

/** Copia uma call sheet (com os horários) para outro dia. */
export async function duplicarCallsheet(id: number, data: string): Promise<{ erro?: string }> {
  try {
    const { sb } = await equipa();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return { erro: 'Escolhe o dia.' };
    const { data: c, error: e1 } = await sb.from('callsheet').select('*').eq('id', id).single();
    if (e1 || !c) return { erro: e1?.message ?? 'Call sheet não encontrada.' };
    const { id: _id, criado_em: _c, ...resto } = c; void _id; void _c;
    const { data: nova, error: e2 } = await sb.from('callsheet').insert({ ...resto, data }).select('id').single();
    if (e2) return { erro: e2.message };
    const { data: ls } = await sb.from('callsheet_linha').select('horas, tarefa, equipa, ordem').eq('callsheet_id', id);
    if (ls?.length) { const { error } = await sb.from('callsheet_linha').insert(ls.map((l) => ({ ...l, callsheet_id: nova.id }))); if (error) return { erro: error.message }; }
    revalidatePath('/producao', 'layout'); revalidatePath('/projetos', 'layout'); return {};
  } catch (e) { return { erro: (e as Error).message }; }
}
