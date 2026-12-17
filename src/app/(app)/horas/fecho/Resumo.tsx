'use client';
import { useState } from 'react';

export function ResumoPagamento({ titulo, linhas, total, porFechar }: { titulo: string; linhas: { nome: string; texto: string; total: string }[]; total: string; porFechar: string[] }) {
  const [copiado, setCopiado] = useState(false);
  const texto = [titulo, '', ...linhas.map((l) => `${l.nome}: ${l.texto} → ${l.total}`), '', `Total: ${total}`].join('\n');
  return (
    <div className="card" style={{ marginTop: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0 }}>Resumo para pagamento</h2>
        {linhas.length > 0 && <button className="btn sm" onClick={async () => { await navigator.clipboard.writeText(texto); setCopiado(true); setTimeout(() => setCopiado(false), 1500); }}>{copiado ? 'Copiado ✓' : 'Copiar resumo'}</button>}
      </div>
      {!linhas.length ? <p className="muted small">Ainda ninguém tem o mês fechado.</p> : (
        <table style={{ marginTop: 8 }}><tbody>
          {linhas.map((l) => <tr key={l.nome}><td><b>{l.nome}</b></td><td className="small muted">{l.texto}</td><td className="r n"><b>{l.total}</b></td></tr>)}
          <tr><td colSpan={2}><b>Total a pagar</b></td><td className="r n"><b>{total}</b></td></tr>
        </tbody></table>
      )}
      {porFechar.length > 0 && <p className="small alerta" style={{ marginBottom: 0 }}>Por fechar: {porFechar.join(', ')}.</p>}
    </div>
  );
}
