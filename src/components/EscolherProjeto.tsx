'use client';
import { useMemo, useRef, useState } from 'react';
import { normalizar } from '@/domain/projetos';

export interface OpcaoProjeto { id: string; nome: string; aliases?: string[] }
export interface OpcaoAtividade { id: string; nome: string; ausencia?: boolean }
export type Escolha = { tipo: 'projeto' | 'atividade'; id: string; nome: string } | null;
type ResultadoCriar = { id?: string; parecidos?: { id: string; nome: string }[]; erro?: string };

/** Escolhe um projeto (por ID, nunca texto livre) ou uma atividade interna. Permite criar um projeto novo,
 *  avisando se o nome é igual ou parecido com um que já existe. */
export function EscolherProjeto({ projetos, atividades, valor, onChange, criar, comAtividades = true, placeholder = 'Procurar projeto…' }: {
  projetos: OpcaoProjeto[]; atividades: OpcaoAtividade[]; valor: Escolha; onChange: (e: Escolha) => void;
  criar?: (nome: string, forcar: boolean) => Promise<ResultadoCriar>; comAtividades?: boolean; placeholder?: string;
}) {
  const [q, setQ] = useState('');
  const [aberto, setAberto] = useState(false);
  const [novo, setNovo] = useState<{ nome: string; parecidos?: { id: string; nome: string }[]; erro?: string; aCriar?: boolean } | null>(null);
  const extra = useRef<OpcaoProjeto[]>([]);

  const lista = useMemo(() => {
    const n = normalizar(q);
    const todos = [...extra.current, ...projetos];
    const ps = todos.filter((p) => !n || normalizar(p.nome).includes(n) || (p.aliases ?? []).some((a) => normalizar(a).includes(n))).slice(0, 30);
    const as = comAtividades ? atividades.filter((a) => !n || normalizar(a.nome).includes(n)) : [];
    return { ps, as };
  }, [q, projetos, atividades, comAtividades]);

  const escolher = (e: Escolha) => { onChange(e); setAberto(false); setQ(''); setNovo(null); };

  async function criarNovo(forcar: boolean) {
    if (!criar || !novo) return;
    setNovo({ ...novo, aCriar: true, erro: undefined });
    const r = await criar(novo.nome, forcar);
    if (r.erro) setNovo({ ...novo, aCriar: false, erro: r.erro });
    else if (r.parecidos) setNovo({ ...novo, aCriar: false, parecidos: r.parecidos });
    else if (r.id) { extra.current = [{ id: r.id, nome: novo.nome.trim() }, ...extra.current]; escolher({ tipo: 'projeto', id: r.id, nome: novo.nome.trim() }); }
  }

  if (valor && !aberto) return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
      <div style={{ flex: 1, padding: '8px 10px', border: '1px solid var(--line)', borderRadius: 8, background: 'var(--soft)' }}>
        <b>{valor.nome}</b> <span className="tag">{valor.tipo === 'projeto' ? 'projeto' : 'atividade interna'}</span>
      </div>
      <button type="button" className="btn sm" onClick={() => setAberto(true)}>Mudar</button>
    </div>
  );

  if (novo) return (
    <div className="card" style={{ padding: 12, display: 'grid', gap: 8 }}>
      <b>Novo projeto</b>
      <input autoFocus value={novo.nome} onChange={(e) => setNovo({ nome: e.target.value })} placeholder="Nome do projeto (ex.: Videoclipe Maré Alta)" />
      {novo.parecidos && (
        <div className="small">
          <p className="alerta" style={{ margin: '4px 0' }}>Já existem projetos com nomes parecidos. É algum destes?</p>
          {novo.parecidos.map((p) => <div key={p.id}><button type="button" className="lnk" onClick={() => escolher({ tipo: 'projeto', id: p.id, nome: p.nome })}>Sim, é «{p.nome}»</button></div>)}
        </div>
      )}
      {novo.erro && <p className="erro small" style={{ margin: 0 }}>{novo.erro}</p>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="btn pri sm" disabled={!novo.nome.trim() || novo.aCriar} onClick={() => criarNovo(!!novo.parecidos)}>
          {novo.parecidos ? `Não, criar «${novo.nome.trim()}»` : 'Criar projeto'}
        </button>
        <button type="button" className="btn sm" onClick={() => setNovo(null)}>Cancelar</button>
      </div>
      <p className="muted small" style={{ margin: 0 }}>O nome pode ser corrigido mais tarde, no orçamento ou na ficha do projeto, sem perder as horas.</p>
    </div>
  );

  return (
    <div className="sel">
      <input value={q} placeholder={placeholder} onFocus={() => setAberto(true)} onChange={(e) => { setQ(e.target.value); setAberto(true); }}
        onBlur={() => setTimeout(() => setAberto(false), 150)} />
      {aberto && (
        <div className="sel-lista">
          {lista.ps.map((p) => (
            <button type="button" key={p.id} onMouseDown={(e) => e.preventDefault()} onClick={() => escolher({ tipo: 'projeto', id: p.id, nome: p.nome })}>
              {p.nome}
              {q && (p.aliases ?? []).some((a) => normalizar(a).includes(normalizar(q))) && !normalizar(p.nome).includes(normalizar(q)) &&
                <div className="sub">antes: {(p.aliases ?? []).find((a) => normalizar(a).includes(normalizar(q)))}</div>}
            </button>
          ))}
          {lista.as.length > 0 && <div className="sub" style={{ padding: '6px 10px', borderTop: '1px solid var(--line)' }}>Atividades internas</div>}
          {lista.as.map((a) => (
            <button type="button" key={a.id} onMouseDown={(e) => e.preventDefault()} onClick={() => escolher({ tipo: 'atividade', id: a.id, nome: a.nome })}>
              {a.nome}{a.ausencia && <span className="sub"> · ausência</span>}
            </button>
          ))}
          {!lista.ps.length && !lista.as.length && <div className="sub" style={{ padding: 10 }}>Nada encontrado.</div>}
          {criar && (
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => setNovo({ nome: q })} style={{ borderTop: '1px solid var(--line)', color: 'var(--acc)' }}>
              + Novo projeto{q ? ` «${q}»` : ''}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
