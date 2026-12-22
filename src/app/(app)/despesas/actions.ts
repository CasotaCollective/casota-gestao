'use server';
import { revalidatePath } from 'next/cache';
import { sessao, eSocio } from '@/lib/sessao';
import { valida, hojeLisboa } from '@/lib/datas';
import { custoLiquido, ibanValido, REGIMES_IVA, REGIME_MANUAL, type RegimeIva } from '@/domain/despesas';

export type TipoPag = 'pago_pela_casota' | 'por_pagar' | 'adiantamento' | 'suportado_por_socio';
export interface NovaDespesa {
  data: string; descricao: string; fornecedor: string; total: number; regime: string; custoManual?: number | null;
  categoria: string; categoriaNova?: boolean; tipo: TipoPag; projetoId: string | null; investimento: boolean; anos?: number | null;
  pagoPorPessoa?: string | null; externoId?: string | null; externoNome?: string; externoIban?: string; scan: boolean; possivelInvestimento?: boolean;
  confirmarRepetida?: boolean;
}

const erroBonito = (m: string) => /row-level security/.test(m) ? 'Não tens permissão para lançar esta despesa.' : /iban/i.test(m) ? 'IBAN inválido.' : m;

type Sessao = Awaited<ReturnType<typeof sessao>>;
type Linha = Record<string, unknown>;

/** Valida o formulário e devolve a linha a gravar (cria a categoria ou a pessoa externa se forem novas). */
async function prepararDespesa({ sb, pessoa }: Sessao, d: NovaDespesa): Promise<{ linha?: Linha; erro?: string }> {
  if (!pessoa) return { erro: 'Conta sem pessoa associada.' };
  const socio = eSocio(pessoa);
  if (!valida(d.data)) return { erro: 'Data inválida.' };
  if (!d.descricao.trim()) return { erro: 'Escreve uma descrição.' };
  const total = Math.round(Number(d.total) * 100) / 100;
  if (!(total >= 0)) return { erro: 'Total inválido.' };
  let categoria = d.categoria.trim().replace(/\s+/g, ' ');
  if (!categoria) return { erro: 'Escolhe a categoria.' };
  if (d.categoriaNova) {
    categoria = categoria.charAt(0).toUpperCase() + categoria.slice(1);
    const { data: igual } = await sb.from('categoria_despesa').select('nome').ilike('nome', categoria).maybeSingle();
    if (igual) categoria = igual.nome;
    else {
      const { error } = await sb.from('categoria_despesa').insert({ nome: categoria });
      if (error) return { erro: /nome_norm/.test(error.message) ? 'Já existe uma categoria com esse nome. Escolhe-a na lista.' : erroBonito(error.message) };
    }
  } else {
    const { data: existe } = await sb.from('categoria_despesa').select('nome').eq('nome', categoria).maybeSingle();
    if (!existe) return { erro: 'Escolhe a categoria da lista.' };
  }
  let liquido: number;
  if (d.regime === REGIME_MANUAL) {
    liquido = Math.round(Number(d.custoManual) * 100) / 100;
    if (!(liquido >= 0) || liquido > total) return { erro: 'No regime misto, escreve o custo líquido (entre 0 e o total).' };
  } else if (d.regime in REGIMES_IVA) liquido = custoLiquido(total, d.regime as RegimeIva);
  else return { erro: 'Escolhe o regime de IVA.' };
  if (!socio && d.investimento) return { erro: 'Só os sócios lançam investimentos. Marca «Pode ser um investimento» e um sócio decide.' };
  if (!socio && d.tipo === 'suportado_por_socio' && pessoa.perfil !== 'colaboradora') return { erro: 'Só os sócios e a Adriana lançam pagamentos de sócios.' };
  if (d.investimento && !(Number(d.anos) >= 1 && Number(d.anos) <= 20)) return { erro: 'Indica em quantos anos o investimento é amortizado.' };
  if (d.tipo === 'suportado_por_socio') {
    if (!d.pagoPorPessoa) return { erro: 'Indica que sócio pagou.' };
    const { data: quem } = await sb.from('pessoa').select('perfil').eq('id', d.pagoPorPessoa).maybeSingle();
    if (quem?.perfil !== 'socio') return { erro: 'Num pagamento de sócio, escolhe o sócio que pagou.' };
  }

  let pagoPorPessoa: string | null = null, pagoPorExterno: string | null = null;
  if (d.tipo === 'suportado_por_socio') pagoPorPessoa = d.pagoPorPessoa!;
  if (d.tipo === 'adiantamento') {
    if (d.pagoPorPessoa) pagoPorPessoa = d.pagoPorPessoa;
    else if (d.externoId) pagoPorExterno = d.externoId;
    else {
      const nome = (d.externoNome ?? '').trim(); const iban = (d.externoIban ?? '').replace(/\s+/g, '').toUpperCase();
      if (!nome) return { erro: 'Indica quem adiantou o dinheiro.' };
      if (!ibanValido(iban)) return { erro: 'O IBAN não parece válido (ex.: PT50 0000 0000 0000 0000 0000 0).' };
      const { data: ext, error } = await sb.from('pessoa_externa').insert({ nome, iban }).select('id').single();
      if (error) return { erro: erroBonito(error.message) };
      pagoPorExterno = ext.id;
    }
  }
  return { linha: {
    data: d.data, descricao: d.descricao.trim(), fornecedor_texto: d.fornecedor.trim() || null, total, regime_iva: d.regime,
    custo_liquido: liquido, categoria, tratamento: d.investimento ? 'investimento' : 'corrente',
    anos_amortizacao: d.investimento ? Number(d.anos) : null, tipo: d.tipo,
    projeto_id: d.tipo === 'suportado_por_socio' ? null : d.projetoId, pago_por_pessoa: pagoPorPessoa, pago_por_externo: pagoPorExterno,
    // PAÇO lançado pela equipa fica «por classificar» até um sócio decidir se é investimento
    scan_bizdocs: d.scan, possivel_investimento: !socio && (!!d.possivelInvestimento || d.tipo === 'suportado_por_socio'),
  } };
}

