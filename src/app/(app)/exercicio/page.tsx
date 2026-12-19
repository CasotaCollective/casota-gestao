import { Fragment } from 'react';
import Link from 'next/link';
import { sessao, eSocio } from '@/lib/sessao';
import { hojeLisboa } from '@/lib/datas';
import { eur, num } from '@/lib/formato';
import { carregarExercicio, previsaoFimDoAno } from '@/lib/exercicio';
import { OutrosProveitos } from './OutrosProveitos';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const pct = (x: number) => `${String(Math.round(x * 10000) / 100).replace('.', ',')}%`;
const dt = (s: string) => s.slice(0, 10).split('-').reverse().join('/');

function Linha({ rot, v, menos, forte, sub, href }: { rot: React.ReactNode; v: number; menos?: boolean; forte?: boolean; sub?: React.ReactNode; href?: string }) {
  return (
    <tr style={forte ? { fontWeight: 700 } : undefined}>
      <td>{href ? <Link href={href}>{rot}</Link> : rot}{sub && <div className="small muted" style={{ fontWeight: 400 }}>{sub}</div>}</td>
      <td className="r n" style={forte ? { fontSize: 17 } : undefined}>{menos && v ? `− ${eur(v)}` : eur(v)}</td>
    </tr>
  );
}

export default async function Exercicio({ searchParams }: { searchParams: Promise<{ ano?: string; periodo?: string }> }) {
  const sp = await searchParams;
  const { sb, pessoa } = await sessao();
  if (!eSocio(pessoa)) return <div className="card"><p className="muted">O resumo do exercício só está disponível para os sócios.</p></div>;
  const hoje = hojeLisboa();
  const anoAtual = Number(hoje.slice(0, 4)), mesAtual = Number(hoje.slice(5, 7));
  const ano = Number(sp.ano) || anoAtual;
  const corrente = ano === anoAtual;
  const ateMes = corrente && sp.periodo !== 'ano' ? mesAtual : 12;
  const [r, { data: projs }, prev] = await Promise.all([
    carregarExercicio(sb, ano, ateMes),
    sb.from('projeto').select('id, nome').order('nome'),
    ano >= anoAtual ? previsaoFimDoAno(sb, ano) : Promise.resolve(null),
  ]);
  // o que passa para o ano seguinte (a partir de novembro do ano em curso, ou para anos passados)
  const mostraPassagem = ano < anoAtual || (corrente && mesAtual >= 11);
  const passagem = mostraPassagem ? await (async () => {
    const [{ data: abertos }, { count: fechados }, { data: porFechar }, { data: fats }, { data: recs }, { data: pend }, seguinte] = await Promise.all([
      sb.from('projeto').select('id, nome, estado').is('fechado_em', null).in('estado', ['adjudicado', 'em_producao', 'em_orcamento']).lte('exercicio_origem', ano).order('nome'),
      sb.from('projeto').select('id', { count: 'exact', head: true }).gte('fechado_em', `${ano}-01-01`).lt('fechado_em', `${ano + 1}-01-15`),
      sb.from('projeto').select('id, nome').is('fechado_em', null).eq('estado', 'concluido').eq('exercicio_origem', ano).order('nome'),
      sb.from('fatura').select('id, base').eq('anulada', false).gte('data', `${ano}-01-01`).lte('data', `${ano}-12-31`),
      sb.from('recebimento').select('fatura_id, base').eq('anulado', false),
      sb.from('despesa').select('id, tipo, total').lte('data', `${ano}-12-31`).or('and(tipo.eq.adiantamento,reembolsado_em.is.null),and(tipo.eq.por_pagar,pago_em.is.null)'),
      carregarExercicio(sb, ano + 1, 12),
    ]);
    const rec = new Map<string, number>(); for (const x of recs ?? []) if (x.fatura_id) rec.set(x.fatura_id, (rec.get(x.fatura_id) ?? 0) + num(x.base));
    const porReceber = (fats ?? []).map((f) => num(f.base) - (rec.get(f.id) ?? 0)).filter((x) => x > 0.01);
    return { abertos: abertos ?? [], fechados: fechados ?? 0, porFechar: porFechar ?? [], porReceber: { n: porReceber.length, v: porReceber.reduce((a, x) => a + x, 0) },
      pend: pend ?? [], amort: seguinte.amortizacoes, fixas: seguinte.fixas };
  })() : null;
  const link = (o: Record<string, string>) => `/exercicio?${new URLSearchParams({ ano: String(ano), ...(sp.periodo ? { periodo: sp.periodo } : {}), ...o })}`;
  const periodoTxt = ateMes < 12 ? `até ao fim de ${MESES[ateMes - 1]}` : 'ano completo';
  const t = r.taxas;
  // despesas com viaturas (possível tributação autónoma, a confirmar com a contabilidade)
  const ta = r.porCategoria.filter((c) => /gas[óo]leo|gasolina|portage|combust/i.test(c.nome)).reduce((a, c) => a + c.total, 0)
    + r.porCategoria.filter((c) => /alugue/i.test(c.nome)).flatMap((c) => c.subs).filter((x) => /viatura|carrinha|carro/i.test(x.nome)).reduce((a, x) => a + x.total, 0);

  return (
    <>
      <div className="cab">
        <div><h1>Exercício {ano}</h1><div className="muted">Resultado de gestão, valores sem IVA · {periodoTxt}. É uma estimativa para decidir, não substitui as contas da contabilidade.</div></div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="chips">{[ano - 1, ano, ano + 1].map((a) => <Link key={a} className={`chip ${a === ano ? 'on' : ''}`} href={`/exercicio?ano=${a}`}>{a}</Link>)}</div>
          <Link className="btn sm" href={`/exercicio/ativos?ano=${ano}`}>Ativos e contabilidade</Link>
          <a className="btn sm" href={`/api/exportar/exercicio?ano=${ano}${sp.periodo ? `&periodo=${sp.periodo}` : ''}`}>Exportar Excel</a>
        </div>
      </div>
      {corrente && (
        <div className="chips" style={{ marginBottom: 16 }}>
          <Link className={`chip ${ateMes < 12 ? 'on' : ''}`} href={link({ periodo: 'ate' })}>Até ao fim de {MESES[mesAtual - 1]}</Link>
          <Link className={`chip ${ateMes === 12 ? 'on' : ''}`} href={link({ periodo: 'ano' })}>Ano completo (fixas e amortizações do ano todo)</Link>
        </div>
      )}

      {r.porRever.n > 0 && (
        <div className="aviso warn small"><span><b>{r.porRever.n === 1 ? '1 despesa por rever' : `${r.porRever.n} despesas por rever`}</b> ({eur(r.porRever.valor)}) não {r.porRever.n === 1 ? 'entra' : 'entram'} nas contas até ser decidido o que fazer: {r.porRever.lista.map((d) => `${d.id} ${d.descricao ?? ''}`).join('; ')}.</span></div>
      )}

      <div className="stats">
        <div className="card stat"><span className="muted small">Proveitos</span><b className="n">{eur(r.proveitos)}</b><span className="small muted">{r.nFaturas} faturas + outros proveitos</span></div>
        <div className="card stat"><span className="muted small">Custos</span><b className="n">{eur(r.custos)}</b><span className="small muted">incluindo amortizações</span></div>
        <div className="card stat"><span className="muted small">Resultado antes de IRC</span><b className={`n ${r.resultado < 0 ? 'erro' : ''}`}>{eur(r.resultado)}</b><span className="small muted">{r.proveitos ? `${pct(r.resultado / r.proveitos)} dos proveitos` : ''}</span></div>
        <div className="card stat"><span className="muted small">Resultado líquido</span><b className={`n ${r.liquido < 0 ? 'erro' : 'ok'}`}>{eur(r.liquido)}</b><span className="small muted">depois de IRC e derrama</span></div>
      </div>

      <div className="grid g2" style={{ alignItems: 'start' }}>
        <section className="card tabela">
          <h2>Resultado do exercício</h2>
          <table><tbody>
            <Linha rot="Faturado" v={r.faturado} href={`/faturacao?ano=${ano}`} sub="Faturas do TOConline (SAF-T), já com as notas de crédito; sem documentos anulados" />
            <Linha rot="Outros proveitos" v={r.outrosProveitos} sub="Apoios, subsídios e outros que não vêm no SAF-T (em baixo)" />
            <Linha rot="Despesas fixas e pessoal" v={r.fixas} menos href={`/fixas?ano=${ano}`} sub="Inclui a Segurança Social patronal" />
            <Linha rot="Despesas gerais" v={r.gerais} menos href={`/despesas?ano=${ano}&projeto=geral`} sub="Pagas pela Casota, sem projeto" />
            <Linha rot="Despesas de projetos" v={r.projetos} menos href={`/despesas?ano=${ano}`} sub="Pagas pela Casota e adiantamentos" />
            <Linha rot={`${r.nomeSocios} · despesas pagas pelos sócios`} v={r.socios} menos href={`/despesas?ano=${ano}&tipo=suportado_por_socio`} />
            <Linha rot="Amortizações" v={r.amortizacoes} menos sub="Cada bem a partir do mês da compra (regra da contabilidade)" />
            <Linha rot="Resultado antes de IRC" v={r.resultado} forte />
            <Linha rot={`IRC · ${pct(t.pme)} até ${eur(t.limitePme).replace(',00', '')}`} v={r.irc.pme} menos />
            <Linha rot={`IRC · ${pct(t.geral)} no excedente`} v={r.irc.excedente} menos />
            {!!t.ajustamentos && <tr className="small"><td className="muted" style={{ paddingLeft: 18 }}>Base fiscal com os ajustamentos da contabilidade ({t.ajustamentos > 0 ? '+' : '−'}{eur(Math.abs(t.ajustamentos))})</td><td className="r n muted">{eur(r.irc.base)}</td></tr>}
            <Linha rot={`Derrama municipal · ${pct(t.derrama)}`} v={r.irc.derrama} menos />
            {!!r.irc.autonomas && <Linha rot="Tributações autónomas (valor da contabilidade)" v={r.irc.autonomas} menos />}
            <Linha rot="Resultado líquido" v={r.liquido} forte />
          </tbody></table>
          <p className="small muted" style={{ marginBottom: 0 }}>
            IRC estimado {eur(r.irc.total)}{t.pagamentosPorConta ? <> · pagamentos por conta já feitos {eur(t.pagamentosPorConta)} · saldo estimado a pagar <b>{eur(r.irc.aPagar)}</b></> : null}.
            As taxas, os pagamentos por conta, os ajustamentos fiscais e as tributações autónomas (valores que a contabilidade indicar) mudam-se na <Link href={`/configuracao?ano=${ano}`}>Configuração</Link>.
            {r.notasIrc && <span style={{ display: 'block', marginTop: 6 }}><b>Notas da contabilidade:</b> {r.notasIrc}</span>}
            {!t.tributacoesAutonomas && <> Ainda sem tributações autónomas: podem aplicar-se a despesas com viaturas, refeições de representação e ajudas de custo{ta > 0 ? <> (este ano: {eur(ta)} em combustível, portagens e aluguer de viaturas)</> : null}; confirmar o valor com a contabilidade.</>}
          </p>
        </section>

        <div className="grid">
          {prev && (
            <section className="card">
              <h2>Previsão para o fim de {ano}</h2>
              <p className="small muted" style={{ marginTop: 0 }}>Quanto deve dar o ano quando os projetos adjudicados estiverem todos faturados: o que já está lançado, mais o que falta faturar, menos o que esses orçamentos ainda preveem gastar.</p>
              <div className="orc-res">
                <span>Resultado com o que já está lançado (fixas e amortizações do ano todo)</span><b className="n">{eur(prev.base.resultado)}</b>
                <span>+ Ainda por faturar nos projetos adjudicados e não fechados</span><b className="n">{eur(prev.porFaturar)}</b>
                <span>− Gastos de produção desses orçamentos ainda por lançar</span><b className="n">{eur(prev.despesasPorFazer)}</b>
                <span className="sep">Resultado previsto antes de IRC</span><b className={`n sep ${prev.resultado < 0 ? 'erro' : ''}`}>{eur(prev.resultado)}</b>
                <span>IRC e derrama previstos</span><b className="n">{eur(prev.irc.total)}</b>
                <span><b>Resultado líquido previsto</b></span><b className={`n ${prev.liquido < 0 ? 'erro' : 'ok'}`}>{eur(prev.liquido)}</b>
              </div>
              <p className="small muted" style={{ marginBottom: 0 }}>Usa as despesas fixas e as amortizações do ano todo. As despesas previstas só existem para os orçamentos feitos na app. {prev.irc.aPagar !== prev.irc.total ? <>Saldo de IRC previsto a pagar, depois dos pagamentos por conta: <b>{eur(prev.irc.aPagar)}</b>.</> : null}</p>
              {prev.projetos.length > 0 && (
                <details open={prev.projetos.length <= 8} style={{ marginTop: 8 }}><summary className="small" style={{ cursor: 'pointer' }}>Os {prev.projetos.length} projetos que contam na previsão</summary>
                  <table className="small" style={{ marginTop: 6 }}><tbody>
                    {prev.projetos.map((p) => <tr key={p.id}><td><Link href={`/projetos/${encodeURIComponent(p.id)}`}>{p.nome}</Link></td><td className="r n">{eur(p.porFaturar)}{p.despesasPorFazer > 0.01 && <div className="muted">− {eur(p.despesasPorFazer)}</div>}</td></tr>)}
                  </tbody></table>
                </details>
              )}
            </section>
          )}
          <section className="card">
            <h2>Investimento {ano}</h2>
            <div className="orc-res">
              <span>Pago pela Casota</span><b className="n">{eur(r.investimento.casota)}</b>
              <span>Suportado pelos sócios</span><b className="n">{eur(r.investimento.socios)}</b>
              <span className="sep">Total</span><b className="n sep">{eur(r.investimento.total)}</b>
            </div>
            <p className="small muted" style={{ marginBottom: 0 }}>A compra não entra no resultado; só a amortização.</p>
          </section>
          <section className="card">
            <h2>Amortizações por ano de compra <Link href={`/exercicio/ativos?ano=${ano}`} className="small" style={{ fontWeight: 400 }}>ver ativos</Link></h2>
            <div className="orc-res">
              {r.porAnoCompra.map(([k, v]) => <Fragment key={k}><span>{k === 'provisórios' ? 'Provisórios (por confirmar com a contabilidade)' : `Bens comprados em ${k}`}</span><b className="n">{eur(v)}</b></Fragment>)}
            </div>
            <details style={{ marginTop: 10 }}><summary className="small" style={{ cursor: 'pointer' }}>Ver os {r.bens.length} bens</summary>
              <table className="small" style={{ marginTop: 8 }}><tbody>
                {r.bens.map((b) => <tr key={b.id}><td>{b.descricao}{b.provisorio && <span className="tag warn" style={{ marginLeft: 6 }}>provisório</span>}<div className="muted">{dt(b.inicio)} · {eur(b.valor)} · {String(b.vida).replace('.', ',')} {b.vida === 1 ? 'ano' : 'anos'}</div></td><td className="r n">{eur(b.amortizacao)}</td></tr>)}
              </tbody></table>
            </details>
          </section>
          {r.permutas.n > 0 && (
            <section className="card small"><b>Despesas não pagas que ficaram para outro projeto:</b> {r.permutas.lista.map((d) => d.descricao).join('; ')} ({eur(r.permutas.valor)}). Contam como custo do projeto de origem e como receita do projeto que usa o valor, mas não entram aqui: o dinheiro não saiu da Casota.</section>
          )}
          {r.adiantamentos.n > 0 && (
            <section className="card small"><b>Adiantamentos por reembolsar:</b> {r.adiantamentos.n} ({eur(r.adiantamentos.valor)}). Já contam como custo. <Link href={`/despesas?ano=${ano}&tipo=adiantamento`}>Ver</Link></section>
          )}
        </div>
      </div>

      <section className="card tabela" style={{ marginTop: 16 }}>
        <h2>Despesas por categoria</h2>
        <p className="small muted" style={{ marginTop: 0 }}>Despesas correntes {periodoTxt} (gerais, de projetos e pagas pelos sócios), sem investimentos. Carrega numa linha para ver as despesas.</p>
        <table>
          <thead><tr><th>Categoria</th><th className="r">Despesas</th><th className="r">Valor</th><th className="r">%</th></tr></thead>
          <tbody>
            {r.porCategoria.map((c) => {
              const totCat = r.porCategoria.reduce((a, x) => a + x.total, 0);
              return (
                <Fragment key={c.nome}>
                  <tr><td><Link href={`/despesas?ano=${ano}&categoria=${encodeURIComponent(c.nome)}`}><b>{c.nome}</b></Link></td><td className="r n small muted">{c.n}</td><td className="r n"><b>{eur(c.total)}</b></td><td className="r n small muted">{totCat ? pct(c.total / totCat) : ''}</td></tr>
                  {c.subs.length > 1 || (c.subs[0] && c.subs[0].nome !== '—') ? c.subs.map((x) => (
                    <tr key={x.nome} className="small"><td style={{ paddingLeft: 22 }}>{x.nome === '—' ? <span className="muted">sem subcategoria</span> : <Link href={`/despesas?ano=${ano}&categoria=${encodeURIComponent(c.nome)}&sub=${encodeURIComponent(x.nome)}`}>{x.nome}</Link>}</td><td className="r n muted">{x.n}</td><td className="r n">{eur(x.total)}</td><td /></tr>
                  )) : null}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </section>

      {passagem && (
        <section className="card" style={{ marginTop: 16 }}>
          <h2>O que passa de {ano} para {ano + 1}</h2>
          <div className="grid g2" style={{ gap: 16, alignItems: 'start' }}>
            <div className="orc-res small">
              <span>Projetos em aberto (continuam em {ano + 1})</span><b className="n">{passagem.abertos.length}</b>
              <span>Projetos fechados em {ano}</span><b className="n">{passagem.fechados}</b>
              <span>Faturas de {ano} por receber</span><b className="n">{eur(passagem.porReceber.v)} · {passagem.porReceber.n}</b>
              <span>Adiantamentos e despesas por pagar</span><b className="n">{passagem.pend.length ? `${passagem.pend.length} · ${eur(passagem.pend.reduce((a, d) => a + num(d.total), 0))}` : '—'}</b>
              <span>Amortizações já previstas para {ano + 1}</span><b className="n">{eur(passagem.amort)}</b>
              <span>Despesas fixas e pessoal previstas para {ano + 1}</span><b className="n">{eur(passagem.fixas)}</b>
            </div>
            <div className="small">
              <p style={{ marginTop: 0 }}>O resultado e o IRC de {ano} ficam com o que é de {ano} (faturas, despesas, fixas e amortizações com data de {ano}); o que é pago ou recebido em {ano + 1} não muda {ano}. O banco de horas volta a zero a 1 de janeiro: o fecho de dezembro paga ou deixa gozar as horas acima de 21 h.</p>
              {passagem.porFechar.length > 0 && <p className="alerta" style={{ marginBottom: 6 }}>{passagem.porFechar.length} {passagem.porFechar.length === 1 ? 'projeto concluído ainda sem' : 'projetos concluídos ainda sem'} o carimbo «Fechado» (o gestor confirma que as despesas e as horas estão todas lançadas):</p>}
              {passagem.porFechar.length > 0 && <div className="chips">{passagem.porFechar.slice(0, 12).map((p) => <Link key={p.id} className="chip" href={`/projetos/${encodeURIComponent(p.id)}`}>{p.nome}</Link>)}{passagem.porFechar.length > 12 && <span className="muted">+{passagem.porFechar.length - 12}</span>}</div>}
              {passagem.abertos.length > 0 && <details style={{ marginTop: 8 }}><summary style={{ cursor: 'pointer' }}>Projetos em aberto que passam para {ano + 1}</summary>
                <div className="chips" style={{ marginTop: 6 }}>{passagem.abertos.map((p) => <Link key={p.id} className="chip" href={`/projetos/${encodeURIComponent(p.id)}`}>{p.nome}</Link>)}</div></details>}
            </div>
          </div>
        </section>
      )}

      <section className="card tabela" style={{ marginTop: 16 }}>
        <h2>Outros proveitos {ano}</h2>
        <p className="small muted" style={{ marginTop: 0 }}>Apoios, subsídios, isenções, prémios e outros rendimentos que não são faturados no TOConline. As faturas que não são de projetos (ex.: donativos faturados) classificam-se na Faturação como «Outro proveito» e já estão no faturado.</p>
        <OutrosProveitos ano={ano} lista={r.outros} projetos={(projs ?? []) as { id: string; nome: string }[]} hoje={hoje} />
      </section>
    </>
  );
}
