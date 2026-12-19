import Link from 'next/link';
import { redirect } from 'next/navigation';
import { sessao } from '@/lib/sessao';
import { SeccoesProducao, SECS_PRODUCAO } from './Seccoes';
import { Gestor, FecharProjeto } from '../../projetos/[id]/Gestao';

export default async function ProducaoProjeto({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sec?: string }> }) {
  const id = decodeURIComponent((await params).id);
  const sec = (await searchParams).sec ?? 'resumo';
  const { sb, pessoa } = await sessao();
  if (!pessoa || !['socio', 'colaboradora', 'producao'].includes(pessoa.perfil)) return <div className="card"><p className="muted">Sem acesso à produção.</p></div>;
  // os sócios têm tudo do projeto num só sítio: a ficha do projeto
  if (pessoa.perfil === 'socio') redirect(`/projetos/${encodeURIComponent(id)}?sec=${encodeURIComponent(sec)}`);
  const [{ data: p }, { data: equipa }] = await Promise.all([
    sb.from('projeto').select('id, nome, drive_url, gestor_id, fechado_em, fechado_nota, fechou:pessoa!projeto_fechado_por_fkey(nome)').eq('id', id).maybeSingle(),
    sb.from('pessoa').select('id, nome').eq('ativo', true).order('nome')]);
  if (!p) return <div className="card"><h1>Projeto não encontrado</h1><Link href="/producao">Voltar</Link></div>;
  const base = `/producao/${encodeURIComponent(id)}`;
  return (
    <>
      <div className="cab">
        <div><div className="small"><Link href="/projetos">← Projetos</Link> · <Link href="/producao">Produção</Link></div><h1>{p.nome}</h1><div className="muted small">{p.id}</div></div>
        <div className="chips">{p.drive_url && <a className="btn sm" href={p.drive_url} target="_blank" rel="noreferrer">Pasta no Drive</a>}</div>
      </div>
      <div className="gestao-proj">
        <Gestor id={p.id} gestor={p.gestor_id ?? null} pessoas={equipa ?? []} editavel={false} />
        <FecharProjeto id={p.id} fechado={p.fechado_em ?? null} quem={((Array.isArray(p.fechou) ? p.fechou[0] : p.fechou) as { nome: string } | null)?.nome ?? null} nota={p.fechado_nota ?? null} pode={p.gestor_id === pessoa.id} avisos={[]} />
      </div>
      <div className="chips separadores">
        {SECS_PRODUCAO.map(([k, t]) => <Link key={k} className={`chip ${sec === k ? 'on' : ''}`} href={`${base}?sec=${k}`}>{t}</Link>)}
      </div>
      <SeccoesProducao sb={sb} id={id} sec={sec} base={base} />
    </>
  );
}
