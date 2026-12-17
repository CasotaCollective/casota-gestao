import type { SupabaseClient } from '@supabase/supabase-js';
import { totaisVersao, type VersaoDb } from '@/lib/orcamentos';
import { num } from '@/lib/formato';

export interface Orcado {
  fonte: 'app' | 'excel'; venda: number | null; horas: number | null; horasPorFase: (number | null)[];
  custoInterno: number | null; custosExternos: number | null; custoPrevisto: number | null; margem: number | null;
  versoes: { id: string; orcamentoId: string }[];
}
export interface NumerosProjeto { projeto_id: string; horas: number; custo_horas: number; horas_oferecidas: number; despesas: number; faturado: number; recebido: number; em_especie: number; primeira: string | null; ultima: string | null }

const LINHAS = 'fase, tipo, equipa, quantidade, preco_aplicado, custo_ext_unit, horas_pessoa, incluir, servico, ordem, servico_id, papel, categoria, unidade, preco_tabela';

/** O que estava previsto para cada projeto: a(s) versão(ões) adjudicada(s) na app ou, se não houver, os valores do Excel de 2026. */
export async function orcados(sb: SupabaseClient, projetoId?: string): Promise<Map<string, Orcado>> {
  let qv = sb.from('orcamento_versao').select(`id, orcamento_id, opcao, nome_opcao, versao, estado, modelo, taxa_iva, imprevistos_pct, desconto_pct, custo_hora, orcamento!inner(projeto_id), orcamento_linha(${LINHAS})`).eq('estado', 'adjudicado');
  let qp = sb.from('projeto_previsto').select('*');
  if (projetoId) { qv = qv.eq('orcamento.projeto_id', projetoId); qp = qp.eq('projeto_id', projetoId); }
  const [{ data: vs }, { data: prev }] = await Promise.all([qv, qp]);
  const out = new Map<string, Orcado>();
  for (const v of vs ?? []) {
    const o = (Array.isArray(v.orcamento) ? v.orcamento[0] : v.orcamento) as { projeto_id: string };
    const t = totaisVersao(v as unknown as VersaoDb);
    const a = out.get(o.projeto_id) ?? { fonte: 'app' as const, venda: 0, horas: 0, horasPorFase: [0, 0, 0], custoInterno: 0, custosExternos: 0, custoPrevisto: 0, margem: 0, versoes: [] };
    a.venda! += t.vendaSemIva; a.horas! += t.horasTotal; a.horasPorFase = a.horasPorFase.map((x, i) => (x ?? 0) + t.horasPorFase[i]);
    a.custoInterno! += t.custoInterno; a.custosExternos! += t.custosExternos + t.imprevistos; a.custoPrevisto! += t.custoPrevisto; a.margem! += t.margem;
    a.versoes.push({ id: v.id, orcamentoId: v.orcamento_id });
    out.set(o.projeto_id, a);
  }
  for (const p of prev ?? []) {
    if (out.has(p.projeto_id)) continue;
    const n = (x: unknown) => (x === null || x === undefined ? null : num(x));
    out.set(p.projeto_id, { fonte: 'excel', venda: n(p.adjudicado) || null, horas: n(p.horas_previstas), horasPorFase: [n(p.horas_pre), n(p.horas_prod), n(p.horas_pos)],
      custoInterno: null, custosExternos: null, custoPrevisto: null, margem: null, versoes: [] });
  }
  return out;
}

export async function numeros(sb: SupabaseClient, projetoId?: string): Promise<Map<string, NumerosProjeto>> {
  const { data, error } = await sb.rpc('resumo_projetos', projetoId ? { p_projeto: projetoId } : {});
  if (error) throw new Error(error.message);
  const out = new Map<string, NumerosProjeto>();
  for (const r of (data ?? []) as Record<string, unknown>[]) {
    out.set(String(r.projeto_id), { projeto_id: String(r.projeto_id), horas: num(r.horas), custo_horas: num(r.custo_horas), horas_oferecidas: num(r.horas_oferecidas),
      despesas: num(r.despesas), faturado: num(r.faturado), recebido: num(r.recebido), em_especie: num(r.em_especie), primeira: (r.primeira as string) ?? null, ultima: (r.ultima as string) ?? null });
  }
  return out;
}

/** Resultado do projeto: o que entra (adjudicado ou, sem orçamento, o faturado, mais o recebido em espécie por permuta)
 *  menos despesas e custo das horas. */
export function resultado(o: Orcado | undefined, n: NumerosProjeto | undefined) {
  const receita = (o?.venda ?? n?.faturado ?? 0) + (n?.em_especie ?? 0);
  const custos = (n?.despesas ?? 0) + (n?.custo_horas ?? 0);
  return { receita, custos, resultado: receita - custos, margem: receita ? (receita - custos) / receita : null, porFaturar: Math.max((o?.venda ?? 0) - (n?.faturado ?? 0), 0) };
}

export const ESTADO_PROJ: Record<string, { nome: string; cls: string }> = {
  sem_orcamento: { nome: 'Sem orçamento', cls: '' }, em_orcamento: { nome: 'Em orçamento', cls: 'acc' }, adjudicado: { nome: 'Adjudicado', cls: 'good' },
  em_producao: { nome: 'Em produção', cls: 'good' }, concluido: { nome: 'Concluído', cls: '' }, cancelado: { nome: 'Cancelado', cls: 'warn' },
};