/** Outra despesa com o mesmo dia e o mesmo total? Devolve a pergunta a fazer antes de gravar. */
async function perguntaRepetida({ sb }: Sessao, d: NovaDespesa, exceto?: string): Promise<string | null> {
  const total = Math.round(Number(d.total) * 100) / 100;
  if (d.confirmarRepetida || !(total > 0) || !valida(d.data)) return null;
  let q = sb.from('despesa').select('id, descricao, fornecedor_texto').eq('data', d.data).eq('total', total).limit(3);
  if (exceto) q = q.neq('id', exceto);
  const { data: iguais } = await q;
  if (!iguais?.length) return null;
  const lista = iguais.map((x) => `• ${x.id}: ${x.descricao}${x.fornecedor_texto ? ` (${x.fornecedor_texto})` : ''}`).join('\n');
  return `Já existe uma despesa de ${total.toFixed(2).replace('.', ',')} € no mesmo dia:\n${lista}\n\nÉ outra despesa diferente? Carrega OK para gravar na mesma, ou Cancelar se já estava lançada.`;
}

export async function novaDespesa(d: NovaDespesa): Promise<{ id?: string; erro?: string; repetida?: string }> {
  try { return await novaDespesaSemRede(d); }
  catch (e) { console.error('novaDespesa', e); return { erro: `Erro ao gravar: ${e instanceof Error ? e.message : String(e)}` }; }
}

async function novaDespesaSemRede(d: NovaDespesa): Promise<{ id?: string; erro?: string; repetida?: string }> {
  const s = await sessao();
  const repetida = await perguntaRepetida(s, d);
  if (repetida) return { repetida };
  const { linha, erro } = await prepararDespesa(s, d);
  if (erro || !linha) return { erro };
  const { data: nova, error } = await s.sb.from('despesa').insert(linha).select('id').single();
  if (error) return { erro: erroBonito(error.message) };
  revalidatePath('/despesas', 'layout');
  return { id: nova.id };
}

export async function editarDespesa(id: string, d: NovaDespesa): Promise<{ id?: string; erro?: string; repetida?: string }> {
  try { return await editarDespesaSemRede(id, d); }
  catch (e) { console.error('editarDespesa', e); return { erro: `Erro ao gravar: ${e instanceof Error ? e.message : String(e)}` }; }
}

