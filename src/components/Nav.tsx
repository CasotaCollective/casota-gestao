'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function Nav({ pendentes }: { pendentes: number }) {
  const p = usePathname();
  const item = (href: string, nome: string, extra?: React.ReactNode) =>
    <Link href={href} className={p.startsWith(href) ? 'on' : ''}>{nome}{extra}</Link>;
  return (
    <nav className="nav">
      {item('/horas', 'Horas')}
      {item('/despesas', 'Despesas', pendentes > 0 ? <span className="tag warn" style={{ marginLeft: 6 }} title="Despesas sem scan no BizDocs">{pendentes}</span> : null)}
    </nav>
  );
}
