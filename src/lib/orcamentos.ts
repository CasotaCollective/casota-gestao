import { calcVersao, type LinhaOrcamento, type ModeloFinanceiro } from '@/domain/orcamento';
import { num } from './formato';

export const ESTADOS: Record<string, { nome: string; cls: string }> = {
  rascunho: { nome: 'Rascunho', cls: '' }, finalizado: { nome: 'Finalizado', cls: 'acc' }, enviado: { nome: 'Enviado', cls: 'acc' },
  adjudicado: { nome: 'Adjudicado', cls: 'good' }, substituido: { nome: 'Substituído', cls: '' }, perdido: { nome: 'Perdido', cls: 'warn' },
  cancelado: { nome: 'Cancelado', cls: 'warn' }, adjudicacao_anulada: { nome: 'Adjudicação anulada', cls: 'warn' },
};
export const FASES_ORC = ['Pré-produção', 'Produção', 'Pós-produção', 'Direitos / licenciamento'] as const;
export const TIPOS_EXT = ['Custo direto', 'Subcontratação', 'Direitos terceiros'];

export interface LinhaDb {
  id?: number; ordem: number; servico_id: number | null; servico: string; papel: string | null; categoria: string | null; fase: string; tipo: string;
  unidade: string | null; equipa: number | string; quantidade: number | string; preco_tabela: number | string | null; preco_aplicado: number | string;
  custo_ext_unit: number | string | null; horas_pessoa: number | string; incluir: boolean;
  direitos_titular?: string | null; direitos_meses?: number | null; direitos_territorio?: string | null;
}
export interface VersaoDb {
  id: string; opcao: string; nome_opcao: string | null; versao: number; estado: string; modelo: ModeloFinanceiro; taxa_iva: number | string;
  imprevistos_pct: number | string; desconto_pct: number | string; custo_hora: number | string; orcamento_linha?: LinhaDb[];
}

export const paraDominio = (l: LinhaDb): LinhaOrcamento => ({
  servico: l.servico, fase: l.fase, tipo: l.tipo, equipa: num(l.equipa), quantidade: num(l.quantidade), precoAplicado: num(l.preco_aplicado),
  custoExtUnit: l.custo_ext_unit === null || l.custo_ext_unit === '' ? null : num(l.custo_ext_unit), horasPessoa: num(l.horas_pessoa), incluir: l.incluir,
});
export const totaisVersao = (v: VersaoDb) => calcVersao((v.orcamento_linha ?? []).map(paraDominio), {
  modelo: v.modelo, imprevistosPct: num(v.imprevistos_pct), descontoPct: num(v.desconto_pct), taxaIva: num(v.taxa_iva), custoHora: num(v.custo_hora),
});

export const NOME_TIPO: Record<string, string> = {
  'Trabalho interno': 'Interno (horas da equipa)', 'Custo direto': 'Custo externo (compra, aluguer…)', 'Subcontratação': 'Subcontratação',
  'Direitos terceiros': 'Direitos de terceiros · custo', 'Direitos Casota': 'Direitos Casota · receita',
};
