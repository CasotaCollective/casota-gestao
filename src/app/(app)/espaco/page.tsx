import Link from 'next/link';
import { sessao } from '@/lib/sessao';
import { hojeLisboa, segundaDe, somarDias, curta } from '@/lib/datas';
import { h, num } from '@/lib/formato';
import { regrasHoras } from '@/lib/regras';
import { metaSemana } from '@/domain/horas';
import { Tarefas, Notas, Links } from './Pessoal';

export default async function Espaco() {
  const { sb, pessoa, verComo } = await sessao();
  if (!pessoa) return null;
  if (verComo) return <div className="card"><h1>O meu espaço de {pessoa.nome.split(' ')[0]}</h1><p className="muted">As tarefas, as notas e os links de cada pessoa são privados: nem no modo «ver como» aparecem. É aqui que {pessoa.nome.split(' ')[0]} entra na app.</p></div>;
  const hoje = hojeLisboa(); const seg = segundaDe(hoje);
  const producao = ['socio', 'colaboradora', 'producao'].includes(pessoa.perfil);
  const [{ data: tarefas }, { data: nota }, { data: links }, { data: horas }, regras, { data: tarefasProd }, { data: datas }, { data: geridos }] = await Promise.all([
    sb.from('pessoal_tarefa').select('id, texto, feita, prazo').eq('pessoa_id', pessoa.id).order('ordem').order('criado_em'),
    sb.from('pessoal_nota').select('texto').eq('pessoa_id', pessoa.id).maybeSingle(),
    sb.from('pessoal_link').select('id, titulo, url').eq('pessoa_id', pessoa.id).order('ordem').order('criado_em'),
    sb.from('registo_horas').select('horas').eq('pessoa_id', pessoa.id).gte('data', seg).lte('data', somarDias(seg, 6)),
    regrasHoras(sb, Number(seg.slice(0, 4))),
    producao ? sb.from('tarefa').select('id, titulo, prazo, projeto_id, projeto(nome)').eq('responsavel', pessoa.id).eq('feita', false).order('prazo', { nullsFirst: false }).limit(20) : Promise.resolve({ data: [] }),
    producao ? sb.from('marco').select('id, nome, inicio, fim, hora_inicio, projeto_id, projeto(nome)').contains('pessoas', [pessoa.id]).gte('inicio', hoje).lte('inicio', somarDias(hoje, 45)).order('inicio').limit(10) : Promise.resolve({ data: [] }),
    sb.from('projeto').select('id, nome, estado, fechado_em').eq('gestor_id', pessoa.id).is('fechado_em', null).order('nome'),
  ]);
  const semana = (horas ?? []).reduce((a, r) => a + num(r.horas), 0);
  const meta = metaSemana(seg, regras);
  const nomeP = (x: unknown) => ((Array.isArray(x) ? x[0] : x) as { nome?: string } | null)?.nome ?? '';
  const linkProj = (id: string, sec?: string) => `${pessoa.perfil === 'socio' ? '/projetos' : '/producao'}/${encodeURIComponent(id)}${sec ? `?sec=${sec}` : ''}`;

  return (
    <>
      <div className="cab">
        <div><h1>O meu espaço</h1><div className="muted">Olá, {pessoa.nome.split(' ')[0]}. As tuas tarefas, notas e links: só tu os vês.</div></div>
        <div className="chips"><Link className="btn sm" href="/horas">Registar horas</Link><Link className="btn sm" href="/despesas/nova">Lançar despesa</Link></div>
      </div>
      <div className="stats">
        <Link className="card stat" href="/horas"><span className="muted small">Esta semana</span><b className="n">{h(semana)}</b><span className="small muted">de {meta} h</span></Link>
        <div className="card stat"><span className="muted small">Tarefas por fazer</span><b className="n">{(tarefas ?? []).filter((t) => !t.feita).length + (tarefasProd ?? []).length}</b><span className="small muted">{(tarefasProd ?? []).length ? `${(tarefasProd ?? []).length} da produção` : 'pessoais'}</span></div>
        <div className="card stat"><span className="muted small">Próximas datas</span><b className="n">{(datas ?? []).length}</b><span className="small muted">nos próximos 45 dias</span></div>
        <div className="card stat"><span className="muted small">Projetos que giro</span><b className="n">{(geridos ?? []).length}</b><span className="small muted">em aberto</span></div>
      </div>
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <section className="card"><h2>As minhas tarefas</h2><Tarefas tarefas={(tarefas ?? []) as { id: number; texto: string; feita: boolean; prazo: string | null }[]} hoje={hoje} /></section>
        <section className="card"><h2>Notas</h2><Notas inicial={nota?.texto ?? ''} /></section>
        {producao && (
          <section className="card">
            <h2>Da produção</h2>
            {(tarefasProd ?? []).length > 0 && <><div className="small muted" style={{ fontWeight: 600 }}>Tarefas atribuídas a mim</div>
              <table className="small"><tbody>{(tarefasProd ?? []).map((t) => <tr key={t.id}><td><Link href={linkProj(t.projeto_id, 'calendario')}>{t.titulo}</Link><div className="muted">{nomeP(t.projeto)}</div></td><td className={`r n ${t.prazo && t.prazo < hoje ? 'alerta' : 'muted'}`} style={{ whiteSpace: 'nowrap' }}>{t.prazo ? curta(t.prazo) : ''}</td></tr>)}</tbody></table></>}
            {(datas ?? []).length > 0 && <><div className="small muted" style={{ fontWeight: 600, marginTop: 10 }}>Datas em que estou</div>
              <table className="small"><tbody>{(datas ?? []).map((m) => <tr key={m.id}><td className="n" style={{ whiteSpace: 'nowrap' }}><b>{curta(String(m.inicio).slice(0, 10))}</b>{m.hora_inicio ? ` · ${String(m.hora_inicio).slice(0, 5)}` : ''}</td><td><Link href={linkProj(m.projeto_id, 'calendario')}>{m.nome}</Link><div className="muted">{nomeP(m.projeto)}</div></td></tr>)}</tbody></table></>}
            {(geridos ?? []).length > 0 && <><div className="small muted" style={{ fontWeight: 600, marginTop: 10 }}>Projetos que giro</div>
              <div className="chips" style={{ marginTop: 4 }}>{(geridos ?? []).map((p) => <Link key={p.id} className="chip" href={linkProj(p.id)}>{p.nome}</Link>)}</div></>}
            {!(tarefasProd ?? []).length && !(datas ?? []).length && !(geridos ?? []).length && <p className="muted small">Nada atribuído a ti na produção.</p>}
          </section>
        )}
        <section className="card"><h2>Links</h2><Links links={(links ?? []) as { id: number; titulo: string; url: string }[]} /></section>
      </div>
    </>
  );
}
