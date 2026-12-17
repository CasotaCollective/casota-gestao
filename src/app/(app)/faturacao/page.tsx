import Link from 'next/link';
import { sessao, eSocio } from '@/lib/sessao';
import { hojeLisboa, curta } from '@/lib/datas';
import { eur, num } from '@/lib/formato';
import { ImportarSaft } from './ImportarSaft';
import { Atribuir } from './Atribuir';

type SP = Promise<{ ano?: string; ver?: string }>;
const nome = (x: unknown) => (Array.isArray(x) ? x[0]?.nome : (x as { nome?: string } | null)?.nome) ?? '';

export default async function Faturacao({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { sb, pessoa } = await sessao();
  if (!eSocio(pessoa)) return <div className="card"><p className="muted">A faturação só está disponível para os sócios.</p></div>;
  const ano = Number(sp.ano) || Number(hojeLisboa().slice(0, 4));
  const [{ data: faturas }, { data: rec }, { data: sug }, { data: projetos }, { data: ultima }] = await Promise.all([
    sb.from('fatura').select('id, tipo, data, cliente_nome, descricao, base, iva, total, anulada, classificacao, fatura_projeto(projeto_id, valor, projeto(nome))')
      .gte('data', `${ano}-01-01`).lte('data', `${ano}-12-31`).order('data', { ascending: false }).order('id', { ascending: false }),
    sb.from('recebimento').select('fatura_id, base, data, anulado').eq('anulado', false),
    sb.rpc('sugestoes_faturas'),
    sb.from('projeto').select('id, nome').not('estado', 'in', '(cancelado)').order('nome'),
    sb.from('saft_importacao').select('importado_em, ficheiro').order('importado_em', { ascending: false }).limit(1).maybeSingle(),
  ]);
  const recebidoPor = new Map<string, number>();
  for (const r of rec ?? []) if (r.fatura_id) recebidoPor.set(r.fatura_id, (recebidoPor.get(r.fatura_id) ?? 0) + num(r.base));
  const sugPor = new Map<string, { id: string; nome: string; motivo: string }>(((sug ?? []) as { fatura_id: string; projeto_id: string; projeto: string; motivo: string }[]).map((s) => [s.fatura_id, { id: s.projeto_id, nome: s.projeto, motivo: s.motivo }]));
  const validas = (faturas ?? []).filter((f) => !f.anulada);
  const porAtribuir = validas.filter((f) => f.classificacao === 'projeto' && !(f.fatura_projeto ?? []).length);
  const faturado = validas.reduce((a, f) => a + num(f.base), 0);
  const recebido = validas.reduce((a, f) => a + Math.min(recebidoPor.get(f.id) ?? 0, num(f.base)), 0);
  const recebAnteriores = (rec ?? []).filter((r) => String(r.data).startsWith(String(ano)) && r.fatura_id && !validas.some((f) => f.id === r.fatura_id)).reduce((a, r) => a + num(r.base), 0);
  const ver = sp.ver ?? (porAtribuir.length ? 'por_atribuir' : 'todas');
  const lista = ver === 'por_atribuir' ? porAtribuir : ver === 'por_receber' ? validas.filter((f) => num(f.base) - (recebidoPor.get(f.id) ?? 0) > 0.01) : (faturas ?? []);
  const opcoes = (projetos ?? []).map((p) => ({ id: p.id, nome: p.nome }));
  const ultimaTxt = ultima ? `${curta(String(ultima.importado_em).slice(0, 10))} (${ultima.ficheiro})` : null;

  return (
    <>
      <div className="cab">
        <div><h1>Faturação {ano}</h1><div className="muted">Faturas emitidas no TOConline, valores sem IVA</div></div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="chips">{[ano - 1, ano, ano + 1].map((a) => <Link key={a} className={`chip ${a === ano ? 'on' : ''}`} href={`/faturacao?ano=${a}`}>{a}</Link>)}</div>
          <a className="btn sm" href={`/api/exportar/faturacao?ano=${ano}`}>Exportar Excel</a>
        </div>
      </div>
      <ImportarSaft ultima={ultimaTxt} />
      <div className="stats">
        <div className="card stat"><span className="muted small">Faturado</span><b className="n">{eur(faturado)}</b><span className="small muted">{validas.length} faturas</span></div>
        <div className="card stat"><span className="muted small">Recebido</span><b className="n">{eur(recebido)}</b>{recebAnteriores > 0 && <span className="small muted">+ {eur(recebAnteriores)} de faturas de anos anteriores</span>}</div>
        <div className="card stat"><span className="muted small">Por receber</span><b className={`n ${faturado - recebido > 0 ? 'alerta' : ''}`}>{eur(faturado - recebido)}</b></div>
        <div className="card stat"><span className="muted small">Por atribuir a projeto</span><b className={`n ${porAtribuir.length ? 'alerta' : 'ok'}`}>{porAtribuir.length}</b><span className="small muted">{eur(porAtribuir.reduce((a, f) => a + num(f.base), 0))}</span></div>
      </div>
      <div className="chips" style={{ marginBottom: 12 }}>
        {[['por_atribuir', `Por atribuir (${porAtribuir.length})`], ['por_receber', 'Por receber'], ['todas', 'Todas']].map(([k, t]) =>
          <Link key={k} className={`chip ${ver === k ? 'on' : ''}`} href={`/faturacao?ano=${ano}&ver=${k}`}>{t}</Link>)}
      </div>
      <div className="card tabela">
        {!lista.length ? <p className="muted">{ver === 'por_atribuir' ? 'Todas as faturas estão atribuídas.' : 'Sem faturas. Importa o SAF-T do TOConline.'}</p> : (
          <table>
            <thead><tr><th>Fatura</th><th>Cliente · descrição</th><th className="r">Valor s/ IVA</th><th className="r">Recebido</th><th>Projeto</th></tr></thead>
            <tbody>
              {lista.map((f) => {
                const r = recebidoPor.get(f.id) ?? 0; const base = num(f.base);
                return (
                  <tr key={f.id} style={f.anulada ? { opacity: 0.5 } : undefined}>
                    <td className="small n"><b>{f.id}</b><div className="muted">{curta(f.data)}</div>{f.anulada && <span className="tag warn">Anulada</span>}</td>
                    <td className="small"><b>{f.cliente_nome}</b><div className="muted" style={{ maxWidth: 420 }}>{(f.descricao ?? '').slice(0, 160)}{(f.descricao ?? '').length > 160 ? '…' : ''}</div></td>
                    <td className="r n">{eur(base)}<div className="small muted">c/ IVA {eur(num(f.total))}</div></td>
                    <td className="r n small">{f.anulada ? '' : r >= base - 0.01 ? <span className="ok">Recebida</span> : r > 0 ? <>{eur(r)}<div className="alerta">falta {eur(base - r)}</div></> : <span className="alerta">Por receber</span>}</td>
                    <td>{f.anulada ? <span className="small muted">—</span> : (
                      <Atribuir faturaId={f.id} base={base} classificacao={f.classificacao}
                        atuais={(f.fatura_projeto ?? []).map((x: { projeto_id: string; valor: number; projeto: unknown }) => ({ id: x.projeto_id, nome: nome(x.projeto), valor: num(x.valor) }))}
                        sugestao={sugPor.get(f.id) ?? null} projetos={opcoes} />)}</td>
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
