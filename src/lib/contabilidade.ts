// Documentos da contabilidade: que valores se copiam de cada um para comparar com a gestão.
export const CAMPOS_DOC: Record<string, { nome: string; campos: [string, string][] }> = {
  demonstracao_resultados: { nome: 'Demonstração de resultados', campos: [['vendas_servicos', 'Vendas e serviços prestados'], ['subsidios', 'Subsídios e outros rendimentos'], ['fse', 'Fornecimentos e serviços externos'], ['gastos_pessoal', 'Gastos com o pessoal'], ['amortizacoes', 'Amortizações'], ['resultado_antes_impostos', 'Resultado antes de impostos'], ['irc', 'Imposto sobre o rendimento'], ['resultado_liquido', 'Resultado líquido']] },
  mapa_amortizacoes: { nome: 'Mapa de amortizações', campos: [['amortizacoes', 'Total de amortizações do ano'], ['investimento', 'Aquisições do ano']] },
  balancete: { nome: 'Balancete', campos: [['vendas_servicos', 'Vendas e serviços prestados (72)'], ['fse', 'Fornecimentos e serviços externos (62)'], ['gastos_pessoal', 'Gastos com o pessoal (63)'], ['amortizacoes', 'Amortizações (64)'], ['resultado_antes_impostos', 'Resultado do período']] },
  outro: { nome: 'Outro documento', campos: [] },
};

/** Nome legível de cada valor (para a tabela de comparação). */
export const NOME_VALOR: Record<string, string> = Object.fromEntries(Object.values(CAMPOS_DOC).flatMap((d) => d.campos).reverse());   // a demonstração de resultados dá os nomes
