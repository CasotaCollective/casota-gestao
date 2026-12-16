import { r2, soma } from './dinheiro';

export type Fase = 'Pré-produção' | 'Produção' | 'Pós-produção' | 'Direitos / licenciamento';
export type TipoLinha = 'Trabalho interno' | 'Custo direto' | 'Subcontratação' | 'Direitos terceiros' | string;
/** LEGADO: versões fechadas antes da v2.11.0 (imprevistos sobre os custos externos).
 *  V211: imprevistos sobre Serviços + Direitos, desconto sobre (Serviços + Direitos + Imprevistos). */
export type ModeloFinanceiro = 'LEGADO' | 'TOTAL_PROJETO_V211';

export interface LinhaOrcamento {
  servico: string;
  fase: Fase | string;
  tipo: TipoLinha;
  equipa: number;
  quantidade: number;
  precoAplicado: number;
  /** Custo externo unitário. Se vazio numa linha externa, herda o preço aplicado (valor direto, sem margem). */
  custoExtUnit?: number | null;
  /** Horas-pessoa da linha. Se vazio, equipa × quantidade quando o serviço conta horas. */
  horasPessoa?: number | null;
  contaHoras?: boolean;
  incluir?: boolean;
}

export interface ParametrosVersao {
  modelo: ModeloFinanceiro;
  imprevistosPct: number;
  descontoPct: number;
  taxaIva: number;
  custoHora: number;
}

const TIPOS_EXTERNOS = new Set(['Custo direto', 'Subcontratação', 'Direitos terceiros']);
export const FASES: Fase[] = ['Pré-produção', 'Produção', 'Pós-produção'];

export function calcLinha(l: LinhaOrcamento, custoHora: number) {
  const venda = r2(l.equipa * l.quantidade * l.precoAplicado);
  const externa = TIPOS_EXTERNOS.has(l.tipo);
  const extUnit = externa ? (l.custoExtUnit ?? l.precoAplicado) : 0;
  const custoExt = r2(l.equipa * l.quantidade * extUnit);
  const horas = l.horasPessoa ?? (l.contaHoras ? l.equipa * l.quantidade : 0);
  const custoInterno = r2(horas * custoHora);
  return { venda, custoExt, horas, custoInterno, custoPrevisto: r2(custoExt + custoInterno), margem: r2(venda - custoExt - custoInterno) };
}

export function calcVersao(linhas: LinhaOrcamento[], p: ParametrosVersao) {
  const ls = linhas.filter(l => l.incluir !== false).map(l => ({ l, c: calcLinha(l, p.custoHora) }));
  const servicos = r2(soma(ls.filter(x => x.l.fase !== 'Direitos / licenciamento').map(x => x.c.venda)));
  const direitos = r2(soma(ls.filter(x => x.l.fase === 'Direitos / licenciamento').map(x => x.c.venda)));
  const custosExternos = r2(soma(ls.map(x => x.c.custoExt)));
  const subcontratacoes = r2(soma(ls.filter(x => x.l.tipo === 'Subcontratação').map(x => x.c.custoExt)));
  const custoInterno = r2(soma(ls.map(x => x.c.custoInterno)));
  const horasPorFase = FASES.map(f => soma(ls.filter(x => x.l.fase === f).map(x => x.c.horas)));
  const imprevistos = p.modelo === 'LEGADO' ? r2(custosExternos * p.imprevistosPct) : r2((servicos + direitos) * p.imprevistosPct);
  const desconto = p.modelo === 'LEGADO' ? 0 : r2((servicos + direitos + imprevistos) * p.descontoPct);
  const vendaSemIva = r2(servicos + direitos + imprevistos - desconto);
  const iva = r2(vendaSemIva * p.taxaIva);
  const custoPrevisto = r2(custoInterno + custosExternos + imprevistos);
  const margem = r2(vendaSemIva - custoPrevisto);
  return {
    servicos, direitos, imprevistos, desconto, vendaSemIva, iva, totalComIva: r2(vendaSemIva + iva),
    custoInterno, custosExternos, subcontratacoes, custoPrevisto, margem,
    margemPct: vendaSemIva ? margem / vendaSemIva : 0, horasPorFase, horasTotal: soma(horasPorFase),
    linhas: ls.map(x => x.c),
  };
}

/** Estados de uma versão e transições permitidas (regras do script v2.12). */
export type EstadoVersao = 'Rascunho' | 'Finalizado' | 'Enviado' | 'Adjudicado' | 'Substituído' | 'Perdido' | 'Cancelado' | 'Adjudicação anulada';
const TRANSICOES: Record<EstadoVersao, EstadoVersao[]> = {
  'Rascunho': ['Finalizado', 'Cancelado'],
  'Finalizado': ['Enviado', 'Adjudicado', 'Substituído', 'Cancelado'],
  'Enviado': ['Adjudicado', 'Perdido', 'Substituído', 'Cancelado'],
  'Adjudicado': ['Adjudicação anulada', 'Substituído'],
  'Substituído': [], 'Perdido': [], 'Cancelado': [], 'Adjudicação anulada': [],
};
export const podeMudarEstado = (de: EstadoVersao, para: EstadoVersao) => TRANSICOES[de].includes(para);

/** Num grupo de opções (A–D) só uma pode estar adjudicada. */
export function validarAdjudicacao(estadosDasOpcoes: Record<string, EstadoVersao>, opcao: string): string | null {
  const outra = Object.entries(estadosDasOpcoes).find(([k, e]) => k !== opcao && e === 'Adjudicado');
  if (outra) return `A opção ${outra[0]} já está adjudicada. Só uma opção pode ser adjudicada.`;
  if (Object.keys(estadosDasOpcoes).length > 4) return 'No máximo 4 opções (A–D).';
  return null;
}
