import Link from 'next/link';
import { sessao, eSocio } from '@/lib/sessao';
import { Nav } from '@/components/Nav';

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const { sb, user, pessoa } = await sessao();
  let pendentes = 0;
  if (pessoa) {
    const { count } = await sb.from('despesa').select('id', { count: 'exact', head: true }).eq('scan_bizdocs', false);
    pendentes = count ?? 0;
  }
  return (
    <>
      <header className="topo"><div className="in">
        <Link href="/" className="marca">Casota <span>· Gestão</span></Link>
        {pessoa && <Nav pendentes={pendentes} socio={eSocio(pessoa)} producao={['socio', 'colaboradora', 'producao'].includes(pessoa.perfil)} />}
        <div className="quem" style={{ marginLeft: 'auto' }}>
          {pessoa && <Link href="/espaco" title="O meu espaço: tarefas, notas e links" className="btn sm eu">{pessoa.nome.split(' ')[0]}</Link>}
          <Link href="/guia" title="Guia da app" className="btn sm">Guia</Link>
          {pessoa && eSocio(pessoa) && <Link href="/configuracao" title="Configuração" aria-label="Configuração" className="btn sm icone">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>
          </Link>}
          <form action="/sair" method="post"><button className="btn sm" title={`Sair (${pessoa?.nome ?? user.email})`}>Sair</button></form>
        </div>
      </div></header>
      <main>
        {pessoa ? children : (
          <div className="card">
            <h1>Esta conta não está na equipa</h1>
            <p>Entraste com <b>{user.email}</b>, mas este email não está associado a nenhuma pessoa da Casota.</p>
            <p className="muted">Se é o teu email da Casota, pede a um sócio para o acrescentar à ficha da pessoa.</p>
          </div>
        )}
      </main>
    </>
  );
}
