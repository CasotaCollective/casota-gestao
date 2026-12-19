'use client';
import { useMemo, useState, useTransition } from 'react';
import { mudarEstadoProjeto, renomearProjetoConfig, novoProjetoConfig, novaAtividadeConfig } from './actions';
import { CorProjeto } from '../projetos/[id]/CorProjeto';
import { normalizar } from '@/lib/pesquisa';

type Proj = { id: string; nome: string; estado: string; exercicio_origem: number; cor?: string | null };
const ESTADOS: [string, string][] = [['sem_orcamento', 'Sem orçamento'], ['em_orcamento', 'Em orçamento'], ['adjudicado', 'Adjudicado'], ['em_producao', 'Em produção'], ['concluido', 'Concluído'], ['cancelado', 'Cancelado']];
const naLista = (e: string) => e !== 'concluido' && e !== 'cancelado';

function Linha({ p }: { p: Proj }) {
  const [estado, setEstado] = useState(p.estado);
  const [nome, setNome] = useState(p.nome);
  const [editar, setEditar] = useState(false);
  const [erro, setErro] = useState('');
  const [pend, start] = useTransition();
  const mudar = (e: string) => { const antes = estado; setEstado(e); setErro(''); start(async () => { const r = await mudarEstadoProjeto(p.id, e); if (r.erro) { setEstado(antes); setErro(r.erro); } }); };
  const guardarNome = () => start(async () => { setErro(''); const r = await renomearProjetoConfig(p.id, nome); if (r.erro) setErro(r.erro); else setEditar(false); });
  return (
    <tr style={{ opacity: naLista(estado) ? 1 : 0.55 }}>
      <td>
        {editar
          ? <div style={{ display: 'flex', gap: 6 }}><input value={nome} autoFocus onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') guardarNome(); if (e.key === 'Escape') { setNome(p.nome); setEditar(false); } }} />
              <button className="btn sm pri" disabled={pend} onClick={guardarNome}>Guardar</button><button className="btn sm" onClick={() => { setNome(p.nome); setEditar(false); }}>Cancelar</button></div>
          : <><CorProjeto id={p.id} cor={p.cor ?? null} /><strong>{nome}</strong> <button className="lnk" style={{ fontSize: 13, marginLeft: 6 }} onClick={() => setEditar(true)}>Mudar nome</button></>}
        <div className="small muted">{p.id}</div>
        {erro && <div className="erro small">{erro}</div>}
      </td>
      <td>{p.exercicio_origem}</td>
      <td><select value={estado} disabled={pend} onChange={(e) => mudar(e.target.value)}>{ESTADOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></td>
      <td className="small">{naLista(estado) ? <span className="ok">Sim</span> : <span className="muted">Não</span>}</td>
    </tr>
  );
}

function NovoProjeto() {
  const [nome, setNome] = useState('');
  const [parecidos, setParecidos] = useState<{ id: string; nome: string }[]>([]);
  const [msg, setMsg] = useState<{ ok?: string; erro?: string }>({});
  const [pend, start] = useTransition();
  const criar = (forcar: boolean) => start(async () => {
    setMsg({});
    const r = await novoProjetoConfig(nome, forcar);
    if (r.erro) setMsg({ erro: r.erro });
    else if (r.parecidos) setParecidos(r.parecidos);
    else { setMsg({ ok: `Projeto criado: ${r.id}` }); setNome(''); setParecidos([]); }
  });
  return (
    <div style={{ marginTop: 12 }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <input value={nome} onChange={(e) => { setNome(e.target.value); setParecidos([]); }} onKeyDown={(e) => { if (e.key === 'Enter' && nome.trim()) criar(false); }} placeholder="Nome do novo projeto, ex.: Videoclipe Maré Alta" style={{ maxWidth: 340 }} />
        <button className="btn sm" disabled={pend || !nome.trim()} onClick={() => criar(false)}>+ Acrescentar projeto</button>
        {msg.ok && <span className="ok small">{msg.ok}</span>}{msg.erro && <span className="erro small">{msg.erro}</span>}
      </div>
      {parecidos.length > 0 && (
        <div className="aviso warn small" style={{ marginTop: 8, display: "block" }}>
          Já há projetos com nomes parecidos: {parecidos.map((x) => `«${x.nome}»`).join(', ')}. Se for um destes, não é preciso criar outro.
          <div style={{ marginTop: 6 }}><button className="btn sm" disabled={pend} onClick={() => criar(true)}>É outro projeto, criar «{nome.trim()}»</button></div>
        </div>
      )}
    </div>
  );
}

export function Projetos({ projetos }: { projetos: Proj[] }) {
  const [todos, setTodos] = useState(false);
  const [q, setQ] = useState('');
  const lista = useMemo(() => {
    const ps = normalizar(q).split(' ').filter(Boolean);
    return projetos.filter((p) => (todos || naLista(p.estado)) && ps.every((w) => normalizar(`${p.nome} ${p.id}`).includes(w)));
  }, [projetos, todos, q]);
  const ativos = projetos.filter((p) => naLista(p.estado)).length;
  return (
    <>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
        <button className={`chip ${!todos ? 'on' : ''}`} onClick={() => setTodos(false)}>Na lista das horas ({ativos})</button>
        <button className={`chip ${todos ? 'on' : ''}`} onClick={() => setTodos(true)}>Todos ({projetos.length})</button>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Procurar projeto…" style={{ maxWidth: 240, marginLeft: 'auto' }} />
      </div>
      <div className="tabela" style={{ maxHeight: 420, overflowY: 'auto' }}>
        <table><thead><tr><th>Projeto</th><th>Ano</th><th>Estado</th><th>Na lista das horas</th></tr></thead>
          <tbody>{lista.map((p) => <Linha key={p.id} p={p} />)}
            {!lista.length && <tr><td colSpan={4} className="muted small">Nenhum projeto.</td></tr>}</tbody></table>
      </div>
      <NovoProjeto />
    </>
  );
}

export function NovaAtividade() {
  const [nome, setNome] = useState('');
  const [msg, setMsg] = useState<{ ok?: string; erro?: string }>({});
  const [pend, start] = useTransition();
  const criar = () => start(async () => { setMsg({}); const r = await novaAtividadeConfig(nome); if (r.erro) setMsg({ erro: r.erro }); else { setMsg({ ok: 'Categoria acrescentada.' }); setNome(''); } });
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10, flexWrap: 'wrap' }}>
      <input value={nome} onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && nome.trim()) criar(); }} placeholder="Nova categoria interna, ex.: Formação" style={{ maxWidth: 260 }} />
      <button className="btn sm" disabled={pend || !nome.trim()} onClick={criar}>+ Acrescentar categoria interna</button>
      {msg.ok && <span className="ok small">{msg.ok}</span>}{msg.erro && <span className="erro small">{msg.erro}</span>}
    </div>
  );
}
