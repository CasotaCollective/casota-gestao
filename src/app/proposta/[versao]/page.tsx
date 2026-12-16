import { notFound } from 'next/navigation';
import { sessao, eSocio } from '@/lib/sessao';
import { hojeLisboa } from '@/lib/datas';
import { num } from '@/lib/formato';
import { totaisVersao, type LinhaDb, type VersaoDb } from '@/lib/orcamentos';
import { montarProposta, duracao, CONDICOES, EMPRESA } from '@/lib/proposta';
import { Imprimir } from './Imprimir';
import './proposta.css';

export const metadata = { title: 'Orçamento · Casota Collective' };
const valor = (x: number) => `${new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(x)}€`;
const dataPt = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

export default async function Proposta({ params, searchParams }: { params: Promise<{ versao: string }>; searchParams: Promise<{ data?: string }> }) {
  const { versao: id } = await params; const sp = await searchParams;
  const { sb, pessoa } = await sessao();
  if (!eSocio(pessoa)) return <p style={{ padding: 40 }}>As propostas só estão disponíveis para os sócios.</p>;
  const { data: v } = await sb.from('orcamento_versao')
    .select('id, opcao, versao, estado, modelo, taxa_iva, imprevistos_pct, desconto_pct, custo_hora, validade_dias, descricao, servico_proposta, texto_direitos, data_envio, orcamento(id, projeto(nome), cliente(nome)), orcamento_linha(*)')
    .eq('id', decodeURIComponent(id)).maybeSingle();
  if (!v) notFound();
  const orc = (Array.isArray(v.orcamento) ? v.orcamento[0] : v.orcamento) as { id: string; projeto: { nome: string } | { nome: string }[]; cliente: { nome: string } | { nome: string }[] | null };
  const proj = Array.isArray(orc.projeto) ? orc.projeto[0] : orc.projeto;
  const cli = Array.isArray(orc.cliente) ? orc.cliente[0] : orc.cliente;
  const linhas = ((v.orcamento_linha ?? []) as LinhaDb[]).sort((a, b) => a.ordem - b.ordem);
  const tot = totaisVersao({ ...(v as unknown as VersaoDb), orcamento_linha: linhas });
  const p = montarProposta(linhas.map((l) => ({ servico: l.servico, fase: l.fase, tipo: l.tipo, equipa: num(l.equipa), quantidade: num(l.quantidade), preco: num(l.preco_aplicado), incluir: l.incluir, meses: l.direitos_meses ?? null })),
    tot.vendaSemIva, v.texto_direitos);
  const data = /^\d{4}-\d{2}-\d{2}$/.test(sp.data ?? '') ? sp.data! : v.data_envio ?? hojeLisboa();
  const avisos = [!cli?.nome && 'falta o nome do cliente', !v.descricao && 'falta a descrição para o cliente', v.estado === 'rascunho' && 'esta versão ainda está em rascunho'].filter(Boolean) as string[];

  const servico = v.servico_proposta || proj?.nome || '';
  const dados = {
    cliente: cli?.nome ?? 'Cliente', data: dataPt(data), servico, descricao: v.descricao ?? '',
    valorServicos: p.valorServicos !== null ? valor(p.valorServicos) : null,
    grelha: p.grelha ? { duracoes: p.grelha.duracoes.map(duracao), meios: p.grelha.meios.map((m) => ({ nome: m.nome, valores: m.valores.map((x) => (x === null ? '—' : `${valor(x)}*`)) })) } : null,
    linhaDireitos: p.linhaDireitos ? { texto: p.linhaDireitos.texto, valor: valor(p.linhaDireitos.valor) } : null,
    condicoes: CONDICOES(v.validade_dias ?? 30), empresa: EMPRESA,
  };
  const limpo = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').toUpperCase();
  const ficheiro = `Orcamento_${data.slice(0, 4)}_${limpo(proj?.nome ?? 'PROJETO')}${v.opcao !== 'A' ? `_${v.opcao}` : ''}_V${String(v.versao).padStart(2, '0')}.pdf`;
  return (
    <>
      <Imprimir avisos={avisos} voltar={`/orcamentos/${orc.id}?v=${v.id}`} data={data} dados={dados} ficheiro={ficheiro} />
      <div className="folha">
        <header className="cabeca">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca-cc.png" alt="Casota Collective" className="marca-cc" />
          <div className="empresa">{EMPRESA.map((l, i) => <div key={i} className={i === 0 ? 'b' : ''}>{l}</div>)}</div>
        </header>
        <div className="titulo">
          <div><div>ORÇAMENTO</div><div className="b">{(cli?.nome ?? 'Cliente').toUpperCase()}</div></div>
          <div className="data">{dataPt(data)}</div>
        </div>
        <table className="tab">
          <thead><tr><th className="c1">Serviço</th><th>Descrição</th><th className="val">Valor</th></tr></thead>
          <tbody>
            <tr>
              <td className="c1">{v.servico_proposta || proj?.nome}</td>
              <td className="desc">{v.descricao}</td>
              <td className="val baixo">{p.valorServicos !== null ? <>{valor(p.valorServicos)} *</> : ''}</td>
            </tr>
          </tbody>
        </table>
        {p.grelha && (
          <table className="grelha">
            <thead><tr><th /><th />{p.grelha.duracoes.map((d) => <th key={String(d)}>{duracao(d)}</th>)}</tr></thead>
            <tbody>{p.grelha.meios.map((m) => (
              <tr key={m.nome}><td /><td className="b">{m.nome}</td>{m.valores.map((x, i) => <td key={i}>{x === null ? '—' : `${valor(x)}*`}</td>)}</tr>
            ))}</tbody>
          </table>
        )}
        {p.linhaDireitos && (
          <div className="final"><span>{p.linhaDireitos.texto}</span><span>{valor(p.linhaDireitos.valor)} *</span></div>
        )}
        <div className="iva">* ao valor acresce IVA à taxa legal em vigor.</div>
        <section className="condicoes">
          <div className="b">CONDIÇÕES GERAIS</div>
          {CONDICOES(v.validade_dias ?? 30).map((c, i) => <div key={i}>{i + 1}. {c}</div>)}
        </section>
        <footer className="rodape">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca-casota.png" alt="Casota Collective" className="marca-casota" />
          <span>casota.pt</span><span>info@casota.pt</span>
        </footer>
      </div>
    </>
  );
}
