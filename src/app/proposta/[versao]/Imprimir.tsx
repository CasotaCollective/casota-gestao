'use client';
import { useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import type { DadosProposta } from './PropostaPDF';

export function Imprimir({ avisos, voltar, data, dados, ficheiro }: { avisos: string[]; voltar: string; data: string; dados: Omit<DadosProposta, 'origem'>; ficheiro: string }) {
  const router = useRouter(); const path = usePathname();
  const [aGerar, setAGerar] = useState(false);
  const [erro, setErro] = useState('');
  async function descarregar() {
    setAGerar(true); setErro('');
    try {
      const [{ pdf }, { PropostaPDF }] = await Promise.all([import('@react-pdf/renderer'), import('./PropostaPDF')]);
      const d = { ...dados, origem: window.location.origin };
      let blob = await pdf(<PropostaPDF d={d} />).toBlob();
      const paginas = ((await blob.text()).match(/\/Type\s*\/Page[^s]/g) ?? []).length;
      if (paginas === 1) blob = await pdf(<PropostaPDF d={{ ...d, pagina: 'P. 1 / 1' }} />).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = ficheiro; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (e) { setErro(`Não foi possível gerar o PDF: ${(e as Error).message}`); }
    setAGerar(false);
  }
  return (
    <div className="barra-prop">
      <a href={voltar}>‹ Voltar ao orçamento</a>
      <label>Data da proposta <input type="date" value={data} onChange={(e) => router.replace(`${path}?data=${e.target.value}`)} /></label>
      <button onClick={descarregar} disabled={aGerar}>{aGerar ? 'A gerar…' : 'Descarregar PDF'}</button>
      {avisos.length > 0 && <span className="aviso-prop">Atenção: {avisos.join(' · ')}.</span>}
      {erro && <span className="aviso-prop">{erro}</span>}
    </div>
  );
}
