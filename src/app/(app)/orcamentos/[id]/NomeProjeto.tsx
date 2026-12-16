'use client';
import { useState, useTransition } from 'react';
import { renomearProjeto } from '../actions';

export function NomeProjeto({ id, nome }: { id: string; nome: string }) {
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState(nome);
  const [erro, setErro] = useState('');
  const [p, start] = useTransition();
  if (!edit) return <h1 style={{ display: 'flex', gap: 10, alignItems: 'baseline' }}>{nome} <button className="lnk" style={{ fontWeight: 400, fontSize: 14 }} onClick={() => setEdit(true)}>Mudar nome</button></h1>;
  return (
    <div style={{ display: 'grid', gap: 6, maxWidth: 520 }}>
      <div style={{ display: 'flex', gap: 8 }}>
        <input value={v} onChange={(e) => setV(e.target.value)} autoFocus />
        <button className="btn pri sm" disabled={p} onClick={() => start(async () => { const r = await renomearProjeto(id, v); if (r.erro) setErro(r.erro); else { setErro(''); setEdit(false); } })}>Guardar</button>
        <button className="btn sm" onClick={() => { setV(nome); setEdit(false); }}>Cancelar</button>
      </div>
      <span className="small muted">O ID do projeto não muda: horas e despesas continuam ligadas. O nome antigo fica guardado.</span>
      {erro && <span className="erro small">{erro}</span>}
    </div>
  );
}
