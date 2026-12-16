// Monta a proposta ao cliente a partir de uma versão do orçamento (regras puras, testadas).
export interface LinhaProposta { servico: string; fase: string; tipo: string; equipa: number; quantidade: number; preco: number; incluir: boolean; meses: number | null }

export const duracao = (meses: number | null) =>
  !meses ? 'sem prazo' : meses % 12 === 0 ? (meses === 12 ? '1 ano' : `${meses / 12} anos`) : meses === 1 ? '1 mês' : `${meses} meses`;
const semPrefixo = (s: string) => s.replace(/^direitos\s+(de\s+)?/i, '');
const DIREITOS = 'Direitos / licenciamento';

export function montarProposta(linhas: LinhaProposta[], vendaSemIva: number, textoDireitos?: string | null) {
  const dir = linhas.filter((l) => l.fase === DIREITOS);
  const incluidos = dir.filter((l) => l.incluir);
  const opcionais = dir.filter((l) => !l.incluir);

  // direitos incluídos no preço: uma linha final com o total (como na proposta «com direitos … por 1 ano»)
  let linhaDireitos: { texto: string; valor: number } | null = null;
  if (incluidos.length) {
    const meios = [...new Set(incluidos.map((l) => semPrefixo(l.servico)))];
    const prazos = [...new Set(incluidos.map((l) => l.meses))];
    const auto = `Com direitos de imagem para ${meios.join(' + ')}${prazos.length === 1 ? ` por ${duracao(prazos[0])}` : ''}`;
    linhaDireitos = { texto: textoDireitos?.trim() || auto, valor: vendaSemIva };
  }

  // direitos opcionais (fora do total): grelha meio × duração com o preço de cada licença (Casota + titulares somados)
  let grelha: { duracoes: (number | null)[]; meios: { nome: string; valores: (number | null)[] }[] } | null = null;
  if (opcionais.length) {
    const duracoes = [...new Set(opcionais.map((l) => l.meses))].sort((a, b) => (a ?? 0) - (b ?? 0));
    const nomes = [...new Set(opcionais.map((l) => l.servico))];
    grelha = {
      duracoes,
      meios: nomes.map((nome) => ({
        nome,
        valores: duracoes.map((d) => {
          const ls = opcionais.filter((l) => l.servico === nome && l.meses === d);
          return ls.length ? Math.round(ls.reduce((a, l) => a + l.equipa * l.quantidade * l.preco, 0) * 100) / 100 : null;
        }),
      })),
    };
  }
  return { valorServicos: incluidos.length ? null : vendaSemIva, linhaDireitos, grelha };
}

export const CONDICOES = (validade: number) => [
  `Este orçamento tem a validade de ${validade} dias.`,
  'O pagamento deverá ser efectuado em duas fases: 50% do valor total no momento da adjudicação e os restantes 50% na entrega final dos materiais/serviços contratados.',
  'A obtenção de autorizações de imagem, licenças de espaços ou direitos de utilização de conteúdos é da responsabilidade do cliente, salvo indicação em contrário.',
  'A Casota Collective responsabiliza-se, durante um período de 6 meses, pelo armazenamento dos ficheiros brutos captados. Após esse período, caso o cliente pretenda continuar a armazenar os ficheiros, deverá providenciar um meio próprio de armazenamento.',
  'A Casota Collective reserva-se o direito de utilizar excertos do trabalho realizado para efeitos de portfólio e divulgação, salvo indicação contrária do cliente.',
];
export const EMPRESA = ['CASOTA COLLECTIVE, LDA', 'Estrada Nacional 356 - 2, Nº 250', 'Associação Casa das Artes da Reixida', '2410-855 Leiria, Portugal', 'NIF: 518470890'];
