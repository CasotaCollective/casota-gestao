'use client';
import { lerHoras, mostrarHoras } from '@/lib/lerHoras';
import { useState, useTransition } from 'react';
import { editarBloco, apagarBloco } from './actions';

export function Bloco({ b, editavel }: { b: { id: number; nome: string; fase: string | null; horas: number; tarefa: string | null; atividade: boolean; cor?: string | null }; editavel: boolean }) {
  const [edit, setEdit] = useState(false);
  const [horas, setHoras] = useState(String(b.horas).replace('.', ','));
  const [tarefa, setTarefa] = useState(b.tarefa ?? '');
  const [erro, setErro] = useState('');
  const [pendente, start] = useTransition();

  const guardar = () => start(async () => {
    const r = await editarBloco(b.id, lerHoras(horas), tarefa);
    if (r.erro) setErro(r.erro); else { setErro(''); setEdit(false); }
  });
  const apagar = () => { if (confirm('Apagar este bloco de horas?')) start(async () => { const r = await apagarBloco(b.id); if (r.erro) setErro(r.erro); }); };

  return (
    <div className="bloco" style={{ borderLeftColor: b.cor ?? 'var(--line)' }}>
      <div>
        <b>{b.cor && <span className="ponto" style={{ background: b.cor }} />}{b.nome}</b> {b.fase && <span className="tag">{b.fase}</span>} {b.atividade && <span className="tag">interno</span>}
        {!edit && b.tarefa && <div className="t">{b.tarefa}</div>}
      </div>
      <div className="n" style={{ textAlign: 'right' }}>
        {!edit && <b>{String(b.horas).replace('.', ',')} h</b>}
        {editavel && !edit && <div><button className="lnk small" onClick={() => setEdit(true)}>Alterar</button></div>}
      </div>
      {edit && (
        <div style={{ gridColumn: '1 / -1', display: 'grid', gap: 8 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span className="small muted">Horas</span>
            <input inputMode="decimal" value={horas} onChange={(e) => setHoras(e.target.value)} style={{ width: 90 }} />
            {horas && <span className={`small ${lerHoras(horas) > 0 ? 'muted' : 'erro'}`}>{lerHoras(horas) > 0 ? `= ${mostrarHoras(lerHoras(horas))}` : 'ex.: 1,75 ou 1:45'}</span>}
          </div>
          <textarea rows={3} value={tarefa} onChange={(e) => setTarefa(e.target.value)} placeholder="O que fizeste" />
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn pri sm" disabled={pendente} onClick={guardar}>Guardar</button>
            <button className="btn sm" onClick={() => setEdit(false)}>Cancelar</button>
            <button className="btn sm lixo" style={{ marginLeft: 'auto' }} disabled={pendente} onClick={apagar}>Apagar</button>
          </div>
        </div>
      )}
      {erro && <p className="erro small" style={{ gridColumn: '1 / -1', margin: 0 }}>{erro}</p>}
    </div>
  );
}
