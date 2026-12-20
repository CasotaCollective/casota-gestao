import { sessao, eSocio } from '@/lib/sessao';

// Guia da app para a equipa (mesmo conteúdo do guia partilhado). Ao mudar a app, atualizar aqui.
const S = ({ id, t, children }: { id: string; t: string; children: React.ReactNode }) => <section id={id} className="card guia" style={{ marginBottom: 16 }}><h2>{t}</h2>{children}</section>;

export default async function Guia() {
  const { pessoa } = await sessao();
  const socio = eSocio(pessoa);
  const indice: [string, string, boolean][] = [['entrar', 'Entrar', true], ['espaco', 'O meu espaço', true], ['horas', 'Horas', true], ['despesas', 'Despesas', true], ['producao', 'Produção', true], ['fecho', 'Fecho do mês', socio], ['orcamentos', 'Orçamentos', socio], ['paginas', 'Restantes páginas', socio], ['rotina', 'Rotina', true]];
  return (
    <>
      <div className="cab"><div><h1>Guia da app</h1><div className="muted">A partir de 21 de dezembro de 2026, horas, despesas, orçamentos e produção registam-se só aqui. Os Excel ficam só para consulta.</div></div></div>
      <div className="chips" style={{ marginBottom: 16 }}>{indice.filter((x) => x[2]).map(([id, t]) => <a key={id} className="chip" href={`#${id}`}>{t}</a>)}</div>

      <S id="entrar" t="Entrar">
        <ol><li>Abrir a app no computador ou no telemóvel.</li><li>Escrever o email @casota.pt e carregar em entrar.</li><li>Abrir o email que chega de info@casota.pt e carregar no link. Não há palavra-passe.</li></ol>
        <p>No telemóvel, guardar a página no ecrã principal (Partilhar → Adicionar ao ecrã principal) para abrir como uma app. O menu do topo tem dois grupos: o dia a dia (Horas, Despesas, Projetos, Produção, Orçamentos) e as <b>Finanças</b> (Faturação, Fixas, Exercício); a Configuração está ao lado do Guia. Muda conforme quem entra e, no telemóvel, desliza para o lado.</p>
        <table className="small"><tbody>
          <tr><td><b>Sócios</b></td><td>Tudo: horas de todos, projetos, produção, orçamentos, faturação, despesas, fixas, exercício, ativos e configuração.</td></tr>
          <tr><td><b>Colaboradora</b></td><td>As suas horas e o saldo do banco, lançar despesas, ver as despesas dos projetos, a lista de <b>Projetos</b> (horas gastas e previstas, gastos de produção, próxima data) e toda a produção, incluindo as horas por fase e o dinheiro previsto para os gastos de produção. Não vê valores de venda, faturação, resultados nem IRC.</td></tr>
        </tbody></table>
      </S>

      <S id="espaco" t="O meu espaço">
        <p>Carregar no próprio nome, no topo. É a página de cada pessoa e só ela a vê (nem os sócios veem a dos outros): <b>tarefas</b> com ou sem prazo, <b>notas</b> que se guardam sozinhas e <b>links</b> que se usam sempre. Mostra também as tarefas da produção atribuídas, as próximas datas em que se está e os projetos que se gere. Para quem não é sócio, é a página de entrada.</p>
      </S>

      <S id="horas" t="Horas">
        <p>Registar as horas todos os dias ou, no máximo, até ao fim da semana. A semana vai de segunda a domingo e conta 35 h.</p>
        <ol><li>Abrir <b>Horas</b>: aparece a semana atual.</li><li>Escolher o dia, o projeto (ou uma categoria interna, como Comercial ou Férias), a fase e as horas (há atalhos de 0,25 h a 7 h).</li>
          <li>Escrever em poucas palavras o que se fez: ajuda a pesquisar mais tarde.</li><li>Carregar em <b>Guardar</b>. Um registo igual no mesmo dia (mesmo projeto e fase) soma-se ao mesmo bloco.</li></ol>
        <p>Se o projeto não existe, <b>Novo projeto</b> dentro da lista; a app avisa se já houver um parecido. Para corrigir, carregar no bloco. Os projetos concluídos não aparecem na lista, mas encontram-se ao escrever o nome (para uma edição final, por exemplo). Cada projeto tem uma cor, para se ver de relance o dia; os sócios mudam-na na ficha do projeto ou na Configuração.</p>
        <p><b>Banco de horas:</b> só conta semanas terminadas; acima das 35 h junta, abaixo desconta, e volta a zero a 1 de janeiro. Cada semana pertence ao ano e ao mês da sua segunda-feira (a semana de 28/12/2026 a 3/1/2027 é de dezembro de 2026, com o feriado de 1 de janeiro). Semanas com horário reduzido para todos, como as de 2 e 9 de fevereiro de 2026 (20 h), estão na Configuração. Acima de 21 h recebe-se 5 €/h ou gozam-se as horas; ao fim de semana há um suplemento de 10 €/h.</p>
      </S>

      <S id="despesas" t="Despesas">
        <ol><li><b>Despesas → + Lançar despesa</b>, no próprio dia: data, fornecedor, descrição, valor com IVA e regime de IVA.</li><li>Categoria (há <b>+ Nova categoria…</b>) e projeto, ou despesas gerais.</li>
          <li><b>Como foi pago:</b> pela Casota, por pagar, adiantamento (com o IBAN se for alguém de fora) ou pago por um sócio.</li><li>Carregar em <b>Lançar despesa</b>.</li></ol>
        <p>Os adiantamentos por reembolsar e as despesas por pagar aparecem num aviso no topo das Despesas, com <b>Ver quais</b>; depois de pagar, <b>Marcar reembolsado</b> ou <b>Marcar pago</b> na linha. Depois, enviar o documento para o <b>BizDocs</b> e marcar o scan. O número ao lado de Despesas no menu é quantos faltam. Equipamento que dura vários anos: assinalar <b>pode ser investimento</b>.</p>
        <p>Horas: escreve à vontade (1,75 · 1:45 · 1h45 · 90m) ou usa os botões +¼, +½, +1… que vão somando. Por baixo aparece o que vai ficar gravado.</p>
        <p>Enganos: <b>Alterar</b> por baixo do número da despesa (sócios e Adriana; nos investimentos, só os sócios). Os sócios e a Adriana podem <b>apagar</b> (investimentos, só os sócios). Uma despesa PAÇO lançada pela Adriana fica «por classificar» até um sócio decidir se é investimento. Se lançares uma despesa com o mesmo dia e o mesmo valor de outra, a app pergunta se é repetida antes de gravar. As que parecem lançadas duas vezes aparecem num aviso no topo das Despesas.</p>
        <p><b>Procurar</b> encontra pelo fornecedor, descrição, categoria ou número, sem ligar a acentos. <b>Exportar Excel</b> descarrega a lista com os filtros escolhidos.</p>
      </S>

      <S id="producao" t="Produção">
        <p>Depois de um projeto ser adjudicado, tudo o que é preciso para o fazer fica na <b>ficha do projeto</b> (Projetos → projeto), nos separadores a seguir a <b>Números</b>; quem não é sócio chega lá por <b>Produção</b>. A página Produção mostra o cronograma dos próximos meses de todos os projetos e as tarefas de cada pessoa.</p>
        <table className="small"><tbody>
          <tr><td><b>Calendário e tarefas</b></td><td>Cronograma visual, datas com horas, cor, equipa, convidados e links, e tarefas por fase com responsável e prazo. Cada data tem <b>Adicionar ao Google Calendar</b>: abre o evento preenchido com a equipa como convidada.</td></tr>
          <tr><td><b>Equipa e locais</b></td><td>Equipa com função e contacto; locais com morada e fotos. Com a morada, a app faz os links do mapa, da farmácia e do hospital mais próximos; para um sítio exato, colar o link do Google Maps (Partilhar → Copiar link) em Editar.</td></tr>
          <tr><td><b>Call sheets</b></td><td>Uma por dia: objetivo, cenas, locais, horário de rodagem, wrap, scripts e todos os horários do dia (crew call, viagem, montagens, almoço, rodagem, wrap…), com botões rápidos. Pode copiar-se um dia para outro.</td></tr>
          <tr><td><b>Shotlist</b></td><td>Planos por cena com tipo de plano, ângulo, movimento, áudio, descrição e imagem de referência; visto quando filmado.</td></tr>
          <tr><td><b>Casting</b></td><td>Um papel por personagem, com perfil, fotos e vídeo de referência; em cada papel, as pessoas propostas com fotos, self-tape, disponibilidade, cachet e estado.</td></tr>
          <tr><td><b>Documentos</b></td><td>Pasta do Drive, notas de produção e links para guiões, contratos e autorizações.</td></tr>
          <tr><td><b>Horas e orçamento</b></td><td>Horas previstas e gastas por fase e por pessoa; gastos de produção previstos no orçamento (compras, alugueres, subcontratações, direitos de terceiros) comparados com as despesas lançadas e quanto ainda há disponível. Sem o valor do projeto.</td></tr>
        </tbody></table>
        <p><b>Gestor de projeto:</b> cada projeto tem um gestor, escolhido pelos sócios no topo da ficha. Quando todas as despesas estiverem lançadas e todas as horas registadas, o gestor (ou um sócio) carrega em <b>Fechar projeto</b>: fica com o carimbo «✓ Fechado», sai da lista das horas e dos projetos em curso e não passa para o ano seguinte. Continua tudo visível e pode reabrir-se.</p>
        <p>Cada secção tem <b>Ver e descarregar PDF</b> no formato da Casota.</p>
      </S>

      {socio && <>
        <S id="fecho" t="Fecho do mês (sócios)">
          <ol><li>Quando a última semana do mês acabar, <b>Horas → Fecho do mês</b>. O primeiro na app é o de dezembro de 2026 (a partir de 4 de janeiro, quando acaba a semana de 28/12 a 3/1); até novembro fechou-se no Excel.</li><li>Para cada pessoa: horas acima das 35 h nas semanas do mês (as que começam nesse mês), fim de semana e banco no fim do mês.</li>
            <li>Indicar quantas horas se pagam (5 €/h) ou se a pessoa as goza, e <b>Fechar</b> (há <b>Reabrir</b>).</li><li>No fim, <b>Resumo para pagamento</b> → <b>Copiar resumo</b>.</li></ol>
        </S>
        <S id="orcamentos" t="Orçamentos e propostas (sócios)">
          <ol><li><b>Orçamentos → + Novo orçamento</b>; pode copiar-se um anterior.</li><li>No <b>Editor</b>, linhas por fase do catálogo ou livres: equipa interna, custo externo ou direitos (da Casota = receita; de atores e terceiros = custo).</li>
            <li>Totais e margem atualizam-se ao escrever; <b>Resumo</b> mostra o orçamento em poucas linhas.</li><li><b>Texto da proposta</b> e dados do cliente → <b>Descarregar PDF</b>.</li><li>Cliente aceitou: estado <b>adjudicado</b>. Para mexer depois de enviado, nova versão.</li></ol>
        </S>
        <S id="paginas" t="Restantes páginas (sócios)">
          <table className="small"><tbody>
            <tr><td><b>Início</b></td><td>Resultado, faturado, por receber, banco de horas da equipa e «Para tratar».</td></tr>
            <tr><td><b>Projetos</b></td><td>A ficha de cada projeto: <b>Números</b> (adjudicado comparado com horas, despesas, faturado e recebido) e a produção (calendário, equipa e locais, call sheets, shotlist, casting, documentos).</td></tr>
            <tr><td><b>Faturação</b></td><td>Importar o SAF-T do TOConline todas as semanas e atribuir as faturas novas a projetos.</td></tr>
            <tr><td><b>Fixas</b></td><td>Despesas fixas e pessoal mês a mês: mudar valores a partir de uma data, valores reais.</td></tr>
            <tr><td><b>Exercício</b></td><td>Resultado, IRC, derrama, previsão do fim do ano (o que já está lançado + o que falta faturar nos projetos adjudicados − os gastos de produção ainda previstos), o que passa para o ano seguinte, despesas por categoria, outros proveitos; <b>Ativos e contabilidade</b>. Os ajustamentos fiscais e as tributações autónomas que a contabilidade indicar entram na Configuração e somam-se ao IRC.</td></tr>
            <tr><td><b>Configuração</b></td><td>Horas por semana e semanas reduzidas, banco, valores por hora, custo/hora, IVA, IRC, categorias, projetos (nome, estado, cor) e pessoas (com o último acesso de cada uma) e <b>Ver a app como</b> uma pessoa que não é sócia (só ver).</td></tr>
          </tbody></table>
          <p className="small muted">Os números da app servem para gerir: não têm de bater ao euro com a contabilidade.</p>
        </S>
      </>}

      <S id="rotina" t="Rotina">
        <table className="small"><tbody>
          <tr><td><b>Todos os dias</b></td><td>Registar as horas e lançar as despesas do dia; enviar os documentos para o BizDocs.</td></tr>
          <tr><td><b>Segunda-feira</b></td><td>Quem supervisiona as horas vê na página inicial quem ficou abaixo das 35 h.</td></tr>
          <tr><td><b>Todas as semanas</b></td><td>Importar o SAF-T e atribuir as faturas novas.</td></tr>
          <tr><td><b>Início do mês</b></td><td>Fecho do mês das horas (quando acabar a última semana do mês) e envio do resumo para pagamento.</td></tr>
          <tr><td><b>Quando chega</b></td><td>Lançar apoios em Outros proveitos; carregar documentos da contabilista em Ativos e contabilidade; depois da reunião com a contabilidade, pôr os ajustamentos e as tributações autónomas do ano na Configuração, com uma nota.</td></tr>
          <tr><td><b>Fim de um projeto</b></td><td>O gestor confirma que as despesas e as horas estão todas lançadas e fecha o projeto.</td></tr>
          <tr><td><b>Mudar de ano</b></td><td>Cada página financeira tem os anos no topo (Faturação, Despesas, Projetos, Exercício, Fixas, Configuração) e abre sempre no ano em curso. Os projetos em aberto aparecem nos dois anos; os fechados ficam no seu.</td></tr>
        </tbody></table>
        <p><b>Dúvidas ou erros:</b> tirar uma captura de ecrã e enviar ao Miguel, com a página e o que se esperava ver.</p>
      </S>
    </>
  );
}
