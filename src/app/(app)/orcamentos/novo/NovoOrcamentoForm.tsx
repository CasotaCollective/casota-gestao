'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { EscolherProjeto, type Escolha, type OpcaoProjeto } from '@/components/EscolherProjeto';
import { Campo } from '@/components/Campo';
import { criarProjeto } from '../../horas/actions';
import { criarOrcamento } from '../actions';

export function NovoOrcamentoForm({ projetos, modelos, inicial }: { projetos: OpcaoProjeto[]; modelos: { id: string; nome: string }[]; inicial: Escolha }) {
  const router = useRouter();
  const [projeto, setProjeto] = useState<Escolha>(inicial);
  const [nome, setNome] = useState(inicial?.nome ?? '');
  const [copiar, setCopiar] = useState('');
  const [imprev, setImprev] = useState('0');
  const [desc, setDesc] = useState('0');
  const [erro, setErro] = useState('');
  const [p, start] = useTransition();

  const escolher = (e: Escolha) => { setProjeto(e); setNome(e?.nome ?? ''); };
  const criar = (e: React.FormEvent) => {
    e.preventDefault(); setErro('');
    if (!projeto) { setErro('Escolhe o projeto (ou cria um novo).'); return; }
    start(async () => {
      const r = await criarOrcamento({
        projetoId: projeto.id, nomeCorrigido: nome.trim() && nome.trim() !== projeto.nome ? nome : undefined, copiarDe: copiar || null,
        imprevistos: Number(imprev.replace(',', '.')) || 0, desconto: Number(desc.replace(',', '.')) || 0,
      });
      if (r.erro) setErro(r.erro); else router.push(`/orcamentos/${r.orc}?v=${r.versao}`);
    });
  };

  return (
    <form className="form" onSubmit={criar}>
      <Campo rotulo="Projeto">
        <EscolherProjeto projetos={projetos} atividades={[]} comAtividades={false} valor={projeto} onChange={escolher} criar={criarProjeto} />
      </Campo>
      {projeto && (
        <Campo rotulo="Nome do projeto (podes corrigi-lo aqui)" id="o-nome">
          <input id="o-nome" value={nome} onChange={(e) => setNome(e.target.value)} />
          {nome.trim() && nome.trim() !== projeto.nome && <span className="small alerta">O projeto passa a chamar-se «{nome.trim()}». As horas e despesas já lançadas continuam ligadas; «{projeto.nome}» fica guardado como nome antigo.</span>}
        </Campo>
      )}
      <Campo rotulo="Começar a partir de" id="o-copiar">
        <select id="o-copiar" value={copiar} onChange={(e) => setCopiar(e.target.value)}>
          <option value="">Orçamento em branco</option>
          {modelos.map((m) => <option key={m.id} value={m.id}>Copiar linhas de: {m.nome}</option>)}
        </select>
      </Campo>
      <div className="lin">
        <Campo rotulo="Imprevistos (%)" id="o-imp"><input id="o-imp" inputMode="decimal" value={imprev} onChange={(e) => setImprev(e.target.value)} /></Campo>
        <Campo rotulo="Desconto (%)" id="o-desc"><input id="o-desc" inputMode="decimal" value={desc} onChange={(e) => setDesc(e.target.value)} /></Campo>
      </div>
      <p className="small muted" style={{ margin: 0 }}>Os imprevistos são cobrados ao cliente (sobre serviços e direitos). O desconto aplica-se ao total com imprevistos. Ambos podem ser mudados no editor.</p>
      {erro && <p className="erro small" style={{ margin: 0 }}>{erro}</p>}
      <div><button className="btn pri" disabled={p}>{p ? 'A criar…' : 'Criar orçamento'}</button></div>
    </form>
  );
}
