'use client';
import { useState, useTransition } from 'react';
import { dadosProjeto } from '../actions';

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
