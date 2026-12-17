'use client';
import { useState, useTransition } from 'react';
import { EscolherData } from '@/components/EscolherData';
import { EscolherProjeto, type Escolha } from '@/components/EscolherProjeto';
import { guardarProveito, apagarProveito, type Proveito } from './actions';

const eur = (x: number) => new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(x);
const dt = (s: string) => s.split('-').reverse().join('/');
type Linha = { id: number; data: string; entidade: string | null; descricao: string; valor: number; projeto_id: string | null; observacoes: string | null; origem: string; projeto: { nome: string } | null };

function Formulario({ inicial, projetos, onFim }: { inicial: Proveito; projetos: { id: string; nome: string }[]; onFim: () => void }) {
  const [v, setV] = useState(inicial);
  const [valor, setValor] = useState(inicial.valor ? String(inicial.valor).replace('.', ',') : '');
  const [proj, setProj] = useState<Escolha>(inicial.projeto_id ? { tipo: 'projeto', id: inicial.projeto_id, nome: projetos.find((p) => p.id === inicial.projeto_id)?.nome ?? inicial.projeto_id } : null);
  const [erro, setErro] = useState('');
  const [p, start] = useTransition();
  const guardar = () => start(async () => {
    setErro('');
    const r = await guardarProveito({ ...v, valor: Number(valor.replace(/\s/g, '').replace(',', '.')), projeto_id: proj?.id ?? null });
    if (r.erro) setErro(r.erro); else onFim();
  });
  return (
    <div className="form" style={{ background: 'var(--soft)', padding: 12, borderRadius: 10, marginTop: 10 }}>
      <div className="lin">
        <div className="campo"><span className="rot">Data</span><EscolherData valor={v.data} onChange={(d) => setV({ ...v, data: d })} /></div>
        <div className="campo"><span className="rot">Entidade</span><input value={v.entidade} onChange={(e) => setV({ ...v, entidade: e.target.value })} placeholder="ex.: IEFP, DGArtes" /></div>
        <div className="campo"><span className="rot">Valor (€)</span><input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" /></div>
      </div>
      <div className="campo"><span className="rot">Descrição</span><input value={v.descricao} onChange={(e) => setV({ ...v, descricao: e.target.value })} placeholder="ex.: Apoio à contratação, subsídio de exploração" /></div>
      <div className="lin">
        <div className="campo"><span className="rot">Projeto associado (opcional, só para ler na ficha)</span>
          <EscolherProjeto projetos={projetos} atividades={[]} valor={proj} onChange={setProj} comAtividades={false} placeholder="Nenhum" /></div>
        <div className="campo"><span className="rot">Observações</span><input value={v.observacoes} onChange={(e) => setV({ ...v, observacoes: e.target.value })} /></div>
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <button className="btn pri sm" disabled={p} onClick={guardar}>{v.id ? 'Guardar' : 'Acrescentar'}</button>
        <button className="btn sm" onClick={onFim}>Cancelar</button>{erro && <span className="erro small">{erro}</span>}
      </div>
    </div>
  );
}

export function OutrosProveitos({ ano, lista, projetos, hoje }: { ano: number; lista: Linha[]; projetos: { id: string; nome: string }[]; hoje: string }) {
  const [editar, setEditar] = useState<number | 'novo' | null>(null);
  const [p, start] = useTransition();
  const dataNova = hoje.startsWith(String(ano)) ? hoje : `${ano}-12-31`;
  return (
    <>
      <table>
        <thead><tr><th>Data</th><th>Entidade · descrição</th><th className="r">Valor</th><th /></tr></thead>
        <tbody>
          {lista.map((o) => editar === o.id ? (
            <tr key={o.id}><td colSpan={4}><Formulario projetos={projetos} onFim={() => setEditar(null)}
              inicial={{ id: o.id, data: o.data, entidade: o.entidade ?? '', descricao: o.descricao, valor: o.valor, projeto_id: o.projeto_id, observacoes: o.observacoes ?? '' }} /></td></tr>
          ) : (
            <tr key={o.id}>
              <td className="small n">{dt(o.data)}</td>
              <td><b>{o.descricao}</b>{o.entidade && <span className="muted"> · {o.entidade}</span>}
                {(o.projeto || o.observacoes) && <div className="small muted">{o.projeto && <>Projeto: {o.projeto.nome}</>}{o.projeto && o.observacoes && ' · '}{o.observacoes}</div>}</td>
              <td className="r n">{eur(o.valor)}</td>
              <td className="r small" style={{ whiteSpace: 'nowrap' }}>
                <button className="lnk" onClick={() => setEditar(o.id)}>Editar</button>{' '}
                <button className="lnk erro" disabled={p} onClick={() => { if (confirm(`Apagar «${o.descricao}» (${eur(o.valor)})?`)) start(async () => { await apagarProveito(o.id); }); }}>Apagar</button>
              </td>
            </tr>
          ))}
          {!lista.length && <tr><td colSpan={4} className="muted small">Ainda não há outros proveitos em {ano}.</td></tr>}
        </tbody>
      </table>
      {editar === 'novo'
        ? <Formulario projetos={projetos} onFim={() => setEditar(null)} inicial={{ data: dataNova, entidade: '', descricao: '', valor: 0, projeto_id: null, observacoes: '' }} />
        : <button className="btn sm" style={{ marginTop: 10 }} onClick={() => setEditar('novo')}>+ Acrescentar outro proveito</button>}
    </>
  );
}
