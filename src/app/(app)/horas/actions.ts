'use server';
import { revalidatePath } from 'next/cache';
import { sessao, sessaoReal } from '@/lib/sessao';
import { valida } from '@/lib/datas';

const FASES = ['Pré-produção', 'Produção', 'Pós-produção'];
const limpaErro = (m: string) =>
  /registo_horas_horas_check/.test(m) ? 'Um bloco não pode passar das 24 h num dia.' :
  /um_bloco_por_dia/.test(m) ? 'Já existe um bloco nesse dia com esse projeto e fase.' :
  /row-level security/.test(m) ? 'Não tens permissão para isto.' : m;

export async function registarHoras(f: {
  data: string; horas: number; projetoId?: string | null; atividadeId?: string | null; fase?: string | null; tarefa?: string; pessoaId?: string | null;
}): Promise<{ ok?: string; erro?: string }> {
  const { sb, pessoa } = await sessaoReal();
  if (!pessoa) return { erro: 'Conta sem pessoa associada.' };
  if (!valida(f.data)) return { erro: 'Data inválida.' };
  const horas = Math.round(Number(f.horas) * 100) / 100;
  if (!(horas > 0 && horas <= 24)) return { erro: 'Indica entre 0,25 e 24 horas.' };
  if (!f.projetoId === !f.atividadeId) return { erro: 'Escolhe um projeto ou uma atividade interna.' };
  if (f.projetoId && !FASES.includes(f.fase ?? '')) return { erro: 'Escolhe a fase do projeto.' };
  const alvo = f.pessoaId || pessoa.id;
  if (alvo !== pessoa.id && pessoa.perfil !== 'socio') return { erro: 'Só os sócios podem registar horas por outra pessoa.' };
  let q = sb.from('registo_horas').select('id').eq('pessoa_id', alvo).eq('data', f.data);
  q = f.projetoId ? q.eq('projeto_id', f.projetoId).eq('fase', f.fase!) : q.eq('atividade_id', f.atividadeId!);
  const { data: existente } = await q.maybeSingle();
  const { error } = await sb.rpc('registar_horas', {
    p_data: f.data, p_horas: horas, p_projeto: f.projetoId ?? null, p_atividade: f.atividadeId ?? null,
    p_fase: f.projetoId ? f.fase : null, p_tarefa: f.tarefa ?? null, p_pessoa: alvo,
  });
  if (error) return { erro: limpaErro(error.message) };
  revalidatePath('/horas');
  return { ok: existente ? 'Somado ao bloco que já existia nesse dia.' : 'Horas registadas.' };
}

export async function editarBloco(id: number, horas: number, tarefa: string): Promise<{ erro?: string }> {
  const { sb } = await sessaoReal();
  const h = Math.round(Number(horas) * 100) / 100;
  if (!(h > 0 && h <= 24)) return { erro: 'Indica entre 0,25 e 24 horas.' };
  const { error, count } = await sb.from('registo_horas')
    .update({ horas: h, tarefa: tarefa.trim() || null, atualizado_em: new Date().toISOString() }, { count: 'exact' }).eq('id', id);
  if (error) return { erro: limpaErro(error.message) };
  if (!count) return { erro: 'Não foi possível alterar este bloco.' };
  revalidatePath('/horas');
  return {};
}

export async function apagarBloco(id: number): Promise<{ erro?: string }> {
  const { sb } = await sessaoReal();
  const { error } = await sb.from('registo_horas').delete().eq('id', id);
  if (error) return { erro: limpaErro(error.message) };
  revalidatePath('/horas');
  return {};
}

export async function criarProjeto(nome: string, forcar: boolean): Promise<{ id?: string; parecidos?: { id: string; nome: string }[]; erro?: string }> {
  const { sb } = await sessaoReal();
  const { data, error } = await sb.rpc('criar_projeto', { p_nome: nome, p_forcar: forcar });
  if (error) return { erro: limpaErro(error.message) };
  revalidatePath('/horas');
  return data as { id?: string; parecidos?: { id: string; nome: string }[] };
}

export async function criarAtividade(nome: string): Promise<{ id?: string; nome?: string; erro?: string }> {
  const { sb } = await sessaoReal();
  const { data, error } = await sb.rpc('criar_atividade', { p_nome: nome });
  if (error) return { erro: limpaErro(error.message) };
  revalidatePath('/horas');
  return data as { id: string; nome: string };
}

async function soSocio() {
  const s = await sessao();
  if (s.pessoa?.perfil !== 'socio') throw new Error('Só os sócios podem fazer isto.');
  return s;
}

/** Oferta de horas a um projeto: as horas continuam registadas no projeto, mas descontam no banco de quem oferece. */
export async function oferecerHoras(f: { pessoaId: string; projetoId: string; horas: number; motivo: string; data: string }): Promise<{ erro?: string }> {
  try {
    const { sb } = await soSocio();
    const horas = Math.round(Number(f.horas) * 100) / 100;
    if (!(horas > 0)) return { erro: 'Indica as horas oferecidas.' };
    if (!f.projetoId) return { erro: 'Escolhe o projeto.' };
    if (!valida(f.data)) return { erro: 'Data inválida.' };
    const { error } = await sb.from('horas_oferecidas').insert({ pessoa_id: f.pessoaId, projeto_id: f.projetoId, horas, motivo: f.motivo.trim() || null, data: f.data });
    if (error) return { erro: limpaErro(error.message) };
    revalidatePath('/horas'); revalidatePath('/projetos', 'layout');
    return {};
  } catch (e) { return { erro: (e as Error).message }; }
}

/** Pagamento de horas do banco (não entra no resumo financeiro). */
export async function pagarHoras(f: { pessoaId: string; horas: number; data: string; nota: string; valorHora: number }): Promise<{ erro?: string }> {
  try {
    const { sb } = await soSocio();
    const horas = Math.round(Number(f.horas) * 100) / 100;
    if (!(horas > 0)) return { erro: 'Indica as horas a pagar.' };
    if (!valida(f.data)) return { erro: 'Data inválida.' };
    const { error } = await sb.from('movimento_banco').insert({ pessoa_id: f.pessoaId, horas, tipo: 'pagamento', data: f.data, nota: f.nota.trim() || null, valor_hora: f.valorHora });
    if (error) return { erro: limpaErro(error.message) };
    revalidatePath('/horas');
    return {};
  } catch (e) { return { erro: (e as Error).message }; }
}

export async function apagarMovimento(tipo: 'oferta' | 'banco', id: number): Promise<{ erro?: string }> {
  try {
    const { sb } = await soSocio();
    const { error } = await sb.from(tipo === 'oferta' ? 'horas_oferecidas' : 'movimento_banco').delete().eq('id', id);
    if (error) return { erro: limpaErro(error.message) };
    revalidatePath('/horas');
    return {};
  } catch (e) { return { erro: (e as Error).message }; }
}
