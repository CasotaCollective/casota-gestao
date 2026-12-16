import Link from 'next/link';
import { sessao, eSocio } from '@/lib/sessao';
import { NovoOrcamentoForm } from './NovoOrcamentoForm';

export default async function Novo({ searchParams }: { searchParams: Promise<{ projeto?: string }> }) {
  const sp = await searchParams;
  const { sb, pessoa } = await sessao();
  if (!eSocio(pessoa)) return <div className="card"><p className="muted">Só os sócios criam orçamentos.</p></div>;
  const [{ data: projetos }, { data: aliases }, { data: versoes }] = await Promise.all([
    sb.from('projeto').select('id, nome, estado').not('estado', 'in', '(cancelado,concluido)').order('criado_em', { ascending: false }),
    sb.from('projeto_alias').select('texto, projeto_id'),
    sb.from('orcamento_versao').select('id, opcao, versao, nome_opcao, estado, orcamento(projeto(nome))').order('atualizado_em', { ascending: false }).limit(200),
  ]);
  const aliasPor = new Map<string, string[]>();
  for (const a of aliases ?? []) aliasPor.set(a.projeto_id, [...(aliasPor.get(a.projeto_id) ?? []), a.texto]);
  const modelos = (versoes ?? []).map((v) => {
    const orc = (Array.isArray(v.orcamento) ? v.orcamento[0] : v.orcamento) as { projeto: { nome: string } | { nome: string }[] } | null;
    const pj = orc ? (Array.isArray(orc.projeto) ? orc.projeto[0] : orc.projeto) : null;
    return { id: v.id, nome: `${pj?.nome ?? '?'} · ${v.opcao !== 'A' ? `opção ${v.opcao} · ` : ''}V${String(v.versao).padStart(2, '0')}${v.nome_opcao ? ` · ${v.nome_opcao}` : ''}` };
  });
  const inicial = (projetos ?? []).find((p) => p.id === sp.projeto);
  return (
    <>
      <div className="cab"><div><h1>Novo orçamento</h1><div className="muted">Começa com uma opção. Podes juntar opções alternativas (até 4) depois.</div></div>
        <Link className="btn sm" href="/orcamentos">‹ Orçamentos</Link></div>
      <div className="card" style={{ maxWidth: 680 }}>
        <NovoOrcamentoForm projetos={(projetos ?? []).map((p) => ({ id: p.id, nome: p.nome, aliases: aliasPor.get(p.id) }))} modelos={modelos}
          inicial={inicial ? { tipo: 'projeto', id: inicial.id, nome: inicial.nome } : null} />
      </div>
    </>
  );
}
