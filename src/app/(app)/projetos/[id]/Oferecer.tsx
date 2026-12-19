'use client';
import { useState, useTransition } from 'react';
import { oferecerHoras } from '../../horas/actions';

/** Oferecer horas ao projeto: saem do banco de horas de quem oferece e continuam a contar nas horas gastas do projeto. */
export function OferecerHoras({ projetoId, pessoas, hoje }: { projetoId: string; pessoas: { id: string; nome: string }[]; hoje: string }) {
  const [aberto, setAberto] = useState(false);
  const [pessoa, setPessoa] = useState(pessoas[0]?.id ?? '');
  const [horas, setHoras] = useState('');
  const [motivo, setMotivo] = useState('');
  const [msg, setMsg] = useState<{ ok?: string; erro?: string }>({});
  const [p, start] = useTransition();
  if (!aberto) return <button className="lnk small" onClick={() => { setAberto(true); setMsg({}); }}>+ Oferecer horas a este projeto</button>;
  return (
    <div className="form" style={{ marginTop: 8, padding: 10, background: 'var(--soft)', borderRadius: 8 }}>
      <div className="lin">
        <div className="campo"><span className="rot">Quem oferece</span><select value={pessoa} onChange={(e) => setPessoa(e.target.value)}>{pessoas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></div>
        <div className="campo"><span className="rot">Horas</span><input inputMode="decimal" value={horas} onChange={(e) => setHoras(e.target.value)} placeholder="ex.: 10" /></div>
      </div>
      <div className="campo"><span className="rot">Motivo</span><input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="ex.: rodagem acima do orçamento" /></div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <button className="btn sm pri" disabled={p || !horas} onClick={() => start(async () => {
          const r = await oferecerHoras({ pessoaId: pessoa, projetoId, horas: Number(horas.replace(',', '.')), motivo: motivo || 'Oferta de horas', data: hoje });
          setMsg(r.erro ? { erro: r.erro } : { ok: 'Oferecidas: saem do banco de horas.' }); if (!r.erro) { setHoras(''); setMotivo(''); }
        })}>Oferecer</button>
        <button className="btn sm" onClick={() => setAberto(false)}>Fechar</button>
        {msg.ok && <span className="ok small">{msg.ok}</span>}{msg.erro && <span className="erro small">{msg.erro}</span>}
      </div>
      <p className="small muted" style={{ margin: 0 }}>Descontam no banco de horas de quem oferece; as horas continuam a contar como gastas no projeto.</p>
    </div>
  );
}
