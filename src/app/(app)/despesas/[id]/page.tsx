import Link from 'next/link';
import { sessao, eSocio } from '@/lib/sessao';
import { hojeLisboa, curta } from '@/lib/datas';
import { num } from '@/lib/formato';
import { NovaDespesaForm } from '../nova/NovaDespesaForm';
import type { TipoPag } from '../actions';

const um = <T,>(x: T | T[] | null | undefined): T | null => (Array.isArray(x) ? x[0] ?? null : x ?? null);

export default async function AlterarDespesa({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, pessoa } = await sessao();
  if (!pessoa) return null;
  const socio = eSocio(pessoa);
  const [{ data: d }, { data: projetos }, { data: aliases }, { data: pessoas }, { data: externos }, { data: nomes }, { data: cats }, { data: ativo }] = await Promise.all([
    sb.from('despesa').select('id, data, descricao, fornecedor_texto, total, regime_iva, custo_liquido, categoria, subcategoria, tipo, tratamento, anos_amortizacao, projeto_id, pago_por_pessoa, pago_por_externo, scan_bizdocs, possivel_investimento, criado_por, editado_na_app, projeto:projeto!despesa_projeto_id_fkey(nome)').eq('id', id).maybeSingle(),
    sb.from('projeto').select('id, nome').not('estado', 'in', '(cancelado)').order('criado_em', { ascending: false }),
    sb.from('projeto_alias').select('texto, projeto_id'),
    sb.from('pessoa').select('id, nome, perfil').eq('ativo', true).order('nome'),
    sb.from('pessoa_externa').select('id, nome, iban').order('nome'),
    sb.from('pagamentos_socios_nome').select('exercicio, nome'),
    sb.from('categoria_despesa').select('nome').eq('ativa', true).order('ordem').order('nome'),
    sb.from('ativo').select('id').eq('despesa_id', id).maybeSingle(),
  ]);
  const voltar = <Link className="btn sm" href="/despesas">‹ Voltar às despesas</Link>;
  if (!d) return <div className="card"><h1>Despesa não encontrada</h1><p className="muted">{id}</p>{voltar}</div>;
  const podeAlterar = socio || ((pessoa.perfil === 'colaboradora' || (d.criado_por === pessoa.id && d.tipo !== 'suportado_por_socio')) && d.tratamento === 'corrente');
  const aliasPor = new Map<string, string[]>();
  for (const a of aliases ?? []) aliasPor.set(a.projeto_id, [...(aliasPor.get(a.projeto_id) ?? []), a.texto]);
  const categorias = (cats ?? []).map((c) => c.nome);
  if (d.categoria && !categorias.includes(d.categoria)) categorias.unshift(d.categoria);
  const proj = um(d.projeto as { nome: string } | { nome: string }[] | null);
  return (
    <>
      <div className="cab"><div><h1>Alterar despesa</h1><div className="muted">{d.id} · {curta(d.data)}{d.subcategoria ? ` · ${d.categoria} › ${d.subcategoria}` : ''}{ativo ? ` · ficha de ativo ${ativo.id}` : ''}</div></div>{voltar}</div>
      {!podeAlterar ? <div className="aviso">Esta despesa só pode ser alterada pelos sócios.</div> : (
        <div className="card" style={{ maxWidth: 760 }}>
          <NovaDespesaForm podeApagar={socio || pessoa.perfil === 'colaboradora'} hoje={hojeLisboa()} socio={socio} euId={pessoa.id}
            projetos={(projetos ?? []).map((p) => ({ id: p.id, nome: p.nome, aliases: aliasPor.get(p.id) }))}
            pessoas={pessoas ?? []} externos={externos ?? []} categorias={categorias}
            nomesSocios={Object.fromEntries((nomes ?? []).map((n) => [n.exercicio, n.nome]))}
            inicial={{
              id: d.id, data: d.data, descricao: d.descricao ?? '', fornecedor: d.fornecedor_texto ?? '', total: num(d.total), regime: d.regime_iva ?? '',
              custo: num(d.custo_liquido), categoria: d.categoria ?? '', tipo: d.tipo as TipoPag,
              projeto: d.projeto_id ? { tipo: 'projeto', id: d.projeto_id, nome: proj?.nome ?? d.projeto_id } : null,
              investimento: d.tratamento === 'investimento', anos: d.anos_amortizacao, pagoPorPessoa: d.pago_por_pessoa, externoId: d.pago_por_externo,
              scan: d.scan_bizdocs, possivel: d.possivel_investimento,
            }} />
          {d.categoria && d.subcategoria && <p className="small muted" style={{ marginBottom: 0 }}>Se mudares a categoria, a subcategoria ({d.subcategoria}) é retirada.</p>}
        </div>
      )}
    </>
  );
}
