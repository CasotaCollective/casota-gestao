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
          <Link href="/guia" title="Guia da app" className="btn sm">Guia</Link>
          <span className="quem-nome">{pessoa?.nome ?? user.email}</span>
          <form action="/sair" method="post"><button className="btn sm">Sair</button></form>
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
