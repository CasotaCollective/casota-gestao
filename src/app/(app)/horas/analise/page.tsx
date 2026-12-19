import { palavras, realces } from '@/lib/pesquisa';
import Link from 'next/link';
import { sessao, eSocio } from '@/lib/sessao';
import { hojeLisboa, curta } from '@/lib/datas';
import { h, num } from '@/lib/formato';

type SP = Promise<{ ver?: string; q?: string; pessoa?: string; projeto?: string; ano?: string }>;
const nomeDe = (x: unknown) => (Array.isArray(x) ? x[0]?.nome : (x as { nome?: string } | null)?.nome) ?? '';
const FASES = ['Pré-produção', 'Produção', 'Pós-produção'];

export default async function Analise({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { sb, pessoa } = await sessao();
  if (!pessoa) return null;
  const socio = eSocio(pessoa);
  const ano = Number(sp.ano) || Number(hojeLisboa().slice(0, 4));
  const ver = sp.ver === 'projetos' ? 'projetos' : 'pesquisa';
  const pessoaId = socio ? sp.pessoa || '' : pessoa.id;
  const [{ data: pessoas }, { data: projetos }] = await Promise.all([
    sb.from('pessoa').select('id, nome').eq('ativo', true).order('nome'),
    sb.from('projeto').select('id, nome').order('nome'),
  ]);
  const link = (o: Record<string, string | undefined>) => `/horas/analise?${new URLSearchParams(Object.entries({ ver, q: sp.q, pessoa: sp.pessoa, projeto: sp.projeto, ano: String(ano), ...o }).filter(([, v]) => v) as [string, string][])}`;

  let q = sb.from('registo_horas').select('id, data, horas, fase, tarefa, pessoa_id, projeto_id, atividade_id, pessoa:pessoa!registo_horas_pessoa_id_fkey(nome), projeto(nome), atividade_interna(nome)')
    .gte('data', `${ano}-01-01`).lte('data', `${ano}-12-31`);
  if (pessoaId) q = q.eq('pessoa_id', pessoaId);
  if (sp.projeto) q = q.eq('projeto_id', sp.projeto);
  const busca = (sp.q ?? '').trim();
  const ps = palavras(busca);
  if (ver === 'pesquisa') for (const w of ps) q = q.ilike('pesquisa', `%${w}%`);
  const precisa = ver === 'projetos' || busca || sp.projeto || pessoaId;
  const { data: regs, error: erroRegs } = ver === 'pesquisa' && precisa ? await q.order('data', { ascending: false }).limit(500) : { data: [], error: null };
  if (erroRegs) throw new Error(`Não foi possível ler as horas: ${erroRegs.message}`);
  const { data: agrup } = ver === 'projetos'
    ? await sb.rpc('horas_agrupadas', { p_de: `${ano}-01-01`, p_ate: `${ano}-12-31`, p_pessoa: pessoaId || null, p_projeto: sp.projeto || null })
    : { data: [] };
  const lista = (regs ?? []).map((r) => ({ ...r, horas: num(r.horas), quem: nomeDe(r.pessoa), onde: r.projeto_id ? nomeDe(r.projeto) : nomeDe(r.atividade_interna) }));
  // agrupamento (feito na base de dados): por projeto (de uma pessoa ou de todos) ou, se um projeto está escolhido, por pessoa
  const grupos = new Map<string, { nome: string; fases: number[]; total: number; interno: boolean; id?: string }>();
  for (const r of (agrup ?? []) as { grupo: string; projeto_id: string | null; interno: boolean; fase: string | null; horas: number }[]) {
    const g = grupos.get(r.grupo) ?? { nome: r.grupo, fases: [0, 0, 0, 0], total: 0, interno: r.interno, id: r.projeto_id ?? undefined };
    const i = FASES.indexOf(r.fase ?? ''); const x = num(r.horas); g.fases[i < 0 ? 3 : i] += x; g.total += x; grupos.set(r.grupo, g);
  }
  const total = ver === 'projetos' ? [...grupos.values()].reduce((a, g) => a + g.total, 0) : lista.reduce((a, r) => a + r.horas, 0);
  const ordenados = [...grupos.values()].sort((a, b) => b.total - a.total);
  const destaque = (t: string) => {
    if (!ps.length || !t) return t;
    return <>{realces(t, ps).map((x, i) => x.on ? <mark key={i}>{x.t}</mark> : x.t)}</>;
  };

  return (
    <>
      <div className="cab">
        <div><div className="small muted"><Link href="/horas">Horas</Link></div><h1>{ver === 'pesquisa' ? 'Pesquisar horas' : 'Horas por projeto'}</h1></div>
        <div className="chips">
          <Link className={`chip ${ver === 'pesquisa' ? 'on' : ''}`} href={link({ ver: 'pesquisa' })}>Pesquisar descrições</Link>
          <Link className={`chip ${ver === 'projetos' ? 'on' : ''}`} href={link({ ver: 'projetos', q: undefined })}>Por pessoa e projeto</Link>
          <a className="btn sm" href={`/api/exportar/horas?${new URLSearchParams(Object.entries({ ano: String(ano), pessoa: pessoaId || undefined, projeto: sp.projeto }).filter(([, v]) => v) as [string, string][])}`} title="Todas as horas do ano (da pessoa e do projeto escolhidos)">Exportar Excel</a>
        </div>
      </div>
      <form className="card form" style={{ marginBottom: 16 }} action="/horas/analise">
        <input type="hidden" name="ver" value={ver} />
        <div className="lin">
          {ver === 'pesquisa' && <div className="campo" style={{ gridColumn: 'span 2' }}><span className="rot">Procurar no «o que fizeste»</span><input name="q" defaultValue={busca} placeholder="ex.: montagem, casting, reunião…" autoFocus /></div>}
          {socio && <div className="campo"><span className="rot">Pessoa</span><select name="pessoa" defaultValue={sp.pessoa ?? ''}><option value="">Toda a equipa</option>{(pessoas ?? []).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></div>}
          <div className="campo"><span className="rot">Projeto</span><select name="projeto" defaultValue={sp.projeto ?? ''}><option value="">Todos</option>{(projetos ?? []).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></div>
          <div className="campo"><span className="rot">Ano</span><select name="ano" defaultValue={String(ano)}>{[ano + 1, ano, ano - 1].map((a) => <option key={a}>{a}</option>)}</select></div>
        </div>
        <div><button className="btn pri sm">{ver === 'pesquisa' ? 'Procurar' : 'Ver'}</button></div>
      </form>

      {ver === 'pesquisa' ? (
        <div className="card tabela">
          {!precisa ? <p className="muted">Escreve uma palavra, ou escolhe uma pessoa ou um projeto.</p> : !lista.length ? <p className="muted">Nada encontrado.</p> : (
            <>
              <p className="small muted" style={{ marginTop: 0 }}>{lista.length}{lista.length === 500 ? '+' : ''} registos · {h(total)}</p>
              <table><thead><tr><th>Data</th><th>Pessoa</th><th>Projeto</th><th>O que fez</th><th className="r">Horas</th></tr></thead>
                <tbody>{lista.map((r) => (
                  <tr key={r.id}><td className="small n">{curta(r.data)}</td><td className="small">{r.quem}</td><td className="small">{r.onde}{r.fase && <div className="muted">{r.fase}</div>}</td>
                    <td className="small" style={{ whiteSpace: 'pre-wrap' }}>{destaque(r.tarefa ?? '')}</td><td className="r n">{String(r.horas).replace('.', ',')}</td></tr>))}
                </tbody></table>
            </>
          )}
        </div>
      ) : (
        <div className="card tabela">
          <h2 style={{ marginTop: 0 }}>{sp.projeto ? `${(projetos ?? []).find((p) => p.id === sp.projeto)?.nome ?? ''} · por pessoa` : pessoaId ? `${(pessoas ?? []).find((p) => p.id === pessoaId)?.nome ?? pessoa.nome} · por projeto` : 'Toda a equipa · por projeto'} · {ano}</h2>
          {!ordenados.length ? <p className="muted">Sem horas.</p> : (
            <table><thead><tr><th>{sp.projeto ? 'Pessoa' : 'Projeto / atividade'}</th><th className="r">Pré</th><th className="r">Produção</th><th className="r">Pós</th><th className="r">Sem fase</th><th className="r">Total</th><th className="r">%</th></tr></thead>
              <tbody>{ordenados.map((g) => (
                <tr key={g.nome}>
                  <td>{g.id ? <Link href={link({ projeto: g.id, pessoa: undefined })}>{g.nome}</Link> : g.nome}{g.interno && <span className="tag" style={{ marginLeft: 6 }}>interno</span>}</td>
                  {g.fases.map((x, i) => <td key={i} className="r n muted">{x ? String(Math.round(x * 100) / 100).replace('.', ',') : ''}</td>)}
                  <td className="r n"><b>{h(g.total)}</b></td><td className="r n small">{total ? Math.round((g.total / total) * 100) : 0}%</td>
                </tr>))}
                <tr><td className="muted small">Total</td><td colSpan={4} /><td className="r n"><b>{h(total)}</b></td><td /></tr>
              </tbody></table>
          )}
          {sp.projeto && <p className="small" style={{ marginBottom: 0 }}><Link href={link({ projeto: undefined })}>‹ Voltar a todos os projetos</Link></p>}
        </div>
      )}
    </>
  );
}
