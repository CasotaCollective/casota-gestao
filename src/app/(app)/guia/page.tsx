import { sessao, eSocio } from '@/lib/sessao';

// Guia da app para a equipa (mesmo conteúdo do guia partilhado). Ao mudar a app, atualizar aqui.
const S = ({ id, t, children }: { id: string; t: string; children: React.ReactNode }) => <section id={id} className="card guia" style={{ marginBottom: 16 }}><h2>{t}</h2>{children}</section>;

export default async function Guia() {
  const { pessoa } = await sessao();
  const socio = eSocio(pessoa);
  const indice: [string, string, boolean][] = [['entrar', 'Entrar', true], ['horas', 'Horas', true], ['despesas', 'Despesas', true], ['producao', 'Produção', true], ['fecho', 'Fecho do mês', socio], ['orcamentos', 'Orçamentos', socio], ['paginas', 'Restantes páginas', socio], ['rotina', 'Rotina', true]];
  return (
    <>
      <div className="cab"><div><h1>Guia da app</h1><div className="muted">A partir de 4 de janeiro de 2027, horas, despesas, orçamentos e produção registam-se só aqui. Cada registo fica num só sítio.</div></div></div>
      <div className="chips" style={{ marginBottom: 16 }}>{indice.filter((x) => x[2]).map(([id, t]) => <a key={id} className="chip" href={`#${id}`}>{t}</a>)}</div>

      <S id="entrar" t="Entrar">
        <ol><li>Abrir a app no computador ou no telemóvel.</li><li>Escrever o email @casota.pt e carregar em entrar.</li><li>Abrir o email que chega de info@casota.pt e carregar no link. Não há palavra-passe.</li></ol>
        <p>No telemóvel, guardar a página no ecrã principal (Partilhar → Adicionar ao ecrã principal) para abrir como uma app. O menu do topo muda conforme quem entra; no telemóvel desliza para o lado.</p>
        <table className="small"><tbody>
          <tr><td><b>Sócios</b></td><td>Tudo: horas de todos, projetos, produção, orçamentos, faturação, despesas, fixas, exercício, ativos e configuração.</td></tr>
          <tr><td><b>Colaboradora</b></td><td>As suas horas e o saldo do banco, lançar despesas, ver as despesas dos projetos e toda a produção.</td></tr>
        </tbody></table>
      </S>

      <S id="horas" t="Horas">
        <p>Registar as horas todos os dias ou, no máximo, até ao fim da semana. A semana vai de segunda a domingo e conta 35 h.</p>
        <ol><li>Abrir <b>Horas</b>: aparece a semana atual.</li><li>Escolher o dia, o projeto (ou uma categoria interna, como Comercial ou Férias), a fase e as horas (há atalhos de 0,25 h a 7 h).</li>
          <li>Escrever em poucas palavras o que se fez: ajuda a pesquisar mais tarde.</li><li>Carregar em <b>Guardar</b>. Um registo igual no mesmo dia (mesmo projeto e fase) soma-se ao mesmo bloco.</li></ol>
        <p>Se o projeto não existe, <b>Novo projeto</b> dentro da lista; a app avisa se já houver um parecido. Para corrigir, carregar no bloco.</p>
        <p><b>Banco de horas:</b> só conta semanas terminadas; acima das 35 h junta, abaixo desconta, e volta a zero a 1 de janeiro. Acima de 21 h recebe-se 5 €/h ou gozam-se as horas; ao fim de semana há um suplemento de 10 €/h.</p>
      </S>

      <S id="despesas" t="Despesas">
        <ol><li><b>Despesas → + Lançar despesa</b>, no próprio dia: data, fornecedor, descrição, valor com IVA e regime de IVA.</li><li>Categoria (há <b>+ Nova categoria…</b>) e projeto, ou despesas gerais.</li>
          <li><b>Como foi pago:</b> pela Casota, por pagar, adiantamento (com o IBAN se for alguém de fora) ou pago por um sócio.</li><li>Carregar em <b>Lançar despesa</b>.</li></ol>
        <p>Depois, enviar o documento para o <b>BizDocs</b> e marcar o scan. O número ao lado de Despesas no menu é quantos faltam. Equipamento que dura vários anos: assinalar <b>pode ser investimento</b>.</p>
        <p><b>Procurar</b> encontra pelo fornecedor, descrição, categoria ou número, sem ligar a acentos. <b>Exportar Excel</b> descarrega a lista com os filtros escolhidos.</p>
      </S>

      <S id="producao" t="Produção">
        <p>Depois de um projeto ser adjudicado, tudo o que é preciso para o fazer fica em <b>Produção</b>. A primeira página mostra o cronograma dos próximos meses e as tarefas de cada pessoa.</p>
        <table className="small"><tbody>
          <tr><td><b>Calendário e tarefas</b></td><td>Cronograma visual, datas com horas, cor, equipa, convidados e links, e tarefas por fase com responsável e prazo. Cada data tem <b>Adicionar ao Google Calendar</b>: abre o evento preenchido com a equipa como convidada.</td></tr>
          <tr><td><b>Equipa e locais</b></td><td>Equipa com função e contacto; locais com morada e fotos. Com a morada, a app faz os links do mapa, da farmácia e do hospital mais próximos; para um sítio exato, colar o link do Google Maps (Partilhar → Copiar link) em Editar.</td></tr>
          <tr><td><b>Call sheets</b></td><td>Uma por dia: objetivo, cenas, locais, horário de rodagem, wrap, scripts e todos os horários do dia (crew call, viagem, montagens, almoço, rodagem, wrap…), com botões rápidos. Pode copiar-se um dia para outro.</td></tr>
          <tr><td><b>Shotlist</b></td><td>Planos por cena com tipo de plano, ângulo, movimento, áudio, descrição e imagem de referência; visto quando filmado.</td></tr>
          <tr><td><b>Casting</b></td><td>Um papel por personagem, com perfil, fotos e vídeo de referência; em cada papel, as pessoas propostas com fotos, self-tape, disponibilidade, cachet e estado.</td></tr>
          <tr><td><b>Documentos</b></td><td>Pasta do Drive, notas de produção e links para guiões, contratos e autorizações.</td></tr>
        </tbody></table>
        <p>Cada secção tem <b>Ver e descarregar PDF</b> no formato da Casota.</p>
      </S>

      {socio && <>
        <S id="fecho" t="Fecho do mês (sócios)">
          <ol><li>Nos primeiros dias do mês, <b>Horas → Fecho do mês</b>. O primeiro é o de janeiro de 2027.</li><li>Para cada pessoa: horas acima das 35 h por semana, fim de semana e banco antes do fecho.</li>
            <li>Indicar quantas horas se pagam (5 €/h) ou se a pessoa as goza, e <b>Fechar</b> (há <b>Reabrir</b>).</li><li>No fim, <b>Resumo para pagamento</b> → <b>Copiar resumo</b>.</li></ol>
        </S>
        <S id="orcamentos" t="Orçamentos e propostas (sócios)">
          <ol><li><b>Orçamentos → + Novo orçamento</b>; pode copiar-se um anterior.</li><li>No <b>Editor</b>, linhas por fase do catálogo ou livres: equipa interna, custo externo ou direitos (da Casota = receita; de atores e terceiros = custo).</li>
            <li>Totais e margem atualizam-se ao escrever; <b>Resumo</b> mostra o orçamento em poucas linhas.</li><li><b>Texto da proposta</b> e dados do cliente → <b>Descarregar PDF</b>.</li><li>Cliente aceitou: estado <b>adjudicado</b>. Para mexer depois de enviado, nova versão.</li></ol>
        </S>
        <S id="paginas" t="Restantes páginas (sócios)">
          <table className="small"><tbody>
            <tr><td><b>Início</b></td><td>Resultado, faturado, por receber, banco de horas da equipa e «Para tratar».</td></tr>
            <tr><td><b>Projetos</b></td><td>Adjudicado comparado com horas, despesas, faturado e recebido.</td></tr>
            <tr><td><b>Faturação</b></td><td>Importar o SAF-T do TOConline todas as semanas e atribuir as faturas novas a projetos.</td></tr>
            <tr><td><b>Fixas</b></td><td>Despesas fixas e pessoal mês a mês: mudar valores a partir de uma data, valores reais.</td></tr>
            <tr><td><b>Exercício</b></td><td>Resultado, IRC, derrama, previsão do fim do ano, despesas por categoria, outros proveitos; <b>Ativos e contabilidade</b>.</td></tr>
            <tr><td><b>Configuração</b></td><td>Horas por semana, banco, valores por hora, custo/hora, IVA, IRC, categorias, projetos e pessoas.</td></tr>
          </tbody></table>
          <p className="small muted">Os números da app servem para gerir: não têm de bater ao euro com a contabilidade.</p>
        </S>
      </>}

      <S id="rotina" t="Rotina">
        <table className="small"><tbody>
          <tr><td><b>Todos os dias</b></td><td>Registar as horas e lançar as despesas do dia; enviar os documentos para o BizDocs.</td></tr>
          <tr><td><b>Segunda-feira</b></td><td>Quem supervisiona as horas vê na página inicial quem ficou abaixo das 35 h.</td></tr>
          <tr><td><b>Todas as semanas</b></td><td>Importar o SAF-T e atribuir as faturas novas.</td></tr>
          <tr><td><b>Início do mês</b></td><td>Fecho do mês das horas e envio do resumo para pagamento.</td></tr>
          <tr><td><b>Quando chega</b></td><td>Lançar apoios em Outros proveitos; carregar documentos da contabilista em Ativos e contabilidade.</td></tr>
        </tbody></table>
        <p><b>Dúvidas ou erros:</b> tirar uma captura de ecrã e enviar ao Miguel, com a página e o que se esperava ver.</p>
      </S>
    </>
  );
}
