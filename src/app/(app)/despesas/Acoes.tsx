'use client';
import { useState, useTransition } from 'react';
import { marcarScan, marcarPago } from './actions';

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