async function editarDespesaSemRede(id: string, d: NovaDespesa): Promise<{ id?: string; erro?: string; repetida?: string }> {
  const s = await sessao();
  const { sb, pessoa } = s;
  if (!pessoa) return { erro: 'Conta sem pessoa associada.' };
  const { data: antes } = await sb.from('despesa').select('id, categoria, tratamento, tipo, possivel_investimento').eq('id', id).maybeSingle();
  if (!antes) return { erro: 'Despesa não encontrada.' };
  const repetida = await perguntaRepetida(s, d, id);
  if (repetida) return { repetida };
  if (antes.tratamento === 'investimento' && !d.investimento) {
    const { data: at } = await sb.from('ativo').select('id').eq('despesa_id', id).maybeSingle();
    if (at) return { erro: `Esta despesa tem a ficha de ativo ${at.id}. Para deixar de ser investimento, desliga ou apaga primeiro o ativo em Exercício › Ativos e contabilidade.` };
  }
  const { linha, erro } = await prepararDespesa(s, d);
  if (erro || !linha) return { erro };
  if (linha.categoria !== antes.categoria) linha.subcategoria = null;
  if (eSocio(pessoa)) delete linha.possivel_investimento;      // só a equipa marca «pode ser investimento»; o sócio decide noutro sítio
  else if (antes.tipo === 'suportado_por_socio' && d.tipo === 'suportado_por_socio')
    linha.possivel_investimento = antes.possivel_investimento || !!d.possivelInvestimento;   // se o sócio já decidiu, não volta a pedir
  const { error, count } = await sb.from('despesa').update(linha, { count: 'exact' }).eq('id', id);
  if (error) return { erro: erroBonito(error.message) };
  if (!count) return { erro: 'Não tens permissão para alterar esta despesa.' };
  revalidatePath('/despesas', 'layout');
  return { id };
}

export async function apagarDespesa(id: string): Promise<{ erro?: string }> {
  const { sb, pessoa } = await sessao();
  if (!pessoa || !(eSocio(pessoa) || pessoa.perfil === 'colaboradora')) return { erro: 'Só os sócios e a Adriana apagam despesas.' };
  const { data: at } = await sb.from('ativo').select('id').eq('despesa_id', id).maybeSingle();
  if (at) return { erro: `Esta despesa tem a ficha de ativo ${at.id}. Apaga ou desliga primeiro o ativo em Exercício › Ativos e contabilidade.` };
  const { error, count } = await sb.from('despesa').delete({ count: 'exact' }).eq('id', id);
  if (error) return { erro: erroBonito(error.message) };
  if (!count) return { erro: 'Não foi possível apagar (sem permissão ou já apagada).' };
  revalidatePath('/despesas', 'layout');
  return {};
}

export async function marcarScan(id: string, valor: boolean): Promise<{ erro?: string }> {
  const { sb } = await sessao();
  const { error, count } = await sb.from('despesa').update({ scan_bizdocs: valor }, { count: 'exact' }).eq('id', id);
  if (error || !count) return { erro: 'Não foi possível alterar.' };
  revalidatePath('/', 'layout');
  return {};
}

export async function marcarPago(id: string, campo: 'reembolsado_em' | 'pago_em'): Promise<{ erro?: string }> {
  const { sb, pessoa } = await sessao();
  if (!eSocio(pessoa)) return { erro: 'Só os sócios marcam pagamentos.' };
  const { error } = await sb.from('despesa').update({ [campo]: hojeLisboa() }).eq('id', id);
  if (error) return { erro: error.message };
  revalidatePath('/despesas');
  return {};
}

/** Sócio decide sobre uma despesa assinalada como possível investimento: anos = passa a investimento; null = fica despesa corrente. */
export async function decidirInvestimento(id: string, anos: number | null): Promise<{ erro?: string }> {
  const { sb, pessoa } = await sessao();
  if (!eSocio(pessoa)) return { erro: 'Só os sócios decidem investimentos.' };
  if (anos !== null && !(anos >= 1 && anos <= 20)) return { erro: 'Indica entre 1 e 20 anos.' };
  const { error } = await sb.from('despesa').update(anos === null ? { possivel_investimento: false }
    : { possivel_investimento: false, tratamento: 'investimento', anos_amortizacao: anos }).eq('id', id);
  if (error) return { erro: error.message };
  revalidatePath('/despesas');
  return {};
}

/** O sócio confirma de uma vez que nenhuma das despesas por classificar é investimento. */
export async function nenhumaInvestimento(ids: string[]): Promise<{ erro?: string }> {
  const { sb, pessoa } = await sessao();
  if (!pessoa || !eSocio(pessoa)) return { erro: 'Só os sócios decidem investimentos.' };
  if (!ids.length) return {};
  const { error } = await sb.from('despesa').update({ possivel_investimento: false }).in('id', ids).eq('possivel_investimento', true);
  if (error) return { erro: erroBonito(error.message) };
  revalidatePath('/despesas', 'layout'); revalidatePath('/');
  return {};
}
