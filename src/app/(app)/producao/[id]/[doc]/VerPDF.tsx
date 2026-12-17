'use client';
import { useEffect, useState } from 'react';
import type { DadosCallsheet, DadosShotlist, DadosCasting, DadosCalendario, DadosContactos } from './PDF';

type Props = { tipo: 'callsheet'; dados: Omit<DadosCallsheet, 'origem'>; ficheiro: string } | { tipo: 'shotlist'; dados: Omit<DadosShotlist, 'origem'>; ficheiro: string } | { tipo: 'casting'; dados: Omit<DadosCasting, 'origem'>; ficheiro: string }
  | { tipo: 'calendario'; dados: Omit<DadosCalendario, 'origem'>; ficheiro: string } | { tipo: 'contactos'; dados: Omit<DadosContactos, 'origem'>; ficheiro: string };

export function VerPDF(props: Props) {
  const [url, setUrl] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  useEffect(() => {
    let vivo = true; let u: string | null = null;
    (async () => {
      try {
        const [{ pdf }, M] = await Promise.all([import('@react-pdf/renderer'), import('./PDF')]);
        const origem = window.location.origin;
        const el = props.tipo === 'callsheet' ? <M.CallsheetPDF d={{ ...props.dados, origem }} /> : props.tipo === 'shotlist' ? <M.ShotlistPDF d={{ ...props.dados, origem }} /> : props.tipo === 'casting' ? <M.CastingPDF d={{ ...props.dados, origem }} />
          : props.tipo === 'calendario' ? <M.CalendarioPDF d={{ ...props.dados, origem }} /> : <M.ContactosPDF d={{ ...props.dados, origem }} />;
        const blob = await pdf(el).toBlob();
        u = URL.createObjectURL(blob); if (vivo) setUrl(u);
      } catch (e) { if (vivo) setErro(`Não foi possível gerar o PDF: ${(e as Error).message}`); }
    })();
    return () => { vivo = false; if (u) URL.revokeObjectURL(u); };
  }, [props]);
  return (
    <div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10 }}>
        {url ? <a className="btn pri" href={url} download={props.ficheiro}>Descarregar PDF</a> : <button className="btn" disabled>{erro ? 'Erro' : 'A preparar o PDF…'}</button>}
        {erro && <span className="erro small">{erro}</span>}
      </div>
      {url && <iframe src={url} title="PDF" style={{ width: '100%', height: '80vh', border: '1px solid var(--line)', borderRadius: 10, background: '#fff' }} />}
    </div>
  );
}
