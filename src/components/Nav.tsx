'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

export function Nav({ pendentes, socio }: { pendentes: number; socio: boolean }) {
  const p = usePathname();
  const ref = useRef<HTMLElement>(null);
  // no telemóvel o menu desliza: mostra sempre a página em que se está
  useEffect(() => { const a = ref.current?.querySelector<HTMLElement>('a.on'); const n = ref.current; if (a && n && n.scrollWidth > n.clientWidth) n.scrollTo({ left: a.offsetLeft - n.clientWidth / 2 + a.clientWidth / 2 }); }, [p]);
  const item = (href: string, nome: string, extra?: React.ReactNode) =>
    <Link href={href} className={p.startsWith(href) ? 'on' : ''}>{nome}{extra}</Link>;
  return (
    <nav className="nav" ref={ref}>
      {socio && <Link href="/" className={p === '/' ? 'on' : ''}>Início</Link>}
      {item('/horas', 'Horas')}
      {socio && item('/projetos', 'Projetos')}
      {socio && item('/orcamentos', 'Orçamentos')}
      {socio && item('/faturacao', 'Faturação')}
      {item('/despesas', 'Despesas', pendentes > 0 ? <span className="tag warn" style={{ marginLeft: 6 }} title="Despesas sem scan no BizDocs">{pendentes}</span> : null)}
      {socio && item('/fixas', 'Fixas')}
      {socio && item('/exercicio', 'Exercício')}
      {socio && item('/configuracao', 'Configuração')}
    </nav>
  );
}
