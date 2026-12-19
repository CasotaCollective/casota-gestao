'use client';
import { useEffect, useState } from 'react';

export default function Erro({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [verComo, setVerComo] = useState(false);
  useEffect(() => { setVerComo(document.cookie.split('; ').some((c) => c.startsWith('ver_como='))); }, []);
  return (
    <div className="card">
      <h1>{verComo ? 'Só ver' : 'Algo correu mal'}</h1>
      <p className="muted">{verComo ? 'Estás a ver a app como outra pessoa: neste modo só se podem alterar as horas.' : 'Tenta outra vez. Se voltar a acontecer, tira uma captura de ecrã e envia ao Miguel.'}</p>
      {!verComo && error.digest && <p className="small muted">Código: {error.digest}</p>}
      <div style={{ display: 'flex', gap: 8 }}>
        {verComo && <a className="btn sm pri" href="/ver-como?sair=1">Voltar à minha conta</a>}
        <button className="btn sm" onClick={() => reset()}>Tentar de novo</button>
      </div>
    </div>
  );
}
