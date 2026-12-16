export const REGIMES_IVA = {
  'Sem IVA / Isento': [0, 0], '6% · deduz 100%': [0.06, 1], '13% · deduz 100%': [0.13, 1], '23% · deduz 100%': [0.23, 1],
  '6% · não deduz': [0.06, 0], '13% · não deduz': [0.13, 0], '23% · não deduz': [0.23, 0], '23% · deduz 50%': [0.23, 0.5],
} as const;
export type RegimeIva = keyof typeof REGIMES_IVA;
export type TipoPagamento = 'Pago pela Casota' | 'Por pagar' | 'Adiantamento' | 'Suportado por sócio';

export function custoLiquido(totalComIva: number, regime: RegimeIva): number {
  const [taxa, deducao] = REGIMES_IVA[regime];
  const iva = totalComIva - totalComIva / (1 + taxa);
  return Math.round((totalComIva - iva * deducao) * 100) / 100;
}

export interface Despesa { total: number; regime: RegimeIva; tipo: TipoPagamento; tratamento: 'Despesa corrente' | 'Investimento'; reembolsado?: boolean; }

/** Onde a despesa conta. Um adiantamento conta uma só vez (o reembolso é tesouraria);
 *  "Suportado por sócio" conta como custo da empresa mas não sai da conta; um investimento só conta pela amortização. */
export function efeitos(x: Despesa) {
  const liq = custoLiquido(x.total, x.regime);
  const inv = x.tratamento === 'Investimento';
  return {
    custoNoResultado: inv ? 0 : liq,
    vaiParaAtivos: inv,
    saiDaContaCasota: x.tipo === 'Pago pela Casota' || (x.tipo === 'Adiantamento' && !!x.reembolsado),
    porPagar: x.tipo === 'Por pagar',
    reembolsoPendente: x.tipo === 'Adiantamento' && !x.reembolsado,
    pagamentosDeSocios: x.tipo === 'Suportado por sócio',
  };
}

export const ibanValido = (iban: string) => /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban.replace(/\s+/g, '').toUpperCase());

/** Listas fixas (iguais às do ficheiro de despesas de 2026). «Misto / manual»: o custo líquido é escrito à mão. */
export const REGIME_MANUAL = 'Misto / manual';
export const CATEGORIAS = ['Alimentação', 'Supermercado', 'Gasolina', 'Gasóleo', 'Ferramentas / Outros', 'Portagens', 'Produção/Materiais',
  'Adereços', 'Alugueres', 'Subcontratações', 'Escritório', 'Administrativo', 'Equipamento', 'Outros'] as const;
