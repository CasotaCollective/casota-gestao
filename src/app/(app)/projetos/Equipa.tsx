import Link from 'next/link';
import type { SupabaseClient } from '@supabase/supabase-js';
import { eur, h, num } from '@/lib/formato';
import { curta } from '@/lib/datas';
import { palavras, normalizar } from '@/lib/pesquisa';
import { ESTADO_PROJ } from '@/lib/projetos';

const LOCK = <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ marginRight: 5, verticalAlign: -1 }}><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>;

/** Projetos para quem não é sócio: horas gastas e previstas, gastos de produção e próxima data. Sem valores de venda. */
export async function ProjetosEquipa({ sb, sp }: { sb: SupabaseClient; sp: { q?: string; estado?: string } }) {
  const [{ data: projs }, { data: res }] = await Promise.all([
    sb.from('projeto').select('id, nome, estado, cor, fechado_em, gestor:pessoa!projeto_gestor_id_fkey(nome)').order('nome'),
    sb.rpc('producao_resumo'),
  ]);
  const por = new Map(((res ?? []) as { projeto_id: string; horas: number; horas_previstas: number | null; custos_previstos: number | null; gasto: number; proxima: string | null }[]).map((r) => [r.projeto_id, r]));
  const todos = sp.estado === 'todos';
  const ps = palavras(sp.q ?? '');
  const lista = (projs ?? [])
    .filter((p) => todos || (['adjudicado', 'em_producao'].includes(p.estado) && !p.fechado_em))
    .filter((p) => ps.every((w) => normalizar(`${p.nome} ${p.id}`).includes(w)))
    .map((p) => ({ p, r: por.get(p.id) }))
    .sort((a, b) => (a.r?.proxima ?? '9999').localeCompare(b.r?.proxima ?? '9999') || a.p.nome.localeCompare(b.p.nome, 'pt'));
  const barra = (usado: number, total: number) => <div className={`barra ${usado > total ? 'mais' : 'ok'}`}><i style={{ width: `${Math.min(usado / total, 1) * 100}%` }} /></div>;
  return (
    <>
      <div className="cab">
        <div><h1>Projetos</h1><div className="muted">Horas gastas e previstas e gastos de produção de cada projeto. Abre um projeto para o calendário, a equipa, as call sheets e o resto.</div></div>
        <div className="chips">
          <Link className={`chip ${!todos ? 'on' : ''}`} href="/projetos">Em curso</Link>
          <Link className={`chip ${todos ? 'on' : ''}`} href="/projetos?estado=todos">Todos</Link>
        </div>
      </div>
      <form className="card" style={{ display: 'flex', gap: 10, alignItems: 'end', marginBottom: 16 }}>
        {todos && <input type="hidden" name="estado" value="todos" />}
        <div className="campo" style={{ flex: 1 }}><span className="rot">Procurar</span><input name="q" defaultValue={sp.q ?? ''} placeholder="Nome do projeto" /></div>
        <button className="btn">Ver</button>
      </form>
      <div className="card tabela">
        <table className="small">
          <thead><tr><th>Projeto</th><th style={{ minWidth: 180 }}>Horas</th><th style={{ minWidth: 180 }}>Gastos de produção</th><th className="r">Próxima data</th></tr></thead>
          <tbody>
            {lista.map(({ p, r }) => {
              const est = ESTADO_PROJ[p.estado] ?? { nome: p.estado, cls: '' };
              const gestor = ((Array.isArray(p.gestor) ? p.gestor[0] : p.gestor) as { nome: string } | null)?.nome;
              const hh = num(r?.horas), prev = r?.horas_previstas == null ? null : num(r.horas_previstas);
              const g = num(r?.gasto), cp = r?.custos_previstos == null ? null : num(r.custos_previstos);
              return (
                <tr key={p.id} className={p.fechado_em ? 'fechado' : undefined}>
                  <td>{p.cor && <span className="ponto" style={{ background: p.cor }} />}<Link href={`/producao/${encodeURIComponent(p.id)}`}><b>{p.nome}</b></Link> {p.fechado_em ? <span className="carimbo pequeno">{LOCK}Fechado</span> : <span className={`tag ${est.cls}`}>{est.nome}</span>}
                    {gestor && <div className="muted">gestor: {gestor}</div>}</td>
                  <td>{prev ? <>{barra(hh, prev)}<span className={hh > prev ? 'alerta' : 'muted'}>{h(hh)} de {h(prev)}</span></> : <span className="muted">{h(hh)}</span>}</td>
                  <td>{cp ? <>{barra(g, cp)}<span className={g > cp ? 'alerta' : 'muted'}>{eur(g)} de {eur(cp)}</span></> : <span className="muted">{g ? eur(g) : '—'}</span>}</td>
                  <td className="r n muted">{r?.proxima ? curta(r.proxima) : ''}</td>
                </tr>
              );
            })}
            {!lista.length && <tr><td colSpan={4} className="muted">Nenhum projeto.</td></tr>}
          </tbody>
        </table>
        <p className="small muted" style={{ marginBottom: 0 }}>Gastos de produção: o lançado nas despesas comparado com o previsto no orçamento para compras, alugueres, subcontratações e direitos de terceiros (sem IVA).</p>
      </div>
    </>
  );
}
