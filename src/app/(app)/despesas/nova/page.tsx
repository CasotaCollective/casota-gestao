import Link from 'next/link';
import { sessao, eSocio } from '@/lib/sessao';
import { hojeLisboa } from '@/lib/datas';
import { NovaDespesaForm } from './NovaDespesaForm';

export default async function Nova() {
  const { sb, pessoa } = await sessao();
  if (!pessoa) return null;
  const hoje = hojeLisboa();
  const [{ data: projetos }, { data: aliases }, { data: pessoas }, { data: externos }, { data: nomes }, { data: cats }] = await Promise.all([
    sb.from('projeto').select('id, nome').not('estado', 'in', '(cancelado)').order('criado_em', { ascending: false }),
    sb.from('projeto_alias').select('texto, projeto_id'),
    sb.from('pessoa').select('id, nome, perfil').eq('ativo', true).order('nome'),
    sb.from('pessoa_externa').select('id, nome, iban').order('nome'),
    sb.from('pagamentos_socios_nome').select('exercicio, nome'),
    sb.from('categoria_despesa').select('nome').eq('ativa', true).order('ordem').order('nome'),
  ]);
  const aliasPor = new Map<string, string[]>();
  for (const a of aliases ?? []) aliasPor.set(a.projeto_id, [...(aliasPor.get(a.projeto_id) ?? []), a.texto]);
  return (
    <>
      <div className="cab"><div><h1>Lançar despesa</h1><div className="muted">Preenche como na fatura. O custo líquido é calculado sozinho.</div></div>
        <Link className="btn sm" href="/despesas">‹ Voltar às despesas</Link></div>
      <div className="card" style={{ maxWidth: 760 }}>
        <NovaDespesaForm hoje={hoje} socio={eSocio(pessoa)} euId={pessoa.id}
          projetos={(projetos ?? []).map((p) => ({ id: p.id, nome: p.nome, aliases: aliasPor.get(p.id) }))}
          pessoas={pessoas ?? []} externos={externos ?? []} categorias={(cats ?? []).map((c) => c.nome)}
          nomesSocios={Object.fromEntries((nomes ?? []).map((n) => [n.exercicio, n.nome]))} />
      </div>
    </>
  );
}
