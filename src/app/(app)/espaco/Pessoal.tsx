'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { EscolherData } from '@/components/EscolherData';
import { novaTarefa, marcarTarefa, editarTarefa, apagarTarefa, limparFeitas, guardarNotas, novoLink, apagarLink } from './actions';

type Tarefa = { id: number; texto: string; feita: boolean; prazo: string | null };
const curta = (d: string) => new Intl.DateTimeFormat('pt-PT', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z')).replace('.', '');

export function Tarefas({ tarefas, hoje }: { tarefas: Tarefa[]; hoje: string }) {
  const [texto, setTexto] = useState('');
  const [prazo, setPrazo] = useState('');
  const [comPrazo, setComPrazo] = useState(false);
  const [editar, setEditar] = useState<number | null>(null);
  const [verFeitas, setVerFeitas] = useState(false);
  const [erro, setErro] = useState('');
  const [p, start] = useTransition();
  const router = useRouter();
  const correr = (fn: () => Promise<{ erro?: string }>, depois?: () => void) => start(async () => { setErro(''); const r = await fn(); if (r.erro) setErro(r.erro); else { depois?.(); router.refresh(); } });
  const porFazer = tarefas.filter((t) => !t.feita).sort((a, b) => (a.prazo ?? '9999').localeCompare(b.prazo ?? '9999'));
  const feitas = tarefas.filter((t) => t.feita);
  const linha = (t: Tarefa) => (
    <li key={t.id} className={`todo ${t.feita ? 'feita' : ''}`}>
      <input type="checkbox" checked={t.feita} disabled={p} onChange={(e) => correr(() => marcarTarefa(t.id, e.target.checked))} aria-label="Feita" />
      {editar === t.id
        ? <EditarTarefa t={t} onFim={() => setEditar(null)} correr={correr} />
        : <span className="todo-t" onDoubleClick={() => setEditar(t.id)}>{t.texto}
            {t.prazo && <span className={`tag ${!t.feita && t.prazo < hoje ? 'warn' : ''}`} style={{ marginLeft: 8 }}>{t.prazo < hoje && !t.feita ? 'atrasada · ' : ''}{curta(t.prazo)}</span>}</span>}
      {editar !== t.id && <span className="todo-acoes"><button className="lnk small" onClick={() => setEditar(t.id)}>Editar</button><button className="lnk small erro" disabled={p} onClick={() => correr(() => apagarTarefa(t.id))}>Apagar</button></span>}
    </li>
  );
  return (
    <div>
      <form className="todo-novo" onSubmit={(e) => { e.preventDefault(); if (texto.trim()) correr(() => novaTarefa(texto, comPrazo ? prazo : null), () => { setTexto(''); setPrazo(''); setComPrazo(false); }); }}>
        <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nova tarefa… (Enter para juntar)" />
        <button type="button" className={`chip ${comPrazo ? 'on' : ''}`} onClick={() => { setComPrazo(!comPrazo); if (!prazo) setPrazo(hoje); }}>Prazo</button>
        <button className="btn sm pri" disabled={p || !texto.trim()}>Juntar</button>
      </form>
      {comPrazo && <div style={{ maxWidth: 220, margin: '6px 0' }}><EscolherData valor={prazo || hoje} onChange={setPrazo} /></div>}
      {erro && <p className="erro small">{erro}</p>}
      <ul className="todos">{porFazer.map(linha)}</ul>
      {!porFazer.length && <p className="muted small">Nada por fazer. 🎉</p>}
      {feitas.length > 0 && (
        <div className="small" style={{ marginTop: 8 }}>
          <button className="lnk small" onClick={() => setVerFeitas(!verFeitas)}>{verFeitas ? 'Esconder' : 'Ver'} as {feitas.length} feitas</button>
          {verFeitas && <> · <button className="lnk small" disabled={p} onClick={() => { if (confirm('Apagar as tarefas feitas?')) correr(() => limparFeitas()); }}>apagar feitas</button><ul className="todos">{feitas.map(linha)}</ul></>}
        </div>
      )}
    </div>
  );
}

function EditarTarefa({ t, onFim, correr }: { t: Tarefa; onFim: () => void; correr: (fn: () => Promise<{ erro?: string }>, depois?: () => void) => void }) {
  const [texto, setTexto] = useState(t.texto);
  const [prazo, setPrazo] = useState(t.prazo ?? '');
  return (
    <span style={{ display: 'grid', gap: 6, flex: 1 }}>
      <input value={texto} autoFocus onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') onFim(); if (e.key === 'Enter') correr(() => editarTarefa(t.id, texto, prazo || null), onFim); }} />
      <span style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <span style={{ width: 200 }}>{prazo ? <EscolherData valor={prazo} onChange={setPrazo} /> : <button className="lnk small" onClick={() => setPrazo(new Date().toISOString().slice(0, 10))}>+ prazo</button>}</span>
        {prazo && <button className="lnk small" onClick={() => setPrazo('')}>sem prazo</button>}
        <button className="btn sm pri" onClick={() => correr(() => editarTarefa(t.id, texto, prazo || null), onFim)}>Guardar</button>
        <button className="btn sm" onClick={onFim}>Cancelar</button>
      </span>
    </span>
  );
}

/** Bloco de notas: guarda sozinho 1 segundo depois de parar de escrever. */
export function Notas({ inicial }: { inicial: string }) {
  const [texto, setTexto] = useState(inicial);
  const [estado, setEstado] = useState<'' | 'a guardar…' | 'guardado' | string>('');
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ultimo = useRef(inicial);
  useEffect(() => () => { if (t.current) clearTimeout(t.current); }, []);
  const mudar = (v: string) => {
    setTexto(v); setEstado('a guardar…');
    if (t.current) clearTimeout(t.current);
    t.current = setTimeout(async () => { const r = await guardarNotas(v); if (r.erro) setEstado(`erro: ${r.erro}`); else { ultimo.current = v; setEstado('guardado'); } }, 1000);
  };
  return (
    <div>
      <textarea className="notas-pessoais" rows={12} value={texto} onChange={(e) => mudar(e.target.value)} placeholder="Ideias, lembretes, contactos, o que for. Só tu vês isto." />
      <div className={`small ${estado.startsWith('erro') ? 'erro' : 'muted'}`} style={{ minHeight: 18 }}>{estado === 'guardado' ? 'Guardado ✓' : estado}</div>
    </div>
  );
}

export function Links({ links }: { links: { id: number; titulo: string; url: string }[] }) {
  const [titulo, setTitulo] = useState('');
  const [url, setUrl] = useState('');
  const [erro, setErro] = useState('');
  const [p, start] = useTransition();
  const router = useRouter();
  return (
    <div>
      <ul className="links-pessoais">
        {links.map((l) => (
          <li key={l.id}><a href={l.url} target="_blank" rel="noreferrer">{l.titulo}</a><span className="muted small"> {l.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}</span>
            <button className="lnk small erro" disabled={p} onClick={() => start(async () => { const r = await apagarLink(l.id); if (r.erro) setErro(r.erro); else router.refresh(); })}>Tirar</button></li>
        ))}
      </ul>
      {!links.length && <p className="muted small">Sem links. Pasta do Drive, BizDocs, um documento que usas sempre…</p>}
      <form className="todo-novo" onSubmit={(e) => { e.preventDefault(); start(async () => { setErro(''); const r = await novoLink(titulo, url); if (r.erro) setErro(r.erro); else { setTitulo(''); setUrl(''); router.refresh(); } }); }}>
        <input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Nome (ex.: Drive Mostra)" style={{ maxWidth: 200 }} />
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
        <button className="btn sm" disabled={p || !url.trim()}>Juntar</button>
      </form>
      {erro && <p className="erro small">{erro}</p>}
    </div>
  );
}
