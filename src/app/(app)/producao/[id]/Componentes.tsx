'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { dadosProjeto, guardar, duplicarCallsheet } from '../actions';
import { EscolherData } from '@/components/EscolherData';

export function DadosProjeto({ projeto, drive, notas }: { projeto: string; drive: string; notas: string }) {
  const [d, setD] = useState(drive);
  const [n, setN] = useState(notas);
  const [msg, setMsg] = useState('');
  const [p, start] = useTransition();
  return (
    <div className="form">
      <div className="campo"><span className="rot">Pasta do projeto no Google Drive (link)</span><input type="url" value={d} onChange={(e) => setD(e.target.value)} placeholder="https://drive.google.com/drive/folders/…" /></div>
      <div className="campo"><span className="rot">Notas de produção</span><textarea rows={5} value={n} onChange={(e) => setN(e.target.value)} placeholder="contactos do cliente, briefing, decisões, o que não esquecer" /></div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <button className="btn pri sm" disabled={p} onClick={() => start(async () => { const r = await dadosProjeto(projeto, d, n); setMsg(r.erro ?? 'Guardado.'); })}>Guardar</button>
        {d && <a className="small" href={d} target="_blank" rel="noreferrer">Abrir a pasta</a>}
        {msg && <span className="small muted">{msg}</span>}
      </div>
    </div>
  );
}


const FASES_DIA = ['Crew call', 'Pequeno-almoço', 'Viagem', 'Chegada ao local', 'Briefing', 'Montagens e testes', 'Makeup e guarda-roupa', 'Rodagem', 'Almoço', 'Change over', 'Arrumações', 'Jantar', 'Wrap'];

export function LinhasRapidas({ callsheet, ordem }: { callsheet: number; ordem: number }) {
  const router = useRouter();
  const [p, start] = useTransition();
  return (
    <div className="small" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginTop: 8 }}>
      <span className="muted">Acrescentar:</span>
      {FASES_DIA.map((f) => <button key={f} className="chip" disabled={p} onClick={() => start(async () => { await guardar('callsheet_linha', { callsheet_id: callsheet, horas: '—', tarefa: f, equipa: 'Todos', ordem: ordem + 1 }); router.refresh(); })}>{f}</button>)}
      <span className="muted">(depois, Editar para pôr as horas)</span>
    </div>
  );
}

export function DuplicarDia({ callsheet, data }: { callsheet: number; data: string }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [d, setD] = useState(data);
  const [erro, setErro] = useState('');
  const [p, start] = useTransition();
  if (!aberto) return <button className="lnk small" style={{ marginTop: 8 }} onClick={() => setAberto(true)}>Copiar esta call sheet para outro dia</button>;
  return (
    <div className="small" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 8 }}>
      <span>Copiar para</span><EscolherData valor={d} onChange={setD} />
      <button className="btn sm" disabled={p} onClick={() => start(async () => { const r = await duplicarCallsheet(callsheet, d); if (r.erro) setErro(r.erro); else { setAberto(false); router.refresh(); } })}>Copiar</button>
      <button className="btn sm" onClick={() => setAberto(false)}>Cancelar</button>{erro && <span className="erro">{erro}</span>}
    </div>
  );
}
