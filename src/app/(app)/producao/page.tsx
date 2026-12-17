import Link from 'next/link';
import { sessao } from '@/lib/sessao';
import { hojeLisboa, curta, somarDias } from '@/lib/datas';
import { Cronograma } from '@/components/Cronograma';
import { corDe } from '@/lib/producao';

export default async function Producao({ searchParams }: { searchParams: Promise<{ todos?: string }> }) {
  const sp = await searchParams;
  const { sb, pessoa } = await sessao();
  if (!pessoa || !['socio', 'colaboradora', 'producao'].includes(pessoa.perfil)) return <div className="card"><p className="muted">Sem acesso à produção.</p></div>;
  const hoje = hojeLisboa();
  const [{ data: projs }, { data: marcos }, { data: tarefas }, { data: callsheets }] = await Promise.all([
    sb.from('projeto').select('id, nome, estado, exercicio_origem').order('nome'),
    sb.from('marco').select('id, projeto_id, nome, tipo, inicio, fim, local, feito, cor').gte('inicio', somarDias(hoje, -1)).lte('inicio', somarDias(hoje, 90)).order('inicio'),
    sb.from('tarefa').select('id, projeto_id, titulo, prazo, feita, responsavel').eq('feita', false),
    sb.from('callsheet').select('id, projeto_id, data, titulo').gte('data', hoje).order('data'),
  ]);
  const nome = new Map((projs ?? []).map((p) => [p.id, p.nome]));
  const comProducao = new Set([...(marcos ?? []).map((m) => m.projeto_id), ...(tarefas ?? []).map((t) => t.projeto_id), ...(callsheets ?? []).map((c) => c.projeto_id)]);
  const lista = (projs ?? []).filter((p) => sp.todos ? true : ['adjudicado', 'em_producao'].includes(p.estado) || comProducao.has(p.id));
  const minhas = (tarefas ?? []).filter((t) => t.responsavel === pessoa.id).sort((a, b) => String(a.prazo ?? '9').localeCompare(String(b.prazo ?? '9')));

  return (
    <>
      <div className="cab">
        <div><h1>Produção</h1><div className="muted">Calendário, tarefas, equipa, locais, call sheets, shotlist e casting de cada projeto.</div></div>
        <div className="chips">
          <Link className={`chip ${!sp.todos ? 'on' : ''}`} href="/producao">Em curso</Link>
          <Link className={`chip ${sp.todos ? 'on' : ''}`} href="/producao?todos=1">Todos os projetos</Link>
        </div>
      </div>
      <section className="card" style={{ marginBottom: 16 }}>
        <h2>Cronograma dos próximos 3 meses</h2>
        <Cronograma hoje={hoje} vazio="Sem datas marcadas nos projetos." itens={(marcos ?? []).map((m) => ({ id: m.id, nome: nome.get(m.projeto_id) ?? m.projeto_id, sub: m.nome, inicio: String(m.inicio).slice(0, 10), fim: m.fim ? String(m.fim).slice(0, 10) : null, cor: corDe(m.cor, m.tipo), feito: m.feito, href: `/producao/${encodeURIComponent(m.projeto_id)}?sec=calendario` }))} />
      </section>
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <section className="card">
          <h2>Próximos 90 dias</h2>
          {(marcos ?? []).length === 0 && (callsheets ?? []).length === 0 && <p className="muted small" style={{ margin: 0 }}>Sem datas marcadas. Marcam-se no Calendário de cada projeto.</p>}
          <table className="small"><tbody>
            {[...(marcos ?? []).map((m) => ({ d: String(m.inicio).slice(0, 10), fim: m.fim ? String(m.fim).slice(0, 10) : null, t: m.nome, tipo: m.tipo, p: m.projeto_id, local: m.local, sec: 'calendario' })),
              ...(callsheets ?? []).map((c) => ({ d: c.data as string, fim: null, t: `Call sheet${c.titulo ? ` · ${c.titulo}` : ''}`, tipo: 'Rodagem', p: c.projeto_id, local: null, sec: 'callsheets' }))]
              .sort((a, b) => a.d.localeCompare(b.d)).map((x, i) => (
                <tr key={i}><td className="n" style={{ whiteSpace: 'nowrap' }}><b>{curta(x.d)}</b>{x.fim && x.fim !== x.d ? ` – ${curta(x.fim)}` : ''}</td>
                  <td><Link href={`/producao/${encodeURIComponent(x.p)}?sec=${x.sec}`}>{x.t}</Link><div className="muted">{nome.get(x.p)}{x.tipo ? ` · ${x.tipo}` : ''}{x.local ? ` · ${x.local}` : ''}</div></td></tr>
              ))}
          </tbody></table>
        </section>
        <section className="card">
          <h2>As minhas tarefas</h2>
          {!minhas.length && <p className="muted small" style={{ margin: 0 }}>Sem tarefas atribuídas.</p>}
          <table className="small"><tbody>
            {minhas.map((t) => <tr key={t.id}><td><Link href={`/producao/${encodeURIComponent(t.projeto_id)}?sec=calendario`}>{t.titulo}</Link><div className="muted">{nome.get(t.projeto_id)}</div></td>
              <td className={`r n ${t.prazo && t.prazo < hoje ? 'erro' : 'muted'}`} style={{ whiteSpace: 'nowrap' }}>{t.prazo ? curta(t.prazo) : ''}</td></tr>)}
          </tbody></table>
        </section>
      </div>
      <section className="card tabela" style={{ marginTop: 16 }}>
        <h2>Projetos</h2>
        <table className="small"><tbody>
          {lista.map((p) => {
            const abertas = (tarefas ?? []).filter((t) => t.projeto_id === p.id).length;
            const prox = (marcos ?? []).find((m) => m.projeto_id === p.id);
            return <tr key={p.id}><td><Link href={`/producao/${encodeURIComponent(p.id)}`}><b>{p.nome}</b></Link><div className="muted">{p.id}</div></td>
              <td className="muted">{prox ? `${curta(String(prox.inicio).slice(0, 10))} · ${prox.nome}` : ''}</td>
              <td className="r muted">{abertas ? `${abertas} ${abertas === 1 ? 'tarefa' : 'tarefas'} por fazer` : ''}</td></tr>;
          })}
          {!lista.length && <tr><td className="muted">Nenhum projeto em curso. Em «Todos os projetos» aparecem os outros.</td></tr>}
        </tbody></table>
      </section>
    </>
  );
}
