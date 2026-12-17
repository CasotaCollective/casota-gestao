import Link from 'next/link';
import { sessao, eSocio } from '@/lib/sessao';
import { hojeLisboa } from '@/lib/datas';
import { eur, num } from '@/lib/formato';
import { carregarExercicio } from '@/lib/exercicio';
import { amortizacaoGestao, acumuladaGestao } from '@/domain/ativos';
import { CAMPOS_DOC, NOME_VALOR } from '@/lib/contabilidade';
import { NovoAtivo, AcoesAtivo, NovoDocumento, AcoesDocumento } from './Componentes';

const dt = (s: string) => s.slice(0, 10).split('-').reverse().join('/');
const anos = (v: number) => `${String(v).replace('.', ',')} ${v === 1 ? 'ano' : 'anos'}`;

export default async function Ativos({ searchParams }: { searchParams: Promise<{ ano?: string; ver?: string }> }) {
  const sp = await searchParams;
  const { sb, pessoa } = await sessao();
  if (!eSocio(pessoa)) return <div className="card"><p className="muted">Os ativos só estão disponíveis para os sócios.</p></div>;
  const hoje = hojeLisboa();
  const ano = Number(sp.ano) || Number(hoje.slice(0, 4));
  const [{ data: ativosDb }, { data: invDesp }, { data: docs }, ex] = await Promise.all([
    sb.from('ativo').select('*, amortizacao_confirmada(exercicio, valor)').order('inicio', { ascending: false }),
    sb.from('despesa').select('id, data, descricao, fornecedor_texto, custo_liquido, anos_amortizacao, tipo').eq('tratamento', 'investimento').order('data', { ascending: false }),
    sb.from('documento_contabilidade').select('*').eq('exercicio', ano).order('data_documento', { ascending: false }),
    carregarExercicio(sb, ano, 12),
  ]);
  const ligadas = new Set((ativosDb ?? []).map((a) => a.despesa_id).filter(Boolean));
  const semAtivo = (invDesp ?? []).filter((d) => !ligadas.has(d.id));
  const opcoesDespesa = (invDesp ?? []).map((d) => ({ id: d.id, texto: `${d.id} · ${dt(d.data)} · ${d.descricao ?? ''} · ${eur(num(d.custo_liquido))}` }));

  const lista = (ativosDb ?? []).map((a) => {
    const confs = Object.fromEntries(((a.amortizacao_confirmada ?? []) as { exercicio: number; valor: number }[]).map((c) => [c.exercicio, num(c.valor)]));
    const base = { valor: num(a.valor), vida: num(a.vida_anos), inicio: a.inicio as string, acumuladaAnterior: a.acumulada_toc_inicial == null ? null : num(a.acumulada_toc_inicial), abate: a.abate_data as string | null };
    const estimada = amortizacaoGestao({ ...base, confirmada: null }, ano);
    const doAno = confs[ano] ?? estimada;
    const acumulada = acumuladaGestao({ ...base, confirmadas: confs }, ano);
    const comprado = a.inicio <= `${ano}-12-31`;
    const emUso = comprado && !(a.abate_data && a.abate_data < `${ano}-01-01`) && (base.valor - acumulada > 0.01 || doAno > 0);
    return { a, base, confs, estimada, doAno, acumulada, liquido: Math.max(base.valor - acumulada, 0), comprado, emUso };
  }).filter((x) => x.comprado);
  const ver = sp.ver === 'todos' ? 'todos' : 'uso';
  const visiveis = lista.filter((x) => ver === 'todos' || x.emUso);
  const totais = visiveis.reduce((t, x) => ({ valor: t.valor + x.base.valor, ano: t.ano + x.doAno, liq: t.liq + x.liquido }), { valor: 0, ano: 0, liq: 0 });
  const provisorios = lista.filter((x) => x.a.provisorio && x.emUso).length;
  const vendidos = lista.filter((x) => x.a.abate_data?.startsWith(String(ano)));

  // comparação com a contabilidade: cada documento contra a app até ao mês a que o documento se refere
  const meses = [...new Set((docs ?? []).filter((d) => Object.keys(d.valores ?? {}).length).map((d) => (d.data_documento && String(d.data_documento).startsWith(String(ano)) ? Number(String(d.data_documento).slice(5, 7)) : 12)))];
  const porMes = new Map<number, typeof ex>(await Promise.all(meses.map(async (m) => [m, m === 12 ? ex : await carregarExercicio(sb, ano, m)] as [number, typeof ex])));
  const valorApp = (e: typeof ex): Record<string, number> => ({
    vendas_servicos: e.faturado, subsidios: e.outrosProveitos, gastos_pessoal: e.pessoal, fse: e.fixas - e.pessoal + e.gerais + e.projetos + e.socios,
    amortizacoes: e.amortizacoes, resultado_antes_impostos: e.resultado, irc: e.irc.total, resultado_liquido: e.liquido, investimento: e.investimento.total,
  });
  const MESES_N = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const linhasComp = (docs ?? []).flatMap((d) => {
    const m = d.data_documento && String(d.data_documento).startsWith(String(ano)) ? Number(String(d.data_documento).slice(5, 7)) : 12;
    const app = valorApp(porMes.get(m) ?? ex);
    return Object.entries((d.valores ?? {}) as Record<string, number>).filter(([k]) => k in app).map(([k, v]) => ({ k, contab: Number(v), app: app[k], doc: `${CAMPOS_DOC[d.tipo]?.nome ?? d.tipo} · até ${m === 12 ? 'dezembro' : MESES_N[m - 1]}`, id: `${d.id}-${k}` }));
  });

  return (
    <>
      <div className="cab">
        <div><div className="small"><Link href={`/exercicio?ano=${ano}`}>← Exercício {ano}</Link></div><h1>Ativos e contabilidade {ano}</h1>
          <div className="muted">Equipamento da Casota, amortizações e os documentos oficiais da contabilidade para comparar com a gestão.</div></div>
        <div className="chips">{[ano - 1, ano, ano + 1].map((a) => <Link key={a} className={`chip ${a === ano ? 'on' : ''}`} href={`/exercicio/ativos?ano=${a}`}>{a}</Link>)}</div>
      </div>

      <div className="stats">
        <div className="card stat"><span className="muted small">Valor dos bens</span><b className="n">{eur(totais.valor)}</b><span className="small muted">{visiveis.length} {ver === 'uso' ? 'em uso' : 'no total'}</span></div>
        <div className="card stat"><span className="muted small">Amortização {ano}</span><b className="n">{eur(totais.ano)}</b><span className="small muted">no Exercício: {eur(ex.amortizacoes)}</span></div>
        <div className="card stat"><span className="muted small">Valor líquido no fim de {ano}</span><b className="n">{eur(totais.liq)}</b><span className="small muted">o que falta amortizar</span></div>
        <div className="card stat"><span className="muted small">Por confirmar</span><b className={`n ${provisorios ? 'alerta' : ''}`}>{provisorios}</b><span className="small muted">ativos provisórios</span></div>
      </div>

      {semAtivo.length > 0 && (
        <div className="card" style={{ marginBottom: 16 }}>
          <h2 style={{ marginTop: 0 }}>Investimentos nas despesas sem ativo</h2>
          <p className="small muted" style={{ marginTop: 0 }}>Contam já como provisórios no Exercício (vida útil da despesa). Criar o ativo permite pôr a categoria, a vida útil certa e confirmá-lo.</p>
          <table className="small"><tbody>
            {semAtivo.map((d) => (
              <tr key={d.id}><td>{d.descricao}<div className="muted">{d.id} · {dt(d.data)}{d.fornecedor_texto ? ` · ${d.fornecedor_texto}` : ''}{d.tipo === 'suportado_por_socio' ? ' · pago por sócio' : ''}</div></td>
                <td className="r n">{eur(num(d.custo_liquido))}</td>
                <td className="r"><NovoAtivo hoje={hoje} despesas={opcoesDespesa} prefill={{ rotulo: 'Criar ativo', descricao: d.descricao ?? '', inicio: d.data, valor: String(num(d.custo_liquido)).replace('.', ','), vida: String(num(d.anos_amortizacao) || 3), socio: d.tipo === 'suportado_por_socio', despesaId: d.id }} /></td></tr>
            ))}
          </tbody></table>
        </div>
      )}

      <div className="card tabela" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <div className="chips">
            <Link className={`chip ${ver === 'uso' ? 'on' : ''}`} href={`/exercicio/ativos?ano=${ano}`}>Em uso em {ano}</Link>
            <Link className={`chip ${ver === 'todos' ? 'on' : ''}`} href={`/exercicio/ativos?ano=${ano}&ver=todos`}>Todos (incluindo amortizados e vendidos)</Link>
          </div>
          <NovoAtivo hoje={hoje} despesas={opcoesDespesa} />
        </div>
        <table className="small" style={{ marginTop: 10 }}>
          <thead><tr><th>Bem</th><th>Compra</th><th className="r">Valor</th><th className="r">Amortização {ano}</th><th className="r">Valor líquido</th><th /></tr></thead>
          <tbody>
            {visiveis.map(({ a, base, confs, estimada, doAno, liquido }) => (
              <tr key={a.id}>
                <td><b>{a.descricao}</b>{a.provisorio && <span className="tag warn" style={{ marginLeft: 6 }}>provisório</span>}{a.abate_data && <span className="tag" style={{ marginLeft: 6 }}>{num(a.abate_valor) > 0 ? 'vendido' : 'abatido'} {dt(a.abate_data)}</span>}
                  <div className="muted">{a.id}{a.categoria ? ` · ${a.categoria}` : ''}{a.despesa_id ? ` · despesa ${a.despesa_id}` : ''}{a.notas ? ` · ${a.notas}` : ''}</div></td>
                <td className="n" style={{ whiteSpace: 'nowrap' }}>{dt(a.inicio)}<div className="muted">{anos(base.vida)} · {a.suportado_por_socio ? 'sócio' : 'Casota'}</div></td>
                <td className="r n">{eur(base.valor)}</td>
                <td className="r n">{eur(doAno)}{confs[ano] != null && <div className="ok">da contabilidade{Math.abs(confs[ano] - estimada) > 0.01 ? ` (app: ${eur(estimada)})` : ''}</div>}</td>
                <td className="r n">{eur(liquido)}</td>
                <td className="r" style={{ maxWidth: 260 }}><AcoesAtivo ano={ano} hoje={hoje} despesas={opcoesDespesa} a={{ id: a.id, descricao: a.descricao, categoria: a.categoria ?? '', inicio: a.inicio, valor: String(base.valor).replace('.', ','), vida: String(base.vida).replace('.', ','),
                  socio: a.suportado_por_socio, provisorio: !!a.provisorio, despesaId: a.despesa_id ?? '', notas: a.notas ?? '', abate: a.abate_data, abateValor: a.abate_valor == null ? null : num(a.abate_valor), confirmada: confs[ano] ?? null, estimada }} /></td>
              </tr>
            ))}
            {!visiveis.length && <tr><td colSpan={6} className="muted">Sem ativos.</td></tr>}
          </tbody>
        </table>
        {vendidos.length > 0 && <p className="small muted" style={{ marginBottom: 0 }}>Vendidos ou abatidos em {ano}: {vendidos.map((x) => `${x.a.descricao} (venda ${eur(num(x.a.abate_valor))}, valor líquido ${eur(x.liquido)} → ${num(x.a.abate_valor) - x.liquido >= 0 ? 'mais' : 'menos'}-valia ${eur(Math.abs(num(x.a.abate_valor) - x.liquido))})`).join('; ')}.</p>}
      </div>

      <div className="grid g2" style={{ alignItems: 'start' }}>
        <section className="card tabela">
          <h2>Comparação com a contabilidade · {ano}</h2>
          {linhasComp.length ? (
            <table className="small">
              <thead><tr><th /><th className="r">Gestão (app)</th><th className="r">Contabilidade</th><th className="r">Diferença</th></tr></thead>
              <tbody>{linhasComp.map((x) => { const d = x.app - x.contab; const rel = x.contab ? Math.abs(d / x.contab) : 0; return (
                <tr key={x.id}><td>{NOME_VALOR[x.k] ?? x.k}<div className="muted">{x.doc}</div></td><td className="r n">{eur(x.app)}</td><td className="r n">{eur(x.contab)}</td>
                  <td className={`r n ${rel > 0.1 && Math.abs(d) > 500 ? 'alerta' : 'muted'}`}>{d > 0 ? '+' : ''}{eur(d)}{x.contab ? <div className="muted">{Math.round(rel * 100)}%</div> : null}</td></tr>); })}</tbody>
            </table>
          ) : <p className="muted small" style={{ margin: 0 }}>Ainda não há documentos com valores para {ano}. Carrega a demonstração de resultados, o balancete ou o mapa de amortizações e copia os valores principais.</p>}
          <p className="small muted" style={{ marginBottom: 0 }}>Não é para bater ao euro: a gestão conta o pessoal pelas fixas, os pagamentos de sócios e as amortizações provisórias de outra forma. Cada documento compara-se com a app até ao mês da sua data (um balancete de outubro, com a data 31/10). A laranja ficam as diferenças acima de 10% e de 500 €, que vale a pena perceber. Os fornecimentos e serviços externos da app juntam a estrutura e todas as despesas.</p>
        </section>

        <section className="card tabela">
          <h2>Documentos da contabilidade · {ano}</h2>
          <table className="small"><tbody>
            {(docs ?? []).map((d) => (
              <tr key={d.id}><td><b>{CAMPOS_DOC[d.tipo]?.nome ?? d.tipo}</b>{d.data_documento && <span className="muted"> · {dt(d.data_documento)}</span>}
                <div className="muted">{d.nome_ficheiro ?? 'sem ficheiro'}{d.notas ? ` · ${d.notas}` : ''}</div>
                {Object.keys(d.valores ?? {}).length > 0 && <div className="muted">{Object.entries(d.valores as Record<string, number>).map(([k, v]) => `${NOME_VALOR[k] ?? k}: ${eur(Number(v))}`).join(' · ')}</div>}</td>
                <td className="r"><AcoesDocumento id={d.id} temFicheiro={!!d.caminho} /></td></tr>
            ))}
            {!(docs ?? []).length && <tr><td className="muted">Nenhum documento de {ano}.</td></tr>}
          </tbody></table>
          <div style={{ marginTop: 10 }}><NovoDocumento ano={ano} hoje={hoje} /></div>
        </section>
      </div>
    </>
  );
}
