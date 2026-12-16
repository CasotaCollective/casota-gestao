'use client';
import { useRouter, usePathname } from 'next/navigation';

export function Imprimir({ avisos, voltar, data }: { avisos: string[]; voltar: string; data: string }) {
  const router = useRouter(); const path = usePathname();
  return (
    <div className="barra-prop">
      <a href={voltar}>‹ Voltar ao orçamento</a>
      <label>Data da proposta <input type="date" value={data} onChange={(e) => router.replace(`${path}?data=${e.target.value}`)} /></label>
      <button onClick={() => window.print()}>Imprimir / Guardar PDF</button>
      {avisos.length > 0 && <span className="aviso-prop">Atenção: {avisos.join(' · ')}.</span>}
      <span className="dica">No diálogo de impressão escolhe «Guardar como PDF», papel A4, margens «Nenhuma» e ativa «Gráficos de fundo».</span>
    </div>
  );
}
