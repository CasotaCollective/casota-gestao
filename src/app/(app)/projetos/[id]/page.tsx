import { Fragment } from 'react';
import Link from 'next/link';
import { sessao, eSocio } from '@/lib/sessao';
import { eur, h, num } from '@/lib/formato';
import { curta } from '@/lib/datas';
import { orcados, numeros, resultado, ESTADO_PROJ } from '@/lib/projetos';
import { redirect } from 'next/navigation';
import { SeccoesProducao, SECS_PRODUCAO } from '../../producao/[id]/Seccoes';
import { CorProjeto } from './CorProjeto';
import { Gestor, FecharProjeto, EstadoProjeto } from './Gestao';
import { OferecerHoras } from './Oferecer';
import { hojeLisboa } from '@/lib/datas';

const FASES = ['Pré-produção', 'Produção', 'Pós-produção'];
const hn = (x: number) => new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 2 }).format(x);
const pct = (x: number | null) => (x === null ? '—' : `${Math.round(x * 100)}%`);
const dif = (real: number, prev: number | null, inverso = false) => {
  if (prev === null || prev === undefined) return <span className="muted">—</span>;
  const d = real - prev; if (Math.abs(d) < 0.005) return <span className="muted">igual</span>;
  const mau = inverso ? d < 0 : d > 0;
  return <span className={mau ? 'alerta' : 'ok'}>{d > 0 ? '+' : '−'}{eur(Math.abs(d)).replace('€', '').trim()}</span>;
};

