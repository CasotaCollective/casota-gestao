'use client';
import { useState } from 'react';
import Link from 'next/link';
import { irc, type TaxasIrc } from '@/domain/exercicio';

const eur = (x: number) => new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(x);
type P = { id: string; nome: string; porFaturar: number; despesasPorFazer: number };

/** Previsão do fim do ano: o que já está lançado + o que falta faturar − os gastos ainda previstos.
 *  Cada projeto pode tirar-se da conta (ex.: a fatura só sai no ano seguinte). */
export function Previsao({ ano, base, taxas, projetos }: { ano: number; base: number; taxas: TaxasIrc; projetos: P[] }) {
  const [fora, setFora] = useState<Set<string>>(new Set());
  const conta = projetos.filter((p) => !fora.has(p.id));
  const porFaturar = conta.reduce((a, p) => a + p.porFaturar, 0);
  const desp = conta.reduce((a, p) => a + p.despesasPorFazer, 0);
  const resultado = Math.round((base + porFaturar - desp) * 100) / 100;
  const imp = irc(resultado, taxas);
  const alternar = (id: string) => { const n = new Set(fora); if (n.has(id)) n.delete(id); else n.add(id); setFora(n); };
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
      {projetos.length > 0 && (
        <div style={{ marginTop: 10 }}>
          <div className="small muted" style={{ marginBottom: 4 }}>Projetos na conta: tira o visto ao que só vai ser faturado (ou gasto) em {ano + 1}.</div>
          <table className="small"><tbody>
            {projetos.map((p) => (
              <tr key={p.id} style={fora.has(p.id) ? { opacity: 0.5 } : undefined}>
                <td style={{ width: 24 }}><input type="checkbox" checked={!fora.has(p.id)} onChange={() => alternar(p.id)} aria-label={`Contar ${p.nome}`} /></td>
                <td><Link href={`/projetos/${encodeURIComponent(p.id)}`}>{p.nome}</Link></td>
                <td className="r n">{p.porFaturar > 0.01 ? `+ ${eur(p.porFaturar)}` : ''}{p.despesasPorFazer > 0.01 && <div className="muted">− {eur(p.despesasPorFazer)}</div>}</td>
              </tr>
            ))}
          </tbody></table>
        </div>
      )}
    </>
  );
}
