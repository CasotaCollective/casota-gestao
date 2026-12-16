import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sessao, eSocio } from '@/lib/sessao';
import { curta } from '@/lib/datas';
import { ESTADOS, type LinhaDb } from '@/lib/orcamentos';
import { num } from '@/lib/formato';
import { Editor } from './Editor';
import { NomeProjeto } from './NomeProjeto';
import { Cliente } from './Cliente';

export default async function Orcamento({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ v?: string }> }) {
  const { id } = await params; const sp = await searchParams;
  const { sb, pessoa } = await sessao();
  if (!eSocio(pessoa)) return <div className="card"><p className="muted">Os orçamentos só estão disponíveis para os sócios.</p></div>;
  const { data: orc } = await sb.from('orcamento').select('id, criado_em, projeto(id, nome, estado), cliente(nome, nif, morada, email, telefone, contacto)').eq('id', decodeURIComponent(id)).maybeSingle();
  if (!orc) notFound();
  const proj = (Array.isArray(orc.projeto) ? orc.projeto[0] : orc.projeto) as { id: string; nome: string; estado: string };
  const cli = (Array.isArray(orc.cliente) ? orc.cliente[0] : orc.cliente) as Record<string, string | null> | null;
  const [{ data: versoes }, { data: catalogo }] = await Promise.all([
    sb.from('orcamento_versao').select('id, opcao, nome_opcao, versao, estado, tipo, modelo, taxa_iva, imprevistos_pct, desconto_pct, custo_hora, motivo, data_envio, data_adjudicacao, validade_dias, notas, descricao, servico_proposta, texto_direitos, atualizado_em')
      .eq('orcamento_id', orc.id).order('opcao').order('versao'),
    sb.from('servico_catalogo').select('id, servico, categoria, fase, tipo, unidade, preco_tabela, conta_horas').eq('ativo', true).order('fase').order('categoria').order('servico'),
  ]);
  const vs = versoes ?? [];
  const padrao = vs.find((v) => v.estado === 'adjudicado') ?? [...vs].filter((v) => v.opcao === 'A').sort((a, b) => b.versao - a.versao)[0];
  const atual = vs.find((v) => v.id === sp.v) ?? padrao;
  if (!atual) notFound();
  const { data: linhas } = await sb.from('orcamento_linha').select('*').eq('versao_id', atual.id).order('ordem');
  const opcoes = [...new Set(vs.map((v) => v.opcao))].sort();
  const daOpcao = vs.filter((v) => v.opcao === atual.opcao);
  const ultimaDaOpcao = daOpcao[daOpcao.length - 1];

  return (
    <>
      <div className="cab">
        <div>
          <div className="small muted"><Link href="/orcamentos">Orçamentos</Link> · {orc.id}</div>
          <NomeProjeto id={proj.id} nome={proj.nome} />
        </div>
      </div>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <div className="chips">
          {opcoes.map((op) => {
            const ult = vs.filter((v) => v.opcao === op).at(-1)!;
            return <Link key={op} href={`/orcamentos/${orc.id}?v=${ult.id}`} className={`chip ${atual.opcao === op ? 'on' : ''}`}>
              {opcoes.length > 1 ? `Opção ${op}` : 'Opção única'}{ult.nome_opcao ? ` · ${ult.nome_opcao}` : ''} <span className={`tag ${ESTADOS[ult.estado]?.cls}`} style={{ marginLeft: 4 }}>{ESTADOS[ult.estado]?.nome}</span></Link>;
          })}
        </div>
        {daOpcao.length > 1 && (
          <div className="chips small">
            <span className="muted small" style={{ alignSelf: 'center' }}>Versões:</span>
            {daOpcao.map((v) => <Link key={v.id} href={`/orcamentos/${orc.id}?v=${v.id}`} className={`chip ${v.id === atual.id ? 'on' : ''}`} title={ESTADOS[v.estado]?.nome}>V{String(v.versao).padStart(2, '0')}</Link>)}
          </div>
        )}
      </div>
      <Cliente orcId={orc.id} inicial={{ nome: cli?.nome ?? '', nif: cli?.nif ?? '', morada: cli?.morada ?? '', email: cli?.email ?? '', telefone: cli?.telefone ?? '', contacto: cli?.contacto ?? '' }} />
      {atual.id !== ultimaDaOpcao.id && <div className="aviso warn">Estás a ver uma versão antiga (V{String(atual.versao).padStart(2, '0')}). <Link href={`/orcamentos/${orc.id}?v=${ultimaDaOpcao.id}`}>Ver a mais recente</Link></div>}
      {atual.motivo && <p className="small muted">Motivo desta revisão: {atual.motivo}</p>}
      <Editor key={atual.id + atual.estado}
        versao={{ id: atual.id, opcao: atual.opcao, versao: atual.versao, estado: atual.estado, nome_opcao: atual.nome_opcao, modelo: atual.modelo,
          taxa_iva: num(atual.taxa_iva), imprevistos_pct: num(atual.imprevistos_pct), desconto_pct: num(atual.desconto_pct), custo_hora: num(atual.custo_hora),
          validade_dias: atual.validade_dias, notas: atual.notas, descricao: atual.descricao, servico_proposta: atual.servico_proposta, texto_direitos: atual.texto_direitos, data_envio: atual.data_envio ? curta(atual.data_envio) : null,
          data_adjudicacao: atual.data_adjudicacao ? curta(String(atual.data_adjudicacao).slice(0, 10)) : null }}
        linhas={(linhas ?? []) as LinhaDb[]} catalogo={(catalogo ?? []).map((c) => ({ ...c, preco_tabela: num(c.preco_tabela) }))}
        podeNovaOpcao={opcoes.length < 4} eUltima={atual.id === ultimaDaOpcao.id} orcId={orc.id} />
    </>
  );
}