export default async function FichaProjeto({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sec?: string }> }) {
  const id = decodeURIComponent((await params).id);
  const sec = (await searchParams).sec ?? 'numeros';
  const { sb, pessoa } = await sessao();
  if (!eSocio(pessoa)) {
    if (pessoa && ['colaboradora', 'producao'].includes(pessoa.perfil)) redirect(`/producao/${encodeURIComponent(id)}${sec !== 'numeros' ? `?sec=${sec}` : ''}`);
    return <div className="card"><p className="muted">A ficha de projeto só está disponível para os sócios.</p></div>;
  }
  const base = `/projetos/${encodeURIComponent(id)}`;
  if (sec !== 'numeros') {
    const [{ data: p }, { data: equipa }] = await Promise.all([
      sb.from('projeto').select(CAMPOS_CAB).eq('id', id).maybeSingle(), pessoasAtivas(sb)]);
    if (!p) return <div className="card"><h1>Projeto não encontrado</h1><p className="muted">{id}</p><Link href="/projetos">Voltar aos projetos</Link></div>;
    return <>{cabecalho(p as unknown as Cab, null, base, sec, [], equipa ?? [], [])}<SeccoesProducao sb={sb} id={id} sec={sec} base={base} /></>;
  }
  const [{ data: p }, { data: equipa }, orc, nums, { data: hp }, { data: ofertas }, { data: desp }, { data: fats }, { data: outros }, { data: orcs }, { data: permutas }] = await Promise.all([
    sb.from('projeto').select(`${CAMPOS_CAB}, exercicio_origem, tipo`).eq('id', id).maybeSingle(), pessoasAtivas(sb),
    orcados(sb, id), numeros(sb, id),
    sb.rpc('horas_projeto', { p_projeto: id }),
    sb.from('horas_oferecidas').select('id, horas, motivo, data, pessoa:pessoa!horas_oferecidas_pessoa_id_fkey(nome)').eq('projeto_id', id),
    sb.from('despesa').select('id, data, descricao, fornecedor_texto, custo_liquido, categoria, subcategoria, tipo, tratamento, por_rever, compensa_projeto_id, destino:projeto!despesa_compensa_projeto_id_fkey(nome)').eq('projeto_id', id).order('data', { ascending: false }),
    sb.from('fatura_projeto').select('valor, fatura(id, data, cliente_nome, descricao, base, anulada)').eq('projeto_id', id),
    sb.from('outro_proveito').select('data, entidade, descricao, valor').eq('projeto_id', id),
    sb.from('orcamento').select('id, orcamento_versao(id, opcao, versao, estado)').eq('projeto_id', id),
    sb.from('despesa').select('id, descricao, custo_liquido, origem:projeto!despesa_projeto_id_fkey(nome)').eq('compensa_projeto_id', id),
  ]);
  if (!p) return <div className="card"><h1>Projeto não encontrado</h1><p className="muted">{id}</p><Link href="/projetos">Voltar aos projetos</Link></div>;
  const o = orc.get(id), n = nums.get(id), r = resultado(o, n);

  // horas por pessoa e fase
  const pessoas = new Map<string, { nome: string; fases: number[]; outras: number; horas: number; custo: number }>();
  const porFase = [0, 0, 0, 0];
  for (const x of (hp ?? []) as { pessoa_id: string; nome: string; fase: string; horas: number; custo: number }[]) {
    const a = pessoas.get(x.pessoa_id) ?? { nome: x.nome, fases: [0, 0, 0], outras: 0, horas: 0, custo: 0 };
    const i = FASES.indexOf(x.fase); const hh = num(x.horas);
    if (i >= 0) { a.fases[i] += hh; porFase[i] += hh; } else { a.outras += hh; porFase[3] += hh; }
    a.horas += hh; a.custo += num(x.custo); pessoas.set(x.pessoa_id, a);
  }
  const listaPessoas = [...pessoas.values()].sort((a, b) => b.horas - a.horas);
  const faturas = (fats ?? []).map((f) => ({ valor: num(f.valor), f: (Array.isArray(f.fatura) ? f.fatura[0] : f.fatura) as { id: string; data: string; cliente_nome: string; descricao: string; base: number; anulada: boolean } }))
    .filter((x) => x.f && !x.f.anulada).sort((a, b) => b.f.data.localeCompare(a.f.data));
  const despesas = (desp ?? []).filter((d) => d.tratamento === 'corrente');
  const cat = new Map<string, number>();
  for (const d of despesas) if (!d.por_rever) { const k = [d.categoria || 'Sem categoria', d.subcategoria].filter(Boolean).join(' · '); cat.set(k, (cat.get(k) ?? 0) + num(d.custo_liquido)); }
  const porCat = [...cat.entries()].sort((a, b) => b[1] - a[1]);
  const invest = (desp ?? []).filter((d) => d.tratamento === 'investimento');
  const versoes = (orcs ?? []).flatMap((x) => ((x.orcamento_versao ?? []) as { id: string; opcao: string; versao: number; estado: string }[]).map((v) => ({ ...v, orcamento: x.id })));
  const horasPrev = o?.horas ?? null;
  const usoHoras = horasPrev ? (n?.horas ?? 0) / horasPrev : null;

  return (
    <>
      {cabecalho(p as unknown as Cab, n?.primeira ? `horas de ${curta(n.primeira)} a ${curta(n.ultima!)}` : null, base, sec, [
        <Link key="h" className="chip" href={`/horas/analise?ver=projetos&projeto=${encodeURIComponent(id)}&ano=${(n?.primeira ?? String(p.exercicio_origem)).slice(0, 4)}`}>Horas</Link>,
        <Link key="d" className="chip" href={`/despesas?projeto=${encodeURIComponent(id)}&ano=${p.exercicio_origem}`}>Despesas</Link>,
        versoes[0] ? <Link key="o" className="chip" href={`/orcamentos/${encodeURIComponent(versoes[0].orcamento)}`}>Orçamento</Link> : null,
      ], equipa ?? [], [
        r.porFaturar > 0.01 ? `Falta faturar ${eur(r.porFaturar)}.` : '',
        (n?.faturado ?? 0) - (n?.recebido ?? 0) > 0.01 ? `Falta receber ${eur((n?.faturado ?? 0) - (n?.recebido ?? 0))} (o fecho não muda isto: continua em «por receber»).` : '',
      ].filter(Boolean))}
      <div className="stats">
        <div className="card stat"><span className="muted small">Adjudicado</span><b className="n">{o?.venda != null ? eur(o.venda) : '—'}</b>
          <span className="small muted">{o?.fonte === 'app' ? `${o.versoes.map((v) => v.id).join(', ')}` : o?.fonte === 'excel' ? 'previsto no Excel de 2026' : 'sem orçamento adjudicado'}</span></div>
        <div className="card stat"><span className="muted small">Faturado</span><b className="n">{eur(n?.faturado ?? 0)}</b><span className={`small ${r.porFaturar > 0.01 ? 'alerta' : 'muted'}`}>{r.porFaturar > 0.01 ? `falta faturar ${eur(r.porFaturar)}` : 'tudo faturado'}</span></div>
        <div className="card stat"><span className="muted small">Recebido</span><b className="n">{eur(n?.recebido ?? 0)}</b><span className={`small ${(n?.faturado ?? 0) - (n?.recebido ?? 0) > 0.01 ? 'alerta' : 'muted'}`}>{(n?.faturado ?? 0) - (n?.recebido ?? 0) > 0.01 ? `por receber ${eur((n?.faturado ?? 0) - (n?.recebido ?? 0))}` : 'nada por receber'}</span></div>
        <div className="card stat"><span className="muted small">Resultado após horas</span><b className={`n ${r.resultado < 0 ? 'erro' : 'ok'}`}>{eur(r.resultado)}</b><span className="small muted">margem {pct(r.margem)}{o?.margem != null ? ` · prevista ${eur(o.margem)}` : ''}</span></div>
      </div>

      <div className="grid g2" style={{ alignItems: 'start' }}>
        <section className="card tabela">
          <h2>Previsto e real</h2>
          <table>
            <thead><tr><th /><th className="r">Previsto</th><th className="r">Real</th><th className="r">Diferença</th></tr></thead>
            <tbody>
              <tr><td>Receita</td><td className="r n">{o?.venda != null ? eur(o.venda) : '—'}</td><td className="r n">{eur(n?.faturado ?? 0)}<div className="small muted">faturado</div></td><td className="r n">{dif(n?.faturado ?? 0, o?.venda ?? null, true)}</td></tr>
              {(n?.em_especie ?? 0) > 0 && <tr><td>Receita vinda de outro projeto<div className="small muted">despesa não paga que ficou para este projeto: {(permutas ?? []).map((x) => `${x.descricao} (${((Array.isArray(x.origem) ? x.origem[0] : x.origem) as { nome: string } | null)?.nome ?? ''})`).join('; ')}</div></td><td /><td className="r n">{eur(n!.em_especie)}</td><td /></tr>}
              <tr><td>Horas{(n?.horas_oferecidas ?? 0) > 0 && <div className="small muted">das quais {h(n!.horas_oferecidas)} oferecidas</div>}</td><td className="r n">{horasPrev !== null ? h(horasPrev) : '—'}</td><td className="r n">{h(n?.horas ?? 0)}</td>
                <td className="r n">{horasPrev !== null ? <span className={(n?.horas ?? 0) > horasPrev ? 'alerta' : 'ok'}>{(n?.horas ?? 0) > horasPrev ? '+' : '−'}{h(Math.abs((n?.horas ?? 0) - horasPrev))}</span> : '—'}</td></tr>
              {FASES.map((f, i) => (
                <tr key={f} className="small"><td style={{ paddingLeft: 18 }} className="muted">{f}</td><td className="r n muted">{o?.horasPorFase[i] != null ? h(o.horasPorFase[i]!) : '—'}</td><td className="r n muted">{h(porFase[i])}</td>
                  <td className="r n">{o?.horasPorFase[i] != null ? <span className={porFase[i] > o.horasPorFase[i]! ? 'alerta' : 'muted'}>{porFase[i] > o.horasPorFase[i]! ? '+' : '−'}{h(Math.abs(porFase[i] - o.horasPorFase[i]!))}</span> : ''}</td></tr>
              ))}
              {porFase[3] > 0 && <tr className="small"><td style={{ paddingLeft: 18 }} className="muted">Sem fase</td><td /><td className="r n muted">{h(porFase[3])}</td><td /></tr>}
              <tr><td>Custo das horas</td><td className="r n">{o?.custoInterno != null ? eur(o.custoInterno) : '—'}</td><td className="r n">{eur(n?.custo_horas ?? 0)}</td><td className="r n">{dif(n?.custo_horas ?? 0, o?.custoInterno ?? null)}</td></tr>
              <tr><td>Custos externos e despesas</td><td className="r n">{o?.custosExternos != null ? eur(o.custosExternos) : '—'}</td><td className="r n">{eur(n?.despesas ?? 0)}</td><td className="r n">{dif(n?.despesas ?? 0, o?.custosExternos ?? null)}</td></tr>
              <tr style={{ fontWeight: 700 }}><td>Resultado</td><td className="r n">{o?.margem != null ? eur(o.margem) : '—'}</td><td className={`r n ${r.resultado < 0 ? 'erro' : ''}`}>{eur(r.resultado)}</td><td className="r n">{dif(r.resultado, o?.margem ?? null, true)}</td></tr>
            </tbody>
          </table>
          {usoHoras !== null && <div style={{ marginTop: 12 }}><div className="small muted" style={{ marginBottom: 4 }}>Horas gastas: {Math.round(usoHoras * 100)}% das previstas</div><div className={`barra ${usoHoras > 1 ? 'mais' : 'ok'}`}><i style={{ width: `${Math.min(usoHoras, 1) * 100}%` }} /></div></div>}
          <p className="small muted" style={{ marginBottom: 0 }}>O resultado real usa o adjudicado como receita{o?.venda == null ? ' (sem orçamento, usa o faturado)' : ''}. O custo das horas usa o custo/hora de cada pessoa em cada dia (Configuração).</p>
        </section>

        <section className="card tabela">
          <h2>Horas por pessoa</h2>
          <table className="small">
            <thead><tr><th>Pessoa</th>{FASES.map((f) => <th key={f} className="r">{f.replace('-produção', '')}</th>)}{porFase[3] > 0 && <th className="r">Sem fase</th>}<th className="r">Total h</th><th className="r">Custo</th></tr></thead>
            <tbody>
              {listaPessoas.map((x) => <tr key={x.nome} style={{ whiteSpace: 'nowrap' }}><td>{x.nome}</td>{x.fases.map((v, i) => <td key={i} className="r n">{v ? hn(v) : ''}</td>)}{porFase[3] > 0 && <td className="r n">{x.outras ? hn(x.outras) : ''}</td>}<td className="r n"><b>{hn(x.horas)}</b></td><td className="r n">{eur(x.custo)}</td></tr>)}
              {!listaPessoas.length && <tr><td colSpan={6} className="muted">Ainda não há horas registadas.</td></tr>}
            </tbody>
          </table>
          <div style={{ marginTop: 10 }}><OferecerHoras projetoId={id} pessoas={(equipa ?? []) as { id: string; nome: string }[]} hoje={hojeLisboa()} /></div>
          {(ofertas ?? []).length > 0 && (
            <div style={{ marginTop: 12 }} className="small">
              <b>Horas oferecidas ao projeto:</b> {h(n?.horas_oferecidas ?? 0)} (descontam no banco de horas de quem ofereceu; continuam a contar como custo do projeto)
              <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{(ofertas ?? []).map((x) => <li key={x.id}>{((Array.isArray(x.pessoa) ? x.pessoa[0] : x.pessoa) as { nome: string } | null)?.nome ?? '—'}: {h(num(x.horas))}{x.motivo ? ` · ${x.motivo}` : ''}</li>)}</ul>
            </div>
          )}
        </section>
      </div>

      <div className="grid g2" style={{ alignItems: 'start', marginTop: 16 }}>
        <section className="card tabela">
          <h2>Despesas <span className="muted small" style={{ fontWeight: 400 }}>{eur(n?.despesas ?? 0)} · {despesas.length}</span></h2>
          {porCat.length > 0 && (
            <div className="orc-res small" style={{ marginBottom: 12 }}>
              {porCat.map(([k, v]) => <Fragment key={k}><span>{k}</span><b className="n">{eur(v)}</b></Fragment>)}
            </div>
          )}
          <table className="small">
            <tbody>
              {despesas.slice(0, 15).map((d) => <tr key={d.id} style={d.por_rever ? { opacity: 0.55 } : undefined}><td className="n muted">{curta(d.data)}</td><td>{d.descricao}<div className="muted">{[d.fornecedor_texto, d.categoria].filter(Boolean).join(' · ')}{d.por_rever ? ' · por rever (não conta)' : ''}{d.compensa_projeto_id ? ` · não paga: o valor ficou na Casota para ${((Array.isArray(d.destino) ? d.destino[0] : d.destino) as { nome: string } | null)?.nome ?? d.compensa_projeto_id}` : ''}</div></td><td className="r n">{eur(num(d.custo_liquido))}</td></tr>)}
              {!despesas.length && <tr><td className="muted">Sem despesas.</td></tr>}
            </tbody>
          </table>
          {despesas.length > 15 && <p className="small" style={{ marginBottom: 0 }}><Link href={`/despesas?projeto=${encodeURIComponent(id)}&ano=${p.exercicio_origem}`}>Ver as {despesas.length} despesas</Link></p>}
          {invest.length > 0 && <p className="small muted" style={{ marginBottom: 0 }}>{invest.length} {invest.length === 1 ? 'investimento lançado' : 'investimentos lançados'} neste projeto ({eur(invest.reduce((a, d) => a + num(d.custo_liquido), 0))}): não entram no projeto, amortizam no Exercício.</p>}
        </section>

        <section className="card tabela">
          <h2>Faturas <span className="muted small" style={{ fontWeight: 400 }}>{eur(n?.faturado ?? 0)}</span></h2>
          <table className="small">
            <tbody>
              {faturas.map(({ f, valor }) => <tr key={f.id}><td className="n"><b>{f.id}</b><div className="muted">{curta(f.data)}</div></td><td>{f.cliente_nome}<div className="muted">{(f.descricao ?? '').slice(0, 90)}</div></td><td className="r n">{eur(valor)}{Math.abs(valor - num(f.base)) > 0.01 && <div className="muted">de {eur(num(f.base))}</div>}</td></tr>)}
              {!faturas.length && <tr><td className="muted">Ainda não há faturas atribuídas a este projeto (na <Link href="/faturacao">Faturação</Link>).</td></tr>}
            </tbody>
          </table>
          {(outros ?? []).length > 0 && <p className="small muted" style={{ marginBottom: 0 }}>Apoio associado (já contado nos outros proveitos do Exercício, não soma aqui): {(outros ?? []).map((x) => `${x.descricao}${x.entidade ? ` (${x.entidade})` : ''} ${eur(num(x.valor))}`).join('; ')}.</p>}
        </section>
      </div>
    </>
  );
}

