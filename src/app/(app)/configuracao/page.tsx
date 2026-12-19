import Link from 'next/link';
import { sessao, eSocio } from '@/lib/sessao';
import { hojeLisboa } from '@/lib/datas';
import { parametros } from '@/lib/regras';
import { migracoesEmFalta, verificarDados } from '@/lib/verificacao';
import { Projetos, NovaAtividade } from './Projetos';
import { Parametros, TextoParametro, CustoHora, NomeSocios, Pessoa, Categoria, NovaCategoria, SemanasReduzidas } from './Formularios';

const fmt = (x: unknown, pct = false) => (x === undefined || x === null ? '' : String(pct ? Math.round(Number(x) * 10000) / 100 : x).replace('.', ','));

export default async function Configuracao({ searchParams }: { searchParams: Promise<{ ano?: string }> }) {
  const sp = await searchParams;
  const { sb, pessoa } = await sessao();
  if (!eSocio(pessoa)) return <div className="card"><p className="muted">A configuração só está disponível para os sócios.</p></div>;
  const hoje = hojeLisboa();
  const ano = Number(sp.ano) || Math.max(2027, Number(hoje.slice(0, 4)));
  const [p, { data: custos }, { data: pessoas }, { data: nomes }, { data: cats }, glob, { data: projs }, { data: ativs }, { data: ppc }] = await Promise.all([
    parametros(sb, ano),
    sb.from('custo_hora').select('pessoa_id, valor, inicio, fim').order('inicio'),
    sb.from('pessoa').select('id, nome, email, perfil, ativo').order('nome'),
    sb.from('pagamentos_socios_nome').select('exercicio, nome').order('exercicio'),
    sb.from('categoria_despesa').select('nome, ativa').order('ordem').order('nome'),
    parametros(sb, 0),
    sb.from('projeto').select('id, nome, estado, exercicio_origem, cor').order('exercicio_origem', { ascending: false }).order('nome'),
    sb.from('atividade_interna').select('id, nome, ausencia').order('nome'),
    sb.from('parametro').select('chave, valor').eq('exercicio', ano).in('chave', ['pagamentos_por_conta', 'irc_ajustamentos', 'irc_tributacoes_autonomas', 'irc_notas']),
  ]);
  const doAno = (k: string) => ((ppc ?? []) as { chave: string; valor: unknown }[]).find((x) => x.chave === k)?.valor ?? '';
  const [{ data: acessos }, { data: reduzidas }] = await Promise.all([
    sb.rpc('ultimos_acessos'),
    sb.from('parametro').select('valor').eq('exercicio', ano).eq('chave', 'semanas_reduzidas').maybeSingle(),
  ]);
  const [faltam, problemas] = await Promise.all([migracoesEmFalta(sb), verificarDados(sb)]);
  const acessoDe = new Map(((acessos ?? []) as { pessoa_id: string; ultimo_acesso: string | null }[]).map((a) => [a.pessoa_id, a.ultimo_acesso]));
  const quando = (t: string | null | undefined) => t ? new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Lisbon' }).format(new Date(t)) : null;
  const custoAtual = (pid: string | null) => {
    const c = (custos ?? []).filter((x) => (pid ? x.pessoa_id === pid : !x.pessoa_id) && x.inicio <= hoje && (!x.fim || x.fim >= hoje)).at(-1)
      ?? (custos ?? []).filter((x) => (pid ? x.pessoa_id === pid : !x.pessoa_id)).at(-1);
    return c ? `${String(c.valor).replace('.', ',')} €/h desde ${c.inicio.split('-').reverse().join('/')}` : '—';
  };
  return (
    <>
      <div className="cab">
        <div><h1>Configuração</h1><div className="muted">Valores usados nas contas da app. Mudam a partir do ano escolhido; os anos anteriores ficam como estavam.</div></div>
        <div className="chips">{[ano - 1, ano, ano + 1].map((a) => <Link key={a} className={`chip ${a === ano ? 'on' : ''}`} href={`/configuracao?ano=${a}`}>{a}</Link>)}</div>
      </div>
      <section id="base" className={`aviso ${faltam.length ? 'warn' : 'good'}`} style={{ display: 'block' }}>
        {faltam.length ? <><b>Base de dados: faltam {faltam.length} {faltam.length === 1 ? 'migração' : 'migrações'}.</b> Correr no SQL Editor do Supabase, por esta ordem, e confirmar que aparece «Success» no fim (se aparecer um erro, nada fica aplicado):
          <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{faltam.map((x) => <li key={x.m}>{x.m} · {x.o_que} — ficheiro <b>{x.ficheiro}</b>{x.erro && <div className="small muted">{x.erro}</div>}</li>)}</ul></>
          : <><b>Base de dados em dia:</b> todas as migrações estão aplicadas.</>}
      </section>
      <section className={`aviso ${problemas.some((x) => x.nivel === 'erro') ? 'warn' : problemas.length ? '' : 'good'}`} style={{ display: 'block' }}>
        {problemas.length ? <><b>Verificação automática dos dados: {problemas.length} {problemas.length === 1 ? 'coisa a ver' : 'coisas a ver'}.</b>
          <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{problemas.map((x, i) => <li key={i} className={x.nivel === 'erro' ? 'erro' : ''}><Link href={x.href}>{x.texto}</Link>{x.detalhe && <div className="small muted">{x.detalhe}</div>}</li>)}</ul></>
          : <><b>Verificação automática dos dados:</b> nada de estranho (faturas repartidas, investimentos e ativos, projetos concluídos com horas, dias com mais de 16 h, despesas duplicadas).</>}
      </section>
      <div className="grid" style={{ gap: 16 }}>
        <section className="card">
          <h2>Horas e pagamentos · {ano}</h2>
          <Parametros ano={ano} inicial={{ horas_semana: fmt(p.horas_semana), limite_banco: fmt(p.limite_banco), valor_hora_acima_limite: fmt(p.valor_hora_acima_limite), valor_hora_fds: fmt(p.valor_hora_fds) }}
            campos={[{ chave: 'horas_semana', rotulo: 'Horas por semana' }, { chave: 'limite_banco', rotulo: 'Limite do banco antes de pagar (h)' },
              { chave: 'valor_hora_acima_limite', rotulo: '€ por hora acima do limite' }, { chave: 'valor_hora_fds', rotulo: '€ por hora ao fim de semana' }]} />
          <p className="small muted" style={{ marginBottom: 0 }}>Usados no banco de horas e no fecho do mês. Os pagamentos de horas não entram no resumo financeiro.</p>
          <div style={{ marginTop: 14 }}>
            <div className="small muted" style={{ marginBottom: 6 }}>Semanas com horário reduzido para toda a equipa em {ano} (a semana conta essas horas em vez de {String(p.horas_semana ?? 35)} h no banco)</div>
            <SemanasReduzidas ano={ano} inicial={Object.entries((reduzidas?.valor ?? {}) as Record<string, number>).sort().map(([s, h]) => ({ semana: s, horas: String(h).replace('.', ',') }))} />
          </div>
        </section>
        <section className="card">
          <h2>Custo/hora</h2>
          <p className="small muted" style={{ marginTop: 0 }}>O custo/hora geral entra nas margens dos orçamentos novos (cada versão guarda o seu). O de cada pessoa serve para o custo real das horas nos projetos.</p>
          <CustoHora pessoaId={null} rotulo="Geral (orçamentos)" atual={custoAtual(null)} hoje={hoje} />
          {(pessoas ?? []).filter((x) => x.ativo).map((x) => <CustoHora key={x.id} pessoaId={x.id} rotulo={x.nome} atual={custoAtual(x.id)} hoje={hoje} />)}
        </section>
        <section className="card">
          <h2>Orçamentos e pessoal · {ano}</h2>
          <Parametros ano={ano} inicial={{ iva: fmt(p.iva, true), taxa_ss_patronal: fmt(p.taxa_ss_patronal ?? 0.2375, true) }}
            campos={[{ chave: 'iva', rotulo: 'IVA por defeito nos orçamentos (%)', pct: true }, { chave: 'taxa_ss_patronal', rotulo: 'Segurança Social patronal (%)', pct: true }]} />
        </section>
        <section className="card">
          <h2>IRC e derrama · {ano}</h2>
          <Parametros ano={ano} inicial={{ irc_pme: fmt(p.irc_pme ?? 0.15, true), irc_limite_pme: fmt(p.irc_limite_pme ?? 50000), irc_geral: fmt(p.irc_geral ?? 0.19, true), derrama: fmt(p.derrama ?? 0.015, true), pagamentos_por_conta: fmt(doAno('pagamentos_por_conta')), irc_ajustamentos: fmt(doAno('irc_ajustamentos')), irc_tributacoes_autonomas: fmt(doAno('irc_tributacoes_autonomas')) }}
            campos={[{ chave: 'irc_pme', rotulo: 'Taxa PME (%)', pct: true }, { chave: 'irc_limite_pme', rotulo: 'Até (€ de matéria coletável)' }, { chave: 'irc_geral', rotulo: 'Taxa geral no excedente (%)', pct: true },
              { chave: 'derrama', rotulo: 'Derrama municipal (%)', pct: true }, { chave: 'pagamentos_por_conta', rotulo: `Pagamentos por conta feitos em ${ano} (€)` },
              { chave: 'irc_ajustamentos', rotulo: 'Ajustamentos fiscais da contabilidade (€, + ou −)' }, { chave: 'irc_tributacoes_autonomas', rotulo: 'Tributações autónomas da contabilidade (€)' }]} />
          <div style={{ marginTop: 12 }}><TextoParametro ano={ano} chave="irc_notas" inicial={typeof doAno('irc_notas') === 'string' ? (doAno('irc_notas') as string) : ''} rotulo={`Notas da contabilidade sobre ${ano} (de onde vêm os ajustamentos e as tributações autónomas, data da reunião)`} placeholder="ex.: reunião de 23/12 com a contabilista: tributações autónomas das viaturas…" /></div>
          <p className="small muted" style={{ marginBottom: 0 }}>Usados no <Link href={`/exercicio?ano=${ano}`}>resumo do exercício</Link>. Os ajustamentos somam-se à base do IRC (+ gastos que não contam, − benefícios); as tributações autónomas somam-se ao imposto. Em 2027 a taxa geral é 18% e a das PME continua 15% até 50 000 €.</p>
        </section>
        <section className="card">
          <h2>Pagamentos de sócios</h2>
          <p className="small muted" style={{ marginTop: 0 }}>Nome do ano para as despesas pagas por sócios com o NIF da Casota. {(nomes ?? []).map((x) => `${x.exercicio}: ${x.nome}`).join(' · ')}</p>
          <NomeSocios ano={ano} inicial={(nomes ?? []).find((x) => x.exercicio === ano)?.nome ?? ''} />
        </section>
        <section className="card">
          <h2>Despesas</h2>
          <TextoParametro ano={0} chave="bizdocs_url" inicial={typeof glob.bizdocs_url === 'string' ? glob.bizdocs_url : ''} rotulo="Atalho do BizDocs (endereço onde entram para enviar os scans)" placeholder="https://…" />
          <div style={{ marginTop: 14 }}><div className="small muted" style={{ marginBottom: 6 }}>Categorias de despesa (clicar para esconder ou mostrar na lista ao lançar)</div>
            <div className="chips">{(cats ?? []).map((c) => <Categoria key={c.nome} nome={c.nome} ativa={c.ativa} />)}</div>
            <NovaCategoria /></div>
        </section>
        <section className="card">
          <h2>Horas · projetos e categorias internas</h2>
          <p className="small muted" style={{ marginTop: 0 }}>Os projetos que aparecem para escolher ao registar horas (e nas despesas e orçamentos). Ao passar um projeto a <strong>Concluído</strong> ou <strong>Cancelado</strong>, deixa de aparecer na lista das horas; as horas já registadas ficam. O ID não muda quando se muda o nome.</p>
          <Projetos projetos={(projs ?? []) as { id: string; nome: string; estado: string; exercicio_origem: number; cor: string | null }[]} />
          <p className="small muted" style={{ marginBottom: 0 }}>A bolinha é a cor do projeto no registo de horas: clicar para mudar.</p>
          <div style={{ marginTop: 18 }}><div className="small muted" style={{ marginBottom: 6 }}>Categorias internas (horas que não são de um projeto)</div>
            <div className="chips">{(ativs ?? []).map((a) => <span key={a.id} className="chip">{a.nome}{a.ausencia ? ' · ausência' : ''}</span>)}</div>
            <NovaAtividade /></div>
        </section>
        <section className="card tabela">
          <h2>Pessoas e perfis</h2>
          <table><thead><tr><th>Nome</th><th>Email (entrada na app)</th><th>Perfil</th><th>Estado</th><th>Último acesso</th><th /></tr></thead>
            <tbody>
              {(pessoas ?? []).map((x) => <Pessoa key={x.id} p={{ id: x.id, nome: x.nome, email: x.email ?? '', perfil: x.perfil, ativo: x.ativo }} acesso={x.ativo ? (quando(acessoDe.get(x.id)) ?? 'ainda não entrou') : ''} />)}
              <Pessoa p={{ nome: '', email: '', perfil: 'colaboradora', ativo: true }} />
            </tbody></table>
          <p className="small muted">Uma pessoa nova entra com o email indicado; o perfil decide o que vê. Tirar «ativa» esconde-a das listas sem apagar o histórico.</p>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><span className="small"><b>Ver a app como:</b></span>
            {(pessoas ?? []).filter((x) => x.ativo && x.perfil !== 'socio').map((x) => <a key={x.id} className="btn sm" href={`/ver-como?pessoa=${x.id}`}>{x.nome}</a>)}
            <span className="small muted">Mostra exatamente os menus e as páginas que essa pessoa vê. Só ver; volta-se à própria conta no aviso do topo.</span></div>
        </section>
      </div>
    </>
  );
}
