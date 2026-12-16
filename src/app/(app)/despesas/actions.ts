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
}

const erroBonito = (m: string) => /row-level security/.test(m) ? 'Não tens permissão para lançar esta despesa.' : /iban/i.test(m) ? 'IBAN inválido.' : m;

export async function novaDespesa(d: NovaDespesa): Promise<{ id?: string; erro?: string }> {
  const { sb, pessoa } = await sessao();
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
  if (!socio && (d.tipo === 'suportado_por_socio' || d.investimento)) return { erro: 'Só os sócios lançam investimentos e pagamentos de sócios.' };
  if (d.investimento && !(Number(d.anos) >= 1 && Number(d.anos) <= 20)) return { erro: 'Indica em quantos anos o investimento é amortizado.' };
  if (d.tipo === 'suportado_por_socio' && !d.pagoPorPessoa) return { erro: 'Indica que sócio pagou.' };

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

  const { data: nova, error } = await sb.from('despesa').insert({
    data: d.data, descricao: d.descricao.trim(), fornecedor_texto: d.fornecedor.trim() || null, total, regime_iva: d.regime,
    custo_liquido: liquido, categoria, tratamento: d.investimento ? 'investimento' : 'corrente',
    anos_amortizacao: d.investimento ? Number(d.anos) : null, tipo: d.tipo,
    projeto_id: d.tipo === 'suportado_por_socio' ? null : d.projetoId, pago_por_pessoa: pagoPorPessoa, pago_por_externo: pagoPorExterno,
    scan_bizdocs: d.scan, possivel_investimento: !socio && !!d.possivelInvestimento,
  }).select('id').single();
  if (error) return { erro: erroBonito(error.message) };
  revalidatePath('/despesas', 'layout');
  return { id: nova.id };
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
