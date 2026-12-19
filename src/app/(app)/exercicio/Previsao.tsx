'use client';
import { useState, useTransition } from 'react';
import Link from 'next/link';
import { irc, type TaxasIrc } from '@/domain/exercicio';
import { previsaoAno } from '../projetos/actions';

const eur = (x: number) => new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(x);
type P = { id: string; nome: string; porFaturar: number; despesasPorFazer: number };

/** Previsão do fim do ano: o que já está lançado + o que falta faturar − os gastos ainda previstos.
 *  Tirar o visto a um projeto pergunta se passa para o ano seguinte (fica guardado) ou se é só para simular. */
export function Previsao({ ano, base, taxas, projetos, adiados }: { ano: number; base: number; taxas: TaxasIrc; projetos: P[]; adiados: P[] }) {
  const [fora, setFora] = useState<Set<string>>(new Set());
  const [pergunta, setPergunta] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  const [p, start] = useTransition();
  const conta = projetos.filter((x) => !fora.has(x.id));
  const porFaturar = conta.reduce((a, x) => a + x.porFaturar, 0);
  const desp = conta.reduce((a, x) => a + x.despesasPorFazer, 0);
  const resultado = Math.round((base + porFaturar - desp) * 100) / 100;
  const imp = irc(resultado, taxas);
  const tirar = (id: string, so: boolean) => { const n = new Set(fora); n.add(id); setFora(n); setPergunta(null); if (!so) start(async () => { const r = await previsaoAno(id, ano + 1); if (r.erro) setErro(r.erro); }); };
  const repor = (id: string) => { const n = new Set(fora); n.delete(id); setFora(n); };
  return (
    <>
      <div className="orc-res">
        <span>Resultado com o que já está lançado (fixas e amortizações do ano todo)</span><b className="n">{eur(base)}</b>
        <span>+ Ainda por faturar em {ano} nos projetos marcados</span><b className="n">{eur(porFaturar)}</b>
        <span>− Gastos de produção desses orçamentos ainda por lançar</span><b className="n">{eur(desp)}</b>
        <span className="sep">Resultado previsto antes de IRC</span><b className={`n sep ${resultado < 0 ? 'erro' : ''}`}>{eur(resultado)}</b>
        <span>IRC e derrama previstos</span><b className="n">{eur(imp.total)}</b>
        <span><b>Resultado líquido previsto</b></span><b className={`n ${resultado - imp.total < 0 ? 'erro' : 'ok'}`}>{eur(resultado - imp.total)}</b>
      </div>
      <p className="small muted" style={{ marginBottom: 0 }}>{imp.aPagar !== imp.total ? <>Saldo de IRC previsto a pagar, depois dos pagamentos por conta: <b>{eur(imp.aPagar)}</b>. </> : null}As despesas previstas só existem para os orçamentos feitos na app.</p>
      {erro && <p className="erro small">{erro}</p>}
      {projetos.length > 0 && (
        <div style={{ marginTop: 10 }}>
          <div className="small muted" style={{ marginBottom: 4 }}>Projetos na conta: tira o visto ao que só vai ser faturado (ou gasto) em {ano + 1}.</div>
          <table className="small"><tbody>
            {projetos.map((x) => (
              <tr key={x.id} style={fora.has(x.id) ? { opacity: 0.5 } : undefined}>
                <td style={{ width: 24 }}><input type="checkbox" checked={!fora.has(x.id)} disabled={p} onChange={() => (fora.has(x.id) ? repor(x.id) : setPergunta(x.id))} aria-label={`Contar ${x.nome}`} /></td>
                <td><Link href={`/projetos/${encodeURIComponent(x.id)}`}>{x.nome}</Link>
                  {pergunta === x.id && (
                    <div className="pergunta-prev">
                      <span>O que falta de <b>{x.nome}</b> passa para {ano + 1}?</span>
                      <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button className="btn sm pri" onClick={() => tirar(x.id, false)}>Sim, passa para {ano + 1}</button>
                        <button className="btn sm" onClick={() => tirar(x.id, true)}>Não, só simular</button>
                        <button className="btn sm" onClick={() => setPergunta(null)}>Cancelar</button>
                      </span>
                    </div>
                  )}
                </td>
                <td className="r n">{x.porFaturar > 0.01 ? `+ ${eur(x.porFaturar)}` : ''}{x.despesasPorFazer > 0.01 && <div className="muted">− {eur(x.despesasPorFazer)}</div>}</td>
              </tr>
            ))}
          </tbody></table>
        </div>
      )}
      {adiados.length > 0 && (
        <div style={{ marginTop: 10 }}>
          <div className="small muted" style={{ marginBottom: 4 }}>Passam para {ano + 1} (contam na previsão de {ano + 1}):</div>
          <table className="small"><tbody>
            {adiados.map((x) => (
              <tr key={x.id} style={{ opacity: 0.7 }}>
                <td><Link href={`/projetos/${encodeURIComponent(x.id)}`}>{x.nome}</Link></td>
                <td className="r n">{x.porFaturar > 0.01 ? eur(x.porFaturar) : ''}</td>
                <td className="r"><button className="lnk small" disabled={p} onClick={() => start(async () => { const r = await previsaoAno(x.id, null); if (r.erro) setErro(r.erro); })}>Voltar a {ano}</button></td>
              </tr>
            ))}
          </tbody></table>
        </div>
      )}
    </>
  );
}
