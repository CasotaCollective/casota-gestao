'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

/** Menu de cima em dois grupos: o trabalho do dia a dia (registar e produzir) e as finanças (consultar e controlar). */
export function Nav({ pendentes, socio, producao }: { pendentes: number; socio: boolean; producao: boolean }) {
  const p = usePathname();
  const ref = useRef<HTMLElement>(null);
  // no telemóvel o menu desliza: mostra sempre a página em que se está
  useEffect(() => { const a = ref.current?.querySelector<HTMLElement>('a.on'); const n = ref.current; if (a && n && n.scrollWidth > n.clientWidth) n.scrollTo({ left: a.offsetLeft - n.clientWidth / 2 + a.clientWidth / 2 }); }, [p]);
  const item = (href: string, nome: string, extra?: React.ReactNode) =>
    <Link href={href} className={p.startsWith(href) ? 'on' : ''}>{nome}{extra}</Link>;
  return (
    <nav className="nav" ref={ref} aria-label="Menu">
      <span className="grupo" role="group" aria-label="Dia a dia">
        {item('/horas', 'Horas')}
        {item('/despesas', 'Despesas', pendentes > 0 ? <span className="tag warn" style={{ marginLeft: 6 }} title="Despesas sem scan no BizDocs">{pendentes}</span> : null)}
        {(socio || producao) && item('/projetos', 'Projetos')}
        {producao && item('/producao', 'Produção')}
        {socio && item('/orcamentos', 'Orçamentos')}
      </span>
      {socio && (
        <span className="grupo fin" role="group" aria-label="Finanças">
          <span className="grupo-nome">Finanças</span>
          {item('/faturacao', 'Faturação')}
          {item('/fixas', 'Fixas')}
          {item('/exercicio', 'Exercício')}
        </span>
      )}
    </nav>
  );
}
