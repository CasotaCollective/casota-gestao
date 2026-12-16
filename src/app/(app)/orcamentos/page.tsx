import Link from 'next/link';
import { sessao, eSocio } from '@/lib/sessao';
import { eur } from '@/lib/formato';
import { curta } from '@/lib/datas';
import { ESTADOS, totaisVersao, type VersaoDb } from '@/lib/orcamentos';

type SP = Promise<{ ver?: string }>;
const ABERTOS = ['rascunho', 'finalizado', 'enviado'];

export default async function Orcamentos({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { sb, pessoa } = await sessao();
  if (!eSocio(pessoa)) return <div className="card"><h1>Orçamentos</h1><p className="muted">Os orçamentos só estão disponíveis para os sócios.</p></div>;
  const { data, error } = await sb.from('orcamento')
    .select('id, criado_em, projeto(id, nome), orcamento_versao(id, opcao, nome_opcao, versao, estado, modelo, taxa_iva, imprevistos_pct, desconto_pct, custo_hora, atualizado_em, orcamento_linha(fase, tipo, equipa, quantidade, preco_aplicado, custo_ext_unit, horas_pessoa, incluir, servico, ordem, servico_id, papel, categoria, unidade, preco_tabela))')
    .order('criado_em', { ascending: false });

  const lista = (data ?? []).map((o) => {
    const vs = (o.orcamento_versao ?? []) as unknown as (VersaoDb & { atualizado_em: string })[];
    const opcoes = [...new Set(vs.map((v) => v.opcao))].sort().map((op) => {
      const v = vs.filter((x) => x.opcao === op).sort((a, b) => b.versao - a.versao)[0];
      return { v, t: totaisVersao(v) };
    });
    const proj = (Array.isArray(o.projeto) ? o.projeto[0] : o.projeto) as { id: string; nome: string } | null;
    const adjud = opcoes.find((x) => x.v.estado === 'adjudicado');
    const grupo = adjud ? 'adjudicado' : opcoes.some((x) => ABERTOS.includes(x.v.estado)) ? 'aberto' : 'fechado';
    const ultima = vs.map((v) => v.atualizado_em).sort().at(-1) ?? o.criado_em;
    return { id: o.id, proj, opcoes, adjud, grupo, ultima };
  });
  const ver = sp.ver ?? 'aberto';
  const filtrados = lista.filter((o) => ver === 'todos' || o.grupo === ver);
  const conta = (g: string) => lista.filter((o) => o.grupo === g).length;
  const emAberto = lista.filter((o) => o.grupo === 'aberto').reduce((a, o) => a + Math.max(...o.opcoes.map((x) => x.t.vendaSemIva)), 0);
  const adjudicado = lista.filter((o) => o.adjud).reduce((a, o) => a + o.adjud!.t.vendaSemIva, 0);

  return (
    <>
      <div className="cab">
        <div><h1>Orçamentos</h1><div className="muted">Valores sem IVA</div></div>
        <Link className="btn pri" href="/orcamentos/novo">+ Novo orçamento</Link>
      </div>
      <div className="stats">
        <div className="card stat"><span className="muted small">Em aberto</span><b className="n">{conta('aberto')}</b><span className="small muted">até {eur(emAberto)}</span></div>
        <div className="card stat"><span className="muted small">Adjudicados</span><b className="n">{conta('adjudicado')}</b><span className="small muted">{eur(adjudicado)}</span></div>
        <div className="card stat"><span className="muted small">Perdidos / cancelados</span><b className="n">{conta('fechado')}</b></div>
      </div>
      <div className="chips" style={{ marginBottom: 12 }}>
        {[['aberto', 'Em aberto'], ['adjudicado', 'Adjudicados'], ['fechado', 'Perdidos / cancelados'], ['todos', 'Todos']].map(([k, n]) =>
          <Link key={k} className={`chip ${ver === k ? 'on' : ''}`} href={`/orcamentos?ver=${k}`}>{n}</Link>)}
      </div>
      {error && <p className="erro">{error.message}</p>}
      <div className="card tabela">
        {!filtrados.length ? <p className="muted">Sem orçamentos {ver === 'aberto' ? 'em aberto' : 'aqui'}. <Link href="/orcamentos/novo">Criar um orçamento</Link></p> : (
          <table>
            <thead><tr><th>Projeto</th><th>Opções</th><th className="r">Venda s/ IVA</th><th className="r">Margem</th><th>Atualizado</th></tr></thead>
            <tbody>
              {filtrados.map((o) => {
                const principal = o.adjud ?? o.opcoes[0];
                return (
                  <tr key={o.id}>
                    <td><Link href={`/orcamentos/${o.id}`}><b>{o.proj?.nome}</b></Link><div className="small muted">{o.id}</div></td>
                    <td className="small">{o.opcoes.map(({ v, t }) => (
                      <div key={v.id} style={{ marginBottom: 2 }}>
                        <Link href={`/orcamentos/${o.id}?v=${v.id}`}>{o.opcoes.length > 1 ? `Opção ${v.opcao}` : 'Opção única'}{v.nome_opcao ? ` · ${v.nome_opcao}` : ''}</Link>
                        {' '}<span className="muted">V{String(v.versao).padStart(2, '0')}</span> <span className={`tag ${ESTADOS[v.estado]?.cls}`}>{ESTADOS[v.estado]?.nome}</span>
                        {o.opcoes.length > 1 && <span className="muted n"> · {eur(t.vendaSemIva)}</span>}
                      </div>))}
                    </td>
                    <td className="r n"><b>{eur(principal.t.vendaSemIva)}</b></td>
                    <td className={`r n ${principal.t.margem < 0 ? 'erro' : ''}`}>{eur(principal.t.margem)}<div className="small muted">{Math.round(principal.t.margemPct * 100)}%</div></td>
                    <td className="small muted">{curta(o.ultima.slice(0, 10))}</td>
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
