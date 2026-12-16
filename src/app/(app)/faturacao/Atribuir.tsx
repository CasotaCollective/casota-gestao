'use client';
import { useState, useTransition } from 'react';
import { EscolherProjeto, type Escolha, type OpcaoProjeto } from '@/components/EscolherProjeto';
import { atribuirFatura } from './actions';

const eur = (x: number) => new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(x);
const n = (s: string) => Number(s.replace(/\s/g, '').replace(',', '.')) || 0;

export function Atribuir({ faturaId, base, atuais, sugestao, classificacao, projetos }: {
  faturaId: string; base: number; atuais: { id: string; nome: string; valor: number }[]; classificacao: string;
  sugestao: { id: string; nome: string; motivo: string } | null; projetos: OpcaoProjeto[];
}) {
  const [modo, setModo] = useState<'ver' | 'um' | 'repartir'>('ver');
  const [proj, setProj] = useState<Escolha>(null);
  const [partes, setPartes] = useState<{ p: Escolha; v: string }[]>([{ p: null, v: '' }, { p: null, v: '' }]);
  const [erro, setErro] = useState('');
  const [p, start] = useTransition();
  const gravar = (x: Parameters<typeof atribuirFatura>[1]) => start(async () => { setErro(''); const r = await atribuirFatura(faturaId, x); if (r.erro) setErro(r.erro); else setModo('ver'); });

  if (modo === 'um') return (
    <div style={{ display: 'grid', gap: 6, minWidth: 240 }}>
      <EscolherProjeto projetos={projetos} atividades={[]} comAtividades={false} valor={proj} onChange={setProj} />
      <div style={{ display: 'flex', gap: 6 }}>
        <button className="btn pri sm" disabled={!proj || p} onClick={() => gravar([{ projetoId: proj!.id, valor: base }])}>Atribuir</button>
        <button className="btn sm" onClick={() => setModo('ver')}>Cancelar</button>
      </div>{erro && <span className="erro small">{erro}</span>}
    </div>
  );
  if (modo === 'repartir') {
    const soma = partes.reduce((a, x) => a + n(x.v), 0);
    return (
      <div style={{ display: 'grid', gap: 6, minWidth: 300 }}>
        {partes.map((x, i) => (
          <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 90px', gap: 6 }}>
            <EscolherProjeto projetos={projetos} atividades={[]} comAtividades={false} valor={x.p} onChange={(e) => setPartes(partes.map((y, j) => (j === i ? { ...y, p: e } : y)))} />
            <input inputMode="decimal" placeholder="€ s/ IVA" value={x.v} onChange={(e) => setPartes(partes.map((y, j) => (j === i ? { ...y, v: e.target.value } : y)))} />
          </div>
        ))}
        <div className="small" style={{ display: 'flex', justifyContent: 'space-between' }}>
          <button className="lnk small" onClick={() => setPartes([...partes, { p: null, v: '' }])}>+ outro projeto</button>
          <span className={Math.abs(soma - base) > 0.01 ? 'alerta' : 'ok'}>{eur(soma)} de {eur(base)}</span>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button className="btn pri sm" disabled={p} onClick={() => gravar(partes.filter((x) => x.p).map((x) => ({ projetoId: x.p!.id, valor: n(x.v) })))}>Guardar repartição</button>
          <button className="btn sm" onClick={() => setModo('ver')}>Cancelar</button>
        </div>{erro && <span className="erro small">{erro}</span>}
      </div>
    );
  }
  return (
    <div className="small" style={{ display: 'grid', gap: 3 }}>
      {classificacao === 'outro_proveito' ? <span className="tag acc">Outro proveito</span>
        : atuais.length ? atuais.map((a) => <span key={a.id}><b>{a.nome}</b>{atuais.length > 1 ? ` · ${eur(a.valor)}` : ''}</span>)
        : sugestao ? <span>Sugestão: <b>{sugestao.nome}</b> <span className="muted">({sugestao.motivo})</span> <button className="lnk small" disabled={p} onClick={() => gravar([{ projetoId: sugestao.id, valor: base }])}>Aceitar</button></span>
        : <span className="alerta">Por atribuir</span>}
      <span style={{ display: 'flex', gap: 8 }}>
        <button className="lnk small" onClick={() => setModo('um')}>{atuais.length || classificacao === 'outro_proveito' ? 'Mudar' : 'Escolher projeto'}</button>
        <button className="lnk small" onClick={() => setModo('repartir')}>Repartir</button>
        {classificacao !== 'outro_proveito' && <button className="lnk small" disabled={p} onClick={() => gravar('outro_proveito')} title="Donativos, apoios faturados e outros proveitos que não são de um projeto">Outro proveito</button>}
      </span>
      {erro && <span className="erro small">{erro}</span>}
    </div>
  );
}
