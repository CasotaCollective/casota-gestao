import { despesasDuplicadas } from '@/lib/verificacao';
import { palavras } from '@/lib/pesquisa';
import Link from 'next/link';
import { sessao, eSocio } from '@/lib/sessao';
import { hojeLisboa, curta } from '@/lib/datas';
import { eur, num } from '@/lib/formato';
import { todos } from '@/lib/todos';
import { ScanToggle, MarcarPago, CopiarIban, DecidirInvestimento, NenhumaInvestimento } from './Acoes';

type SP = Promise<{ ano?: string; projeto?: string; mes?: string; tipo?: string; scan?: string; ok?: string; q?: string; categoria?: string; sub?: string; pendente?: string; dup?: string; alterada?: string; apagada?: string }>;
const um = <T,>(x: T | T[] | null | undefined): T | null => (Array.isArray(x) ? x[0] ?? null : x ?? null);
const TIPOS: Record<string, string> = { pago_pela_casota: 'Pago pela Casota', por_pagar: 'Por pagar', adiantamento: 'Adiantamento', suportado_por_socio: 'Pagamento de sócio' };
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

export default async function Despesas({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { sb, pessoa, verComo } = await sessao();
  if (!pessoa) return null;
  const socio = eSocio(pessoa);
  const comoColab = verComo && !socio;   // «ver como»: mostrar só o que essa pessoa pode ver (as regras da base de dados são as do sócio)
  const ano = Number(sp.ano) || Number(hojeLisboa().slice(0, 4));

  const busca = palavras(sp.q ?? '');
  const duplicadas = await despesasDuplicadas(sb);
  const dupIds = duplicadas.flat();
  const filtrar = () => { let q = sb.from('despesa')
    .select('id, data, descricao, fornecedor_texto, total, custo_liquido, categoria, subcategoria, compensa_projeto_id, tipo, tratamento, anos_amortizacao, projeto_id, scan_bizdocs, possivel_investimento, por_rever, reembolsado_em, pago_em, criado_por, projeto:projeto!despesa_projeto_id_fkey(nome), pago:pessoa!despesa_pago_por_pessoa_fkey(nome), externo:pessoa_externa(nome, iban)')
    .order('data', { ascending: false }).order('id', { ascending: false });
  // pendentes (adiantamentos por reembolsar, despesas por pagar): de todos os anos
  if (sp.dup === '1') q = q.in('id', dupIds.length ? dupIds : ['-']);
  else if (sp.pendente === '1') q = q.or('and(tipo.eq.adiantamento,reembolsado_em.is.null),and(tipo.eq.por_pagar,pago_em.is.null)');
  else q = q.gte('data', `${ano}-01-01`).lte('data', `${ano}-12-31`);
  if (sp.projeto === 'geral') q = q.is('projeto_id', null).neq('tipo', 'suportado_por_socio');
  else if (sp.projeto) q = q.eq('projeto_id', sp.projeto);
  if (comoColab) q = q.eq('tratamento', 'corrente');
  if (sp.tipo && TIPOS[sp.tipo]) q = q.eq('tipo', sp.tipo);
  for (const w of busca) q = q.ilike('pesquisa', `%${w}%`);
  if (sp.categoria) q = q.eq('categoria', sp.categoria);
  if (sp.sub) q = q.eq('subcategoria', sp.sub);
  if (sp.scan === 'pendente') q = q.eq('scan_bizdocs', false);
  if (sp.scan === 'investimento') q = q.eq('possivel_investimento', true);
  if (sp.mes && /^\d{2}$/.test(sp.mes)) q = q.gte('data', `${ano}-${sp.mes}-01`).lt('data', Number(sp.mes) === 12 ? `${ano + 1}-01-01` : `${ano}-${String(Number(sp.mes) + 1).padStart(2, '0')}-01`);
  return q; };

  const falha: { message?: string } = {};
  const [despesas, { count: pendentes }, { data: projetos }, { data: atalho }, { data: nomeSocios }, { count: porDecidir }, { data: porPagarDb }] = await Promise.all([
    todos((de, ate) => filtrar().range(de, ate)).catch((e: Error) => { falha.message = e.message; return []; }),
    comoColab ? sb.from('despesa').select('id', { count: 'exact', head: true }).eq('scan_bizdocs', false).eq('tratamento', 'corrente')
      : sb.from('despesa').select('id', { count: 'exact', head: true }).eq('scan_bizdocs', false),
    sb.from('projeto').select('id, nome').order('nome'),
    sb.from('parametro').select('valor').eq('chave', 'bizdocs_url').order('exercicio', { ascending: false }).limit(1).maybeSingle(),
    sb.from('pagamentos_socios_nome').select('nome').eq('exercicio', ano).maybeSingle(),
    sb.from('despesa').select('id', { count: 'exact', head: true }).eq('possivel_investimento', true),
    comoColab ? sb.from('despesa').select('id, tipo, total').eq('tratamento', 'corrente').or('and(tipo.eq.adiantamento,reembolsado_em.is.null),and(tipo.eq.por_pagar,pago_em.is.null)')
      : sb.from('despesa').select('id, tipo, total').or('and(tipo.eq.adiantamento,reembolsado_em.is.null),and(tipo.eq.por_pagar,pago_em.is.null)'),
  ]);
  const adiantPend = (porPagarDb ?? []).filter((d) => d.tipo === 'adiantamento'), porPagarPend = (porPagarDb ?? []).filter((d) => d.tipo === 'por_pagar');
  const somaT = (l: { total: unknown }[]) => l.reduce((a, d) => a + num(d.total), 0);
  const lista = despesas ?? [];
  const total = lista.reduce((a, d) => a + num(d.total), 0);
  const liquido = lista.reduce((a, d) => a + num(d.custo_liquido), 0);
  const bizdocs = typeof atalho?.valor === 'string' ? atalho.valor : null;
  const filtro = (o: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries({ ano: sp.ano, projeto: sp.projeto, mes: sp.mes, tipo: sp.tipo, scan: sp.scan, q: sp.q, pendente: sp.pendente, dup: sp.dup, ...o }).filter(([, v]) => v) as [string, string][]);
    return `/despesas?${p}`;
  };
  const nomeProjeto = sp.projeto === 'geral' ? 'Despesas gerais' : (projetos ?? []).find((p) => p.id === sp.projeto)?.nome;

  return (
    <>
      {(pendentes ?? 0) > 0 && (
        <div className="aviso warn">
          <span><b>{pendentes} {pendentes === 1 ? 'despesa' : 'despesas'} sem scan no BizDocs.</b> A contabilidade precisa dos documentos.</span>
          <span style={{ display: 'flex', gap: 8 }}>
            <Link className="btn sm" href={filtro({ scan: 'pendente', ano: undefined, projeto: undefined, mes: undefined, tipo: undefined })}>Ver pendentes</Link>
            {bizdocs && <a className="btn sm" href={bizdocs} target="_blank" rel="noreferrer">Abrir BizDocs ↗</a>}
          </span>
        </div>
      )}
      {socio && (porDecidir ?? 0) > 0 && (
        <div className="aviso warn">
          <span><b>{porDecidir} {porDecidir === 1 ? 'despesa por classificar' : 'despesas por classificar'}</b> (PAÇO lançadas pela Adriana ou assinaladas como possível investimento). Decide se alguma é investimento.</span>
          {sp.scan === 'investimento'
            ? <NenhumaInvestimento ids={(despesas ?? []).filter((d) => d.possivel_investimento).map((d) => d.id)} />
            : <Link className="btn sm" href={filtro({ scan: 'investimento', ano: undefined, projeto: undefined, mes: undefined, tipo: undefined })}>Ver</Link>}
        </div>
      )}
      {(adiantPend.length > 0 || porPagarPend.length > 0) && sp.pendente !== '1' && (
        <div className="aviso warn">
          <span>{adiantPend.length > 0 && <><b>{adiantPend.length} {adiantPend.length === 1 ? 'adiantamento por reembolsar' : 'adiantamentos por reembolsar'}</b> ({eur(somaT(adiantPend))} com IVA){porPagarPend.length ? ' · ' : ''}</>}
            {porPagarPend.length > 0 && <><b>{porPagarPend.length} {porPagarPend.length === 1 ? 'despesa por pagar' : 'despesas por pagar'}</b> ({eur(somaT(porPagarPend))} com IVA)</>}.
            {socio ? ' Depois de pagar, carregar em «Marcar reembolsado» ou «Marcar pago» na linha.' : ''}</span>
          <Link className="btn sm" href={filtro({ pendente: '1', ano: undefined, projeto: undefined, mes: undefined, tipo: undefined, scan: undefined, q: undefined })}>Ver quais</Link>
        </div>
      )}
      {duplicadas.length > 0 && sp.dup !== '1' && (
        <div className="aviso warn">
          <span><b>{duplicadas.length === 1 ? 'Possível despesa lançada duas vezes' : `${duplicadas.length} possíveis despesas lançadas duas vezes`}</b> (mesmo dia, valor, fornecedor e descrição): {duplicadas.map((g) => g.join(' = ')).join(' · ')}. Se for repetida, apaga uma.</span>
          <Link className="btn sm" href={filtro({ dup: '1', pendente: undefined, ano: undefined, projeto: undefined, mes: undefined, tipo: undefined, scan: undefined, q: undefined })}>Ver quais</Link>
        </div>
      )}
      {sp.dup === '1' && <div className="aviso"><span>A mostrar só as <b>despesas possivelmente repetidas</b>. Se for a mesma despesa, apaga uma; se forem diferentes, muda a descrição de uma para o aviso desaparecer.</span><Link className="btn sm" href={filtro({ dup: undefined })}>Ver todas</Link></div>}
      {sp.pendente === '1' && <div className="aviso"><span>A mostrar só os <b>adiantamentos por reembolsar e as despesas por pagar</b>, de todos os anos.</span><Link className="btn sm" href={filtro({ pendente: undefined })}>Ver todas</Link></div>}
      {sp.ok && <div className="aviso good">Despesa {sp.ok} lançada.</div>}
      {sp.alterada && <div className="aviso good">Despesa {sp.alterada} alterada.</div>}
      {sp.apagada && <div className="aviso good">Despesa {sp.apagada} apagada. Não volta a entrar nas importações do Excel.</div>}
      <div className="cab">
        <div><h1>Despesas {ano}</h1><div className="muted">{busca.length ? `Resultados para «${(sp.q ?? '').trim()}» · ` : ''}{sp.categoria ? <>{sp.categoria}{sp.sub ? ` · ${sp.sub}` : ''} (<Link href={filtro({ categoria: undefined, sub: undefined })}>tirar</Link>) · </> : ''}{nomeProjeto ?? (socio ? 'Todas as despesas' : 'Despesas de projetos, gerais e PAÇO')}</div></div>
        <div style={{ display: 'flex', gap: 8 }}>
          <a className="btn" href={`/api/exportar/despesas?${new URLSearchParams(Object.entries({ ...sp, ano: String(ano) }).filter(([k, v]) => v && k !== 'ok') as [string, string][])}`}>Exportar Excel</a>
          <Link className="btn pri" href="/despesas/nova">+ Lançar despesa</Link>
        </div>
      </div>

      <form className="card form" style={{ marginBottom: 16 }} action="/despesas">
        {sp.categoria && <input type="hidden" name="categoria" value={sp.categoria} />}{sp.sub && <input type="hidden" name="sub" value={sp.sub} />}
        <div className="campo"><span className="rot">Procurar (fornecedor, descrição, categoria, observações ou n.º)</span>
          <input name="q" defaultValue={sp.q ?? ''} placeholder="ex.: Pingo Doce, gasóleo, MIG-0123…" /></div>
        <div className="lin">
          <label>Ano<select name="ano" defaultValue={String(ano)}>{[ano + 1, ano, ano - 1].map((a) => <option key={a}>{a}</option>)}</select></label>
          <label>Projeto
            <select name="projeto" defaultValue={sp.projeto ?? ''}>
              <option value="">Todos</option>{socio && <option value="geral">Despesas gerais (sem projeto)</option>}
              {(projetos ?? []).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </select>
          </label>
          <label>Mês<select name="mes" defaultValue={sp.mes ?? ''}><option value="">Todos</option>{MESES.map((m, i) => <option key={m} value={String(i + 1).padStart(2, '0')}>{m}</option>)}</select></label>
          <label>Tipo<select name="tipo" defaultValue={sp.tipo ?? ''}><option value="">Todos</option>{Object.entries(TIPOS).filter(([k]) => socio || k !== 'suportado_por_socio').map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Scan BizDocs<select name="scan" defaultValue={sp.scan ?? ''}><option value="">Todos</option><option value="pendente">Só pendentes</option>{socio && <option value="investimento">Possíveis investimentos</option>}</select></label>
        </div>
        <div style={{ display: 'flex', gap: 8 }}><button className="btn sm">Filtrar</button><Link className="btn sm" href="/despesas">Limpar</Link></div>
      </form>

      <div className="stats">
        <div className="card stat"><span className="muted small">Despesas</span><b className="n">{lista.length}</b></div>
        <div className="card stat"><span className="muted small">Total c/ IVA</span><b className="n">{eur(total)}</b></div>
        <div className="card stat"><span className="muted small">Custo líquido</span><b className="n">{eur(liquido)}</b><span className="small muted">depois do IVA dedutível</span></div>
      </div>

      {falha.message && <p className="erro">{falha.message}</p>}
      <div className="card tabela">
        {!lista.length ? <p className="muted">Sem despesas para estes filtros.</p> : (
          <table>
            <thead><tr><th>Data</th><th>Despesa</th><th>Onde conta</th><th className="r">Total</th><th className="r">Líquido</th><th>Pagamento</th><th>BizDocs</th></tr></thead>
            <tbody>
              {lista.map((d) => {
                const proj = um(d.projeto as { nome: string } | { nome: string }[] | null);
                const pago = um(d.pago as { nome: string } | { nome: string }[] | null);
                const ext = um(d.externo as { nome: string; iban: string | null } | { nome: string; iban: string | null }[] | null);
                return (
                  <tr key={d.id}>
                    <td className="n small">{curta(d.data)}<div className="muted">{d.id}</div>{(socio || (pessoa.perfil === 'colaboradora' && d.tratamento === 'corrente')) && !comoColab && <Link className="small" href={`/despesas/${d.id}`}>Alterar</Link>}</td>
                    <td><b>{d.descricao}</b><div className="small muted">{[d.fornecedor_texto, d.categoria].filter(Boolean).join(' · ')}</div>
                      {d.tratamento === 'investimento' && <span className="tag acc">Investimento · {d.anos_amortizacao} anos</span>}
                      {d.por_rever && <span className="tag warn" title="Fica registada mas não entra nas contas até ser decidido o que fazer">Por rever · não conta</span>}
                      {d.compensa_projeto_id && <span className="tag acc" title="Custo deste projeto que não foi pago: o valor ficou na Casota para outro projeto (receita desse); não muda o resultado do exercício">Não paga · ficou para outro projeto</span>}
                      {d.possivel_investimento && (socio ? <DecidirInvestimento id={d.id} paco={d.tipo === 'suportado_por_socio'} /> : <span className="tag warn">{d.tipo === 'suportado_por_socio' ? 'Um sócio vai ver se é investimento' : 'Assinalada como possível investimento'}</span>)}</td>
                    <td className="small">{d.tipo === 'suportado_por_socio' ? <>{nomeSocios?.nome ?? 'Pagamentos de sócios'}<div className="muted">pago por {pago?.nome}</div></> : proj ? <Link href={filtro({ projeto: d.projeto_id! })}>{proj.nome}</Link> : <span className="muted">Despesa geral</span>}</td>
                    <td className="r n">{eur(num(d.total))}</td>
                    <td className="r n">{eur(num(d.custo_liquido))}</td>
                    <td className="small">{TIPOS[d.tipo]}
                      {d.tipo === 'adiantamento' && <div className="muted">por {pago?.nome ?? ext?.nome}{ext?.iban ? <> · <CopiarIban iban={ext.iban} /></> : null}</div>}
                      {d.tipo === 'adiantamento' && (d.reembolsado_em ? <div className="ok">Reembolsado {curta(d.reembolsado_em)}</div> : <div>{socio ? <MarcarPago id={d.id} campo="reembolsado_em" texto="Marcar reembolsado" /> : <span className="alerta">Reembolso pendente</span>}</div>)}
                      {d.tipo === 'por_pagar' && (d.pago_em ? <div className="ok">Pago {curta(d.pago_em)}</div> : <div>{socio ? <MarcarPago id={d.id} campo="pago_em" texto="Marcar pago" /> : <span className="alerta">Por pagar</span>}</div>)}
                    </td>
                    <td><ScanToggle id={d.id} valor={d.scan_bizdocs} podeMudar={socio || d.criado_por === pessoa.id} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
