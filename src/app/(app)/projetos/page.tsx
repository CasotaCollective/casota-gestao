import Link from 'next/link';
import { sessao, eSocio } from '@/lib/sessao';
import { hojeLisboa } from '@/lib/datas';
import { eur, h } from '@/lib/formato';
import { palavras, normalizar } from '@/lib/pesquisa';
import { orcados, numeros, resultado, ESTADO_PROJ } from '@/lib/projetos';
import { ProjetosEquipa } from './Equipa';

const pct = (x: number | null) => (x === null ? '' : `${Math.round(x * 100)}%`);
type SP = Promise<{ ano?: string; q?: string; ordem?: string; estado?: string }>;

export default async function Projetos({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { sb, pessoa } = await sessao();
  if (!eSocio(pessoa)) {
    if (pessoa && ['colaboradora', 'producao'].includes(pessoa.perfil)) return <ProjetosEquipa sb={sb} sp={sp} />;
    return <div className="card"><p className="muted">Os números dos projetos só estão disponíveis para os sócios.</p></div>;
  }
  const anoAtual = Number(hojeLisboa().slice(0, 4));
  const ano = sp.ano === 'todos' ? null : Number(sp.ano) || anoAtual;
  const [{ data: projs }, orc, nums] = await Promise.all([
    sb.from('projeto').select('id, nome, estado, exercicio_origem, cor, fechado_em, cliente(nome), gestor:pessoa!projeto_gestor_id_fkey(nome)').order('nome'),
    orcados(sb), numeros(sb),
  ]);
  const ps = palavras(sp.q ?? '');
  const linhas = (projs ?? [])
    // um projeto aparece no ano em que nasceu, nos anos em que tem horas e, enquanto não estiver fechado nem concluído, nos anos seguintes (transita)
    .filter((p) => ano === null || p.exercicio_origem === ano || (nums.get(p.id)?.ultima ?? '').startsWith(String(ano))
      || (p.exercicio_origem < ano && !p.fechado_em && ['adjudicado', 'em_producao', 'em_orcamento'].includes(p.estado)))
    .filter((p) => sp.estado !== 'curso' || ((p.estado === 'adjudicado' || p.estado === 'em_producao') && !p.fechado_em))
    .filter((p) => ps.every((w) => normalizar(`${p.nome} ${p.id}`).includes(w)))
    .map((p) => { const o = orc.get(p.id), n = nums.get(p.id); return { p, o, n, r: resultado(o, n) }; })
    .filter((x) => x.o || (x.n && (x.n.horas || x.n.despesas || x.n.faturado)) || ps.length);
  const ordem = sp.ordem ?? 'resultado';
  linhas.sort((a, b) => ordem === 'nome' ? a.p.nome.localeCompare(b.p.nome, 'pt') : ordem === 'horas' ? (b.n?.horas ?? 0) - (a.n?.horas ?? 0) : a.r.resultado - b.r.resultado);
  const tot = linhas.reduce((t, x) => ({ venda: t.venda + (x.o?.venda ?? 0), fat: t.fat + (x.n?.faturado ?? 0), rec: t.rec + (x.n?.recebido ?? 0), horas: t.horas + (x.n?.horas ?? 0),
    ch: t.ch + (x.n?.custo_horas ?? 0), desp: t.desp + (x.n?.despesas ?? 0), res: t.res + x.r.resultado }), { venda: 0, fat: 0, rec: 0, horas: 0, ch: 0, desp: 0, res: 0 });
  const link = (o: Record<string, string | undefined>) => `/projetos?${new URLSearchParams(Object.entries({ ano: sp.ano, q: sp.q, ordem: sp.ordem, estado: sp.estado, ...o }).filter(([, v]) => v) as [string, string][])}`;
  const negativos = linhas.filter((x) => x.r.resultado < 0).length;

  return (
    <>
      <div className="cab">
        <div><h1>Projetos</h1><div className="muted">Orçado comparado com o real: horas (ao custo/hora de cada pessoa), despesas, faturado e recebido. Valores sem IVA.</div></div>
        <div className="chips">
          {[anoAtual - 1, anoAtual, anoAtual + 1].map((a) => <Link key={a} className={`chip ${ano === a ? 'on' : ''}`} href={link({ ano: String(a) })}>{a}</Link>)}
          <Link className={`chip ${ano === null ? 'on' : ''}`} href={link({ ano: 'todos' })}>Todos</Link>
          <Link className={`chip ${sp.estado === 'curso' ? 'on' : ''}`} href={link({ estado: sp.estado === 'curso' ? undefined : 'curso' })}>Só em curso</Link>
          <a className="btn sm" href={`/api/exportar/projetos?ano=${sp.ano ?? anoAtual}`}>Exportar Excel</a>
        </div>
      </div>
      <div className="stats">
        <div className="card stat"><span className="muted small">Adjudicado</span><b className="n">{eur(tot.venda)}</b><span className="small muted">{linhas.length} projetos</span></div>
        <div className="card stat"><span className="muted small">Faturado</span><b className="n">{eur(tot.fat)}</b><span className="small muted">recebido {eur(tot.rec)}</span></div>
        <div className="card stat"><span className="muted small">Horas</span><b className="n">{h(tot.horas)}</b><span className="small muted">custo {eur(tot.ch)}</span></div>
        <div className="card stat"><span className="muted small">Resultado após horas</span><b className={`n ${tot.res < 0 ? 'erro' : ''}`}>{eur(tot.res)}</b><span className="small muted">{negativos ? `${negativos} com resultado negativo` : 'nenhum negativo'}</span></div>
      </div>
      <form className="card" style={{ display: 'flex', gap: 10, alignItems: 'end', flexWrap: 'wrap', marginBottom: 16 }}>
        {sp.ano && <input type="hidden" name="ano" value={sp.ano} />}{sp.estado && <input type="hidden" name="estado" value={sp.estado} />}
        <div className="campo" style={{ flex: 1, minWidth: 220 }}><span className="rot">Procurar</span><input name="q" defaultValue={sp.q ?? ''} placeholder="Nome ou ID do projeto" /></div>
        <div className="campo"><span className="rot">Ordenar</span>
          <select name="ordem" defaultValue={ordem}><option value="resultado">Pior resultado primeiro</option><option value="horas">Mais horas</option><option value="nome">Nome</option></select></div>
        <button className="btn">Ver</button>
      </form>
      <div className="card tabela">
        <table className="small">
          <thead><tr><th>Projeto</th><th className="r">Adjudicado</th><th className="r">Faturado</th><th className="r">Horas</th><th className="r">Custo horas</th><th className="r">Despesas</th><th className="r">Resultado</th></tr></thead>
          <tbody>
            {linhas.map(({ p, o, n, r }) => {
              const est = ESTADO_PROJ[p.estado] ?? { nome: p.estado, cls: '' };
              const prev = o?.horas ?? null; const excedido = prev && n ? n.horas > prev : false;
              return (
                <tr key={p.id} className={p.fechado_em ? 'fechado' : undefined}>
                  <td>{p.cor && <span className="ponto" style={{ background: p.cor }} />}<Link href={`/projetos/${encodeURIComponent(p.id)}`}><b>{p.nome}</b></Link> {p.fechado_em ? <span className="carimbo pequeno"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ marginRight: 5, verticalAlign: -1 }}><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>Fechado</span> : <span className={`tag ${est.cls}`}>{est.nome}</span>}
                    <div className="muted">{[p.id, ((Array.isArray(p.gestor) ? p.gestor[0] : p.gestor) as { nome: string } | null)?.nome ? `gestor: ${((Array.isArray(p.gestor) ? p.gestor[0] : p.gestor) as { nome: string }).nome}` : null, o?.fonte === 'excel' ? 'previsto do Excel' : null, p.exercicio_origem !== ano && ano !== null ? `vem de ${p.exercicio_origem}` : null].filter(Boolean).join(' · ')}</div></td>
                  <td className="r n">{o?.venda != null ? eur(o.venda) : <span className="muted">—</span>}</td>
                  <td className="r n">{eur(n?.faturado ?? 0)}{r.porFaturar > 0.01 && <div className="alerta">falta {eur(r.porFaturar)}</div>}</td>
                  <td className="r n">{h(n?.horas ?? 0)}{prev ? <div className={excedido ? 'alerta' : 'muted'}>de {h(prev)}</div> : null}</td>
                  <td className="r n">{eur(n?.custo_horas ?? 0)}</td>
                  <td className="r n">{eur(n?.despesas ?? 0)}</td>
                  <td className={`r n ${r.resultado < 0 ? 'erro' : ''}`}><b>{eur(r.resultado)}</b><div className="muted">{pct(r.margem)}</div></td>
                </tr>
              );
            })}
            {!linhas.length && <tr><td colSpan={7} className="muted">Nenhum projeto com números neste ano.</td></tr>}
          </tbody>
          {linhas.length > 1 && <tfoot><tr style={{ fontWeight: 700 }}><td>Total</td><td className="r n">{eur(tot.venda)}</td><td className="r n">{eur(tot.fat)}</td><td className="r n">{h(tot.horas)}</td><td className="r n">{eur(tot.ch)}</td><td className="r n">{eur(tot.desp)}</td><td className="r n">{eur(tot.res)}</td></tr></tfoot>}
        </table>
        <p className="small muted" style={{ marginBottom: 0 }}>Resultado = adjudicado (ou, sem orçamento, o faturado) − despesas do projeto − custo das horas. Não inclui despesas fixas nem amortizações. É uma análise por projeto: o custo das horas é o tempo da equipa a um custo/hora de referência, e o custo real do pessoal já está nas despesas fixas. Por isso os resultados negativos daqui não descontam no resultado do <Link href="/exercicio">Exercício</Link>.</p>
      </div>
    </>
  );
}
