'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function Nav({ pendentes, socio }: { pendentes: number; socio: boolean }) {
  const p = usePathname();
  const item = (href: string, nome: string, extra?: React.ReactNode) =>
    <Link href={href} className={p.startsWith(href) ? 'on' : ''}>{nome}{extra}</Link>;
  return (
    <nav className="nav">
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
