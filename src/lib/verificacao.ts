import type { SupabaseClient } from '@supabase/supabase-js';

/** Migrações (ficheiros SQL entregues para correr no SQL Editor) e uma coluna que cada uma cria.
 *  Se a coluna não existir, a migração não foi corrida e há contas que saem erradas. */
const MARCAS: { m: string; ficheiro: string; tabela: string; coluna: string; o_que: string }[] = [
  { m: '0017', ficheiro: 'casota_fixas_pesquisa_completo.sql', tabela: 'despesa', coluna: 'pesquisa', o_que: 'pesquisa sem acentos' },
  { m: '0018', ficheiro: 'casota_projetos_exercicio.sql', tabela: 'outro_proveito', coluna: 'id', o_que: 'projetos e exercício' },
  { m: '0019', ficheiro: 'casota_categorias_permutas.sql', tabela: 'despesa', coluna: 'compensa_projeto_id', o_que: 'categorias e permutas' },
  { m: '0020', ficheiro: 'casota_ativos_contabilidade.sql', tabela: 'ativo', coluna: 'abate_data', o_que: 'ativos e contabilidade (sem ela as amortizações e o investimento saem errados)' },
  { m: '0021', ficheiro: 'casota_producao.sql', tabela: 'callsheet', coluna: 'id', o_que: 'produção' },
  { m: '0022', ficheiro: 'casota_calendario_casting.sql', tabela: 'marco', coluna: 'hora_inicio', o_que: 'calendário e casting' },
  { m: '0023', ficheiro: 'casota_atualizacao_19dez.sql', tabela: 'projeto', coluna: 'cor', o_que: 'passagem para a app' },
  { m: '0024', ficheiro: 'casota_atualizacao_19dez.sql', tabela: 'pessoal_tarefa', coluna: 'id', o_que: 'o meu espaço, gestor e fecho de projeto' },
  { m: '0027', ficheiro: 'casota_previsao_estado.sql', tabela: 'projeto', coluna: 'previsao_ano', o_que: 'previsão por ano' },
];

export async function migracoesEmFalta(sb: SupabaseClient) {
  const r = await Promise.all(MARCAS.map(async (x) => { const { error } = await sb.from(x.tabela).select(x.coluna).limit(1); return { ...x, falta: !!error, erro: error?.message ?? '' }; }));
  const rpc = await sb.rpc('producao_resumo');
  const faltam = r.filter((x) => x.falta);
  if (rpc.error && /function|does not exist|Could not find/i.test(rpc.error.message)) faltam.push({ m: '0026', ficheiro: 'casota_projetos_equipa.sql', tabela: '', coluna: '', o_que: 'lista de projetos da equipa', falta: true, erro: rpc.error.message });
  return faltam.sort((a, b) => a.m.localeCompare(b.m));
}
