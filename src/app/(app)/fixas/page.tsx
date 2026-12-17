import Link from 'next/link';
import { sessao, eSocio } from '@/lib/sessao';
import { hojeLisboa } from '@/lib/datas';
import { eur, num } from '@/lib/formato';
import { parametros } from '@/lib/regras';
import { porMes, resumoFixas, mesesAte, type LinhaFixa, type Periodicidade } from '@/domain/fixas';
import { AcoesFixa, NovaFixa } from './Componentes';
import { CATEGORIAS_FIXAS as CATEGORIAS } from '@/lib/categoriasFixas';

const tempo = (m: number) => { const a = Math.floor(m / 12), r = m % 12; return [a ? `${a} ${a === 1 ? 'ano' : 'anos'}` : '', r ? `${r} ${r === 1 ? 'mês' : 'meses'}` : ''].filter(Boolean).join(' e '); };
const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const PER: Record<string, string> = { mensal: 'mensal', trimestral: 'trimestral', semestral: 'semestral', anual: 'anual', unico: 'único' };
const dt = (s: string | null) => (s ? s.split('-').reverse().join('/') : '');
const k = (x: number) => (x ? new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 }).format(x) : '');

export default async function Fixas({ searchParams }: { searchParams: Promise<{ ano?: string; ver?: string }> }) {
  const sp = await searchParams;
  const { sb, pessoa } = await sessao();
  if (!eSocio(pessoa)) return <div className="card"><p className="muted">As despesas fixas só estão disponíveis para os sócios.</p></div>;
  const hoje = hojeLisboa();
  const ano = Number(sp.ano) || Number(hoje.slice(0, 4));
  const [{ data: linhasDb }, { data: valores }, p] = await Promise.all([
    sb.from('despesa_fixa').select('*').order('grupo').order('categoria').order('inicio'),
    sb.from('despesa_fixa_valor').select('fixa_id, mes, valor').gte('mes', `${ano}-01-01`).lte('mes', `${ano}-12-01`),
    parametros(sb, ano),
  ]);
  const taxa = Number(p.taxa_ss_patronal ?? 0.2375);
  const linhas = (linhasDb ?? []).map((l) => {
    const reais: Record<number, number> = {};
    for (const v of valores ?? []) if (v.fixa_id === l.id) reais[Number(String(v.mes).slice(5, 7))] = num(v.valor);
    const lf: LinhaFixa & { reais: Record<number, number> } = { id: l.id, grupo: l.grupo, categoria: l.categoria, descricao: l.descricao, periodicidade: l.periodicidade as Periodicidade,
      valor: num(l.valor), nPessoas: num(l.n_pessoas), inicio: l.inicio, fim: l.fim, sujeitoSS: l.sujeito_ss, taxaSS: l.taxa_ss === null ? null : num(l.taxa_ss), taxaSSFim: l.taxa_ss_fim ?? null, reais };
    const meses = porMes(lf, ano, reais);
    return { db: l, lf, meses, total: meses.reduce((a, x) => a + x, 0) };
  });
  const r = resumoFixas(linhas.map((x) => x.lf), ano, taxa);
  const ordem = [...CATEGORIAS.pessoal.map((c) => `Pessoal - ${c}`), ...CATEGORIAS.estrutura];
  const pos = (x: string) => { const i = ordem.indexOf(x); return i < 0 ? 99 : i; };
  const cats = [...r.categorias].sort((a, b) => pos(a.nome) - pos(b.nome));
  const ver = sp.ver === 'todas' ? 'todas' : 'ano';
  // reduções de Segurança Social a acabar nos próximos 6 meses (ou já acabadas há pouco), para não esquecer
  const reducoes = (linhasDb ?? []).filter((l) => l.taxa_ss !== null && l.taxa_ss_fim && (!l.fim || l.fim >= hoje) && mesesAte(hoje, l.taxa_ss_fim) <= 6 && mesesAte(hoje, l.taxa_ss_fim) >= -2);
  const visiveis = linhas.filter((x) => ver === 'todas' || x.total > 0 || (x.db.inicio <= `${ano}-12-31` && (!x.db.fim || x.db.fim >= `${ano}-01-01`)));

  return (
    <>
      <div className="cab">
        <div><h1>Despesas fixas {ano}</h1><div className="muted">Estrutura e pessoal. O pessoal inclui a Segurança Social patronal ({String(Math.round(taxa * 10000) / 100).replace('.', ',')}%) nas rubricas sujeitas.</div></div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <div className="chips">{[ano - 1, ano, ano + 1].map((a) => <Link key={a} className={`chip ${a === ano ? 'on' : ''}`} href={`/fixas?ano=${a}`}>{a}</Link>)}</div>
          <NovaFixa hoje={hoje} />
        </div>
      </div>
      {reducoes.map((l) => (
        <div key={l.id} className="aviso warn small"><span><b>{l.descricao}{l.pessoas ? ` · ${l.pessoas}` : ''}:</b> a taxa de Segurança Social de {String(Math.round(num(l.taxa_ss) * 100000) / 1000).replace('.', ',')}% {l.taxa_ss_fim! < hoje ? 'acabou' : 'acaba'} a {dt(l.taxa_ss_fim!)}. A partir daí aplica-se a taxa geral (as contas já o fazem); confirmem com a contabilidade.</span></div>
      ))}
      <div className="card tabela" style={{ marginBottom: 16 }}>
        <table className="fixas-res">
          <thead><tr><th>Categoria</th>{MESES.map((m) => <th key={m} className="r">{m}</th>)}<th className="r">Total</th></tr></thead>
          <tbody>
            {cats.map((c) => <tr key={c.nome}><td>{c.nome}</td>{c.meses.map((x, i) => <td key={i} className="r n small">{k(x)}</td>)}<td className="r n"><b>{eur(c.total)}</b></td></tr>)}
            <tr><td><b>Total</b></td>{r.meses.map((x, i) => <td key={i} className="r n small"><b>{k(x)}</b></td>)}<td className="r n"><b>{eur(r.total)}</b></td></tr>
          </tbody>
        </table>
      </div>
      <div className="chips" style={{ marginBottom: 12 }}>
        <Link className={`chip ${ver === 'ano' ? 'on' : ''}`} href={`/fixas?ano=${ano}`}>Linhas de {ano}</Link>
        <Link className={`chip ${ver === 'todas' ? 'on' : ''}`} href={`/fixas?ano=${ano}&ver=todas`}>Todas (incluindo terminadas)</Link>
      </div>
      {(['pessoal', 'estrutura'] as const).map((g) => {
        const ls = visiveis.filter((x) => x.db.grupo === g); if (!ls.length) return null;
        return (
          <div key={g} className="card tabela" style={{ marginBottom: 16 }}>
            <h2 style={{ marginTop: 0 }}>{g === 'pessoal' ? 'Pessoal' : 'Estrutura'}</h2>
            <table><thead><tr><th>Despesa</th><th>Quando</th><th className="r">Valor</th><th className="r">Total {ano}</th><th /></tr></thead>
              <tbody>{ls.map(({ db: l, meses, total }) => {
                const terminada = l.fim && l.fim < hoje;
                return (
                  <tr key={l.id} style={terminada ? { opacity: 0.6 } : undefined}>
                    <td><span className="muted small">{l.categoria}</span><div><b>{l.descricao}</b>{l.pessoas && <span className="muted small"> · {l.pessoas}</span>}</div>
                      {l.observacoes && <div className="small muted">{l.observacoes}</div>}</td>
                    <td className="small">{PER[l.periodicidade]}{l.periodicidade === 'unico' ? ` · ${dt(l.inicio)}` : <> · desde {dt(l.inicio)}{l.fim ? ` até ${dt(l.fim)}` : ''}</>}
                      {terminada && <div><span className="tag">terminada</span></div>}</td>
                    <td className="r n small">{eur(num(l.valor))}{num(l.n_pessoas) !== 1 ? ` × ${String(num(l.n_pessoas)).replace('.', ',')}` : ''}{l.sujeito_ss && <div className="muted">+ SS{l.taxa_ss !== null ? ` ${String(Math.round(num(l.taxa_ss) * 100000) / 1000).replace('.', ',')}%` : ''}</div>}
                      {l.sujeito_ss && l.taxa_ss !== null && l.taxa_ss_fim && !terminada && (() => { const f = mesesAte(hoje, l.taxa_ss_fim); return (
                        <div className={f <= 6 ? 'alerta' : 'muted'} title="Depois desta data aplica-se a taxa geral">até {dt(l.taxa_ss_fim)}<br />{f < 0 ? 'já acabou' : f === 0 ? 'acaba este mês' : `faltam ${tempo(f)}`}</div>); })()}</td>
                    <td className="r n"><b>{eur(total)}</b></td>
                    <td style={{ minWidth: 260 }}><AcoesFixa id={l.id} ano={ano} hoje={hoje} mensal={l.periodicidade === 'mensal'} previstos={porMes({ ...linhas.find((x) => x.db.id === l.id)!.lf }, ano)}
                      reais={Array.from({ length: 12 }, (_, i) => { const v = (valores ?? []).find((x) => x.fixa_id === l.id && Number(String(x.mes).slice(5, 7)) === i + 1); return v ? num(v.valor) : null; })}
                      dados={{ grupo: l.grupo, categoria: l.categoria, descricao: l.descricao, pessoas: l.pessoas ?? '', nPessoas: num(l.n_pessoas), periodicidade: l.periodicidade, valor: num(l.valor),
                        inicio: l.inicio, fim: l.fim ?? '', sujeitoSS: l.sujeito_ss, taxaSS: l.taxa_ss === null ? '' : String(Math.round(num(l.taxa_ss) * 100000) / 1000).replace('.', ','), taxaSSFim: l.taxa_ss_fim ?? '', observacoes: l.observacoes ?? '' }} />
                      <span className="muted small" title="Meses em que conta">{meses.map((x, i) => (x ? MESES[i] : null)).filter(Boolean).join(' ')}</span></td>
                  </tr>
                );
              })}</tbody></table>
          </div>
        );
      })}
    </>
  );
}
