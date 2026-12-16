'use client';
import { useState, useTransition } from 'react';
import { guardarCliente } from '../actions';

export type DadosCliente = { nome: string; nif: string; morada: string; email: string; telefone: string; contacto: string };

export function Cliente({ orcId, inicial }: { orcId: string; inicial: DadosCliente }) {
  const [c, setC] = useState(inicial);
  const [aberto, setAberto] = useState(!inicial.nome);
  const [msg, setMsg] = useState<{ ok?: string; erro?: string }>({});
  const [p, start] = useTransition();
  const campo = (k: keyof DadosCliente, rot: string, ph = '') => (
    <div className="campo"><span className="rot">{rot}</span><input value={c[k]} placeholder={ph} onChange={(e) => { setC({ ...c, [k]: e.target.value }); setMsg({}); }} /></div>
  );
  if (!aberto) return (
    <div className="card" style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
      <div><span className="small muted">Cliente</span><div><b>{c.nome}</b>{c.nif && <span className="muted"> · NIF {c.nif}</span>}</div>
        <div className="small muted">{[c.contacto, c.email, c.telefone, c.morada].filter(Boolean).join(' · ')}</div></div>
      <button className="btn sm" onClick={() => setAberto(true)}>Alterar dados do cliente</button>
    </div>
  );
  return (
    <div className="card form" style={{ marginBottom: 16 }}>
      <h3 style={{ margin: 0 }}>Dados do cliente (para a proposta)</h3>
      <div className="lin">{campo('nome', 'Nome / empresa', 'ex.: Câmara Municipal de Leiria')}{campo('nif', 'NIF')}{campo('contacto', 'Pessoa de contacto')}</div>
      <div className="lin">{campo('email', 'Email')}{campo('telefone', 'Telefone')}{campo('morada', 'Morada')}</div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <button className="btn pri sm" disabled={p} onClick={() => start(async () => {
          const r = await guardarCliente(orcId, { ...c });
          if (r.erro) setMsg({ erro: r.erro }); else { setMsg({ ok: 'Guardado.' }); if (c.nome.trim()) setAberto(false); }
        })}>Guardar cliente</button>
        {inicial.nome && <button className="btn sm" onClick={() => { setC(inicial); setAberto(false); }}>Cancelar</button>}
        {msg.ok && <span className="ok small">{msg.ok}</span>}{msg.erro && <span className="erro small">{msg.erro}</span>}
      </div>
      <p className="small muted" style={{ margin: 0 }}>Se o cliente já existir (mesmo nome), os dados são atualizados e reaproveitados nos próximos orçamentos.</p>
    </div>
  );
}
