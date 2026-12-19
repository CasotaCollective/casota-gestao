'use client';
import { useState, useTransition } from 'react';
import { definirGestor, fecharProjeto, reabrirProjeto, mudarEstado } from '../actions';

export function Gestor({ id, gestor, pessoas, editavel }: { id: string; gestor: string | null; pessoas: { id: string; nome: string }[]; editavel: boolean }) {
  const [v, setV] = useState(gestor ?? '');
  const [erro, setErro] = useState('');
  const [p, start] = useTransition();
  const nome = pessoas.find((x) => x.id === v)?.nome;
  if (!editavel) return <span className="small">Gestor: <b>{nome ?? '—'}</b></span>;
  return (
    <label className="small gestor">Gestor
      <select value={v} disabled={p} onChange={(e) => { const antes = v; const n = e.target.value; setV(n); start(async () => { const r = await definirGestor(id, n || null); if (r.erro) { setV(antes); setErro(r.erro); } }); }}>
        <option value="">— escolher —</option>{pessoas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
      </select>{erro && <span className="erro"> {erro}</span>}
    </label>
  );
}

/** Carimbo «Fechado» e o botão para fechar (com confirmação de que as despesas e as horas estão todas lançadas) ou reabrir. */
export function FecharProjeto({ id, fechado, quem, nota, pode, avisos }: { id: string; fechado: string | null; quem: string | null; nota: string | null; pode: boolean; avisos: string[] }) {
  const [aberto, setAberto] = useState(false);
  const [desp, setDesp] = useState(false);
  const [horas, setHoras] = useState(false);
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState('');
  const [p, start] = useTransition();
  const quando = fechado ? new Intl.DateTimeFormat('pt-PT', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Lisbon' }).format(new Date(fechado)) : '';
  if (fechado) return (
    <span className="fecho-proj">
      <span className="carimbo" title={nota ?? undefined}><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ marginRight: 5, verticalAlign: -1 }}><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>Fechado</span>
      <span className="small muted">{quando}{quem ? ` · ${quem.split(' ')[0]}` : ''}</span>
      {pode && <button className="lnk small" disabled={p} onClick={() => { if (confirm('Reabrir o projeto? Volta a aparecer nas horas e nos projetos em curso.')) start(async () => { const r = await reabrirProjeto(id); if (r.erro) setErro(r.erro); }); }}>Reabrir</button>}
      {erro && <span className="erro small">{erro}</span>}
    </span>
  );
  if (!pode) return null;
  return (
    <span className="fecho-proj">
      <button className="btn sm" onClick={() => setAberto(!aberto)}>Fechar projeto</button>
      {aberto && (
        <div className="card fecho-painel">
          <b>Fechar o projeto</b>
          <p className="small muted" style={{ margin: '4px 0 8px' }}>Fica com o carimbo «Fechado», sai da lista das horas e dos projetos em curso e não passa para o ano seguinte. Continua tudo visível e pode reabrir-se.</p>
          <label className="small linha-check"><input type="checkbox" checked={desp} onChange={(e) => setDesp(e.target.checked)} /> Todas as despesas do projeto estão lançadas</label>
          <label className="small linha-check"><input type="checkbox" checked={horas} onChange={(e) => setHoras(e.target.checked)} /> Todas as horas do projeto estão registadas</label>
          {avisos.length > 0 && <ul className="small alerta" style={{ margin: '6px 0', paddingLeft: 18 }}>{avisos.map((a) => <li key={a}>{a}</li>)}</ul>}
          <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nota (opcional)" style={{ marginTop: 6 }} />
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button className="btn sm pri" disabled={p || !desp || !horas} onClick={() => start(async () => { setErro(''); const r = await fecharProjeto(id, texto); if (r.erro) setErro(r.erro); else setAberto(false); })}>Fechar</button>
            <button className="btn sm" onClick={() => setAberto(false)}>Cancelar</button>
          </div>
          {erro && <p className="erro small" style={{ margin: '6px 0 0' }}>{erro}</p>}
        </div>
      )}
    </span>
  );
}

const ESTADOS: [string, string][] = [['sem_orcamento', 'Sem orçamento'], ['em_orcamento', 'Em orçamento'], ['adjudicado', 'Adjudicado'], ['em_producao', 'Em produção'], ['concluido', 'Concluído'], ['cancelado', 'Cancelado']];
/** Estado do projeto (sócios). «Concluído» e «Cancelado» tiram-no da lista das horas. */
export function EstadoProjeto({ id, estado }: { id: string; estado: string }) {
  const [v, setV] = useState(estado);
  const [erro, setErro] = useState('');
  const [p, start] = useTransition();
  return (
    <label className="small gestor" title="Concluído e Cancelado saem da lista das horas">Estado
      <select value={v} disabled={p} onChange={(e) => { const antes = v; const n = e.target.value; setV(n); start(async () => { const r = await mudarEstado(id, n); if (r.erro) { setV(antes); setErro(r.erro); } }); }}>
        {ESTADOS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
      </select>{erro && <span className="erro"> {erro}</span>}
    </label>
  );
}