const CAMPOS_CAB = 'id, nome, estado, cor, drive_url, gestor_id, fechado_em, fechado_nota, cliente(nome), fechou:pessoa!projeto_fechado_por_fkey(nome)';
const pessoasAtivas = (sb: Awaited<ReturnType<typeof sessao>>['sb']) => sb.from('pessoa').select('id, nome').eq('ativo', true).in('perfil', ['socio', 'colaboradora', 'producao']).order('nome');
type Cab = { id: string; nome: string; estado: string; cor?: string | null; drive_url?: string | null; cliente?: unknown; gestor_id?: string | null; fechado_em?: string | null; fechado_nota?: string | null; fechou?: unknown };
/** Cabeçalho da ficha: nome, estado, cor, gestor, fecho e separadores (Números + produção). */
function cabecalho(p: Cab, info: string | null, base: string, sec: string, extra: React.ReactNode[] = [], equipa: { id: string; nome: string }[] = [], avisosFecho: string[] = []) {
  const fechou = ((Array.isArray(p.fechou) ? p.fechou[0] : p.fechou) as { nome: string } | null)?.nome ?? null;
  const est = ESTADO_PROJ[p.estado] ?? { nome: p.estado, cls: '' };
  const cliente = (Array.isArray(p.cliente) ? p.cliente[0] : p.cliente) as { nome: string } | null;
  return (
    <>
      <div className="cab">
        <div>
          <div className="small"><Link href="/projetos">← Projetos</Link></div>
          <h1><CorProjeto id={p.id} cor={p.cor ?? null} />{p.nome} <span className={`tag ${est.cls}`} style={{ verticalAlign: 'middle' }}>{est.nome}</span></h1>
          <div className="muted small">{[p.id, cliente?.nome, info].filter(Boolean).join(' · ')}</div>
        </div>
        <div className="chips">
          {extra}
          {p.drive_url && <a className="chip" href={p.drive_url} target="_blank" rel="noreferrer">Pasta no Drive</a>}
        </div>
      </div>
      <div className="gestao-proj">
        {!p.fechado_em && <EstadoProjeto id={p.id} estado={p.estado} />}
        <Gestor id={p.id} gestor={p.gestor_id ?? null} pessoas={equipa} editavel />
        <FecharProjeto id={p.id} fechado={p.fechado_em ?? null} quem={fechou} nota={p.fechado_nota ?? null} pode avisos={avisosFecho} />
      </div>
      <div className="chips separadores">
        <Link className={`chip ${sec === 'numeros' ? 'on' : ''}`} href={base}>Números</Link>
        <span className="sep-v" aria-hidden />
        {SECS_PRODUCAO.map(([k, t]) => <Link key={k} className={`chip ${sec === k ? 'on' : ''}`} href={`${base}?sec=${k}`}>{t}</Link>)}
      </div>
    </>
  );
}
