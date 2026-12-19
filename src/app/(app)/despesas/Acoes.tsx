'use client';
import { useState, useTransition } from 'react';
import { marcarScan, marcarPago, decidirInvestimento, nenhumaInvestimento } from './actions';

export function ScanToggle({ id, valor, podeMudar }: { id: string; valor: boolean; podeMudar: boolean }) {
  const [v, setV] = useState(valor);
  const [p, start] = useTransition();
  if (!podeMudar) return <span className={`tag ${v ? 'good' : 'warn'}`}>{v ? 'Enviado' : 'Falta scan'}</span>;
  return (
    <button className={`tag ${v ? 'good' : 'warn'}`} style={{ border: 0, cursor: 'pointer' }} disabled={p}
      title={v ? 'Marcar como não enviado' : 'Marcar scan como enviado para o BizDocs'}
      onClick={() => start(async () => { const r = await marcarScan(id, !v); if (!r.erro) setV(!v); })}>
      {v ? '✓ Enviado' : 'Falta scan'}
    </button>
  );
}

export function MarcarPago({ id, campo, texto }: { id: string; campo: 'reembolsado_em' | 'pago_em'; texto: string }) {
  const [p, start] = useTransition();
  return <button className="btn sm" disabled={p} onClick={() => start(async () => { await marcarPago(id, campo); })}>{texto}</button>;
}

export function CopiarIban({ iban }: { iban: string }) {
  const [ok, setOk] = useState(false);
  return <button className="lnk small" onClick={async () => { await navigator.clipboard.writeText(iban); setOk(true); setTimeout(() => setOk(false), 1500); }}>{ok ? 'Copiado ✓' : 'Copiar IBAN'}</button>;
}

export function DecidirInvestimento({ id, paco = false }: { id: string; paco?: boolean }) {
  const [anos, setAnos] = useState('3');
  const [erro, setErro] = useState('');
  const [p, start] = useTransition();
  const decidir = (a: number | null) => start(async () => { const r = await decidirInvestimento(id, a); if (r.erro) setErro(r.erro); });
  return (
    <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginTop: 4 }}>
      <span className="tag warn">{paco ? 'PAÇO por classificar' : 'Possível investimento'}</span>
      <input type="number" min={1} max={20} value={anos} onChange={(e) => setAnos(e.target.value)} style={{ width: 56, padding: '3px 6px' }} aria-label="Anos de amortização" />
      <span className="small muted">anos</span>
      <button className="btn sm" disabled={p} onClick={() => decidir(Number(anos))}>Passar a investimento</button>
      <button className="btn sm" disabled={p} onClick={() => decidir(null)}>Fica despesa</button>
      {erro && <span className="erro small">{erro}</span>}
    </div>
  );
}

export function NenhumaInvestimento({ ids }: { ids: string[] }) {
  const [erro, setErro] = useState('');
  const [p, start] = useTransition();
  return (
    <>
      <button className="btn sm" disabled={p || !ids.length} onClick={() => { if (confirm(`Confirmar que nenhuma destas ${ids.length} despesas é investimento? Ficam como despesas correntes.`)) start(async () => { const r = await nenhumaInvestimento(ids); if (r.erro) setErro(r.erro); }); }}>
        Nenhuma é investimento
      </button>
      {erro && <span className="erro small">{erro}</span>}
    </>
  );
}
