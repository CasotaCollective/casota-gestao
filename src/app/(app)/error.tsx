'use client';
import { useEffect, useState } from 'react';

export default function Erro({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [verComo, setVerComo] = useState(false);
  const atualizada = /server action|loading chunk|chunkloaderror|failed to fetch dynamically/i.test(error.message ?? '');
  useEffect(() => { setVerComo(document.cookie.split('; ').some((c) => c.startsWith('ver_como='))); }, []);
  return (
    <div className="card">
      <h1>{verComo ? 'Só ver' : atualizada ? 'A app foi atualizada' : 'Algo correu mal'}</h1>
      {atualizada && !verComo && <p>Publicámos uma versão nova enquanto tinhas esta página aberta. <button className="btn sm pri" onClick={() => window.location.reload()}>Recarregar a página</button></p>}
      <p className="muted">{verComo ? 'Estás a ver a app como outra pessoa: neste modo só se podem alterar as horas.' : 'Tenta outra vez. Se voltar a acontecer, tira uma captura de ecrã e envia ao Miguel.'}</p>
      {!verComo && (
        <details className="small muted" open>
          <summary>Detalhe do erro (para enviar ao Miguel)</summary>
          <p style={{ margin: '6px 0', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
            {error.message || 'sem mensagem'}{error.digest ? ` · código ${error.digest}` : ''}{typeof window !== 'undefined' ? ` · ${window.location.pathname}${window.location.search}` : ''}
          </p>
          {error.stack && <pre style={{ whiteSpace: 'pre-wrap', fontSize: 11, maxHeight: 160, overflow: 'auto' }}>{error.stack.split('\n').slice(0, 6).join('\n')}</pre>}
        </details>
      )}
      <div style={{ display: 'flex', gap: 8 }}>
        {verComo && <a className="btn sm pri" href="/ver-como?sair=1">Voltar à minha conta</a>}
        <button className="btn sm" onClick={() => reset()}>Tentar de novo</button>
      </div>
    </div>
  );
}
