'use client';
import { useState, useTransition } from 'react';
import { EscolherData } from '@/components/EscolherData';
import { guardarParametros, novoCustoHora, guardarNomeSocios, guardarPessoa, alternarCategoria, novaCategoria } from './actions';

const n = (s: string) => Number(String(s).replace(',', '.'));
function useAcao() {
  const [msg, setMsg] = useState<{ ok?: string; erro?: string }>({});
  const [p, start] = useTransition();
  const correr = (fn: () => Promise<{ erro?: string }>, okTxt = 'Guardado.') => start(async () => { setMsg({}); const r = await fn(); setMsg(r.erro ? { erro: r.erro } : { ok: okTxt }); });
  const aviso = <>{msg.ok && <span className="ok small">{msg.ok}</span>}{msg.erro && <span className="erro small">{msg.erro}</span>}</>;
  return { p, correr, aviso };
}

export function Parametros({ ano, inicial, campos }: { ano: number; inicial: Record<string, string>; campos: { chave: string; rotulo: string; pct?: boolean }[] }) {
  const [v, setV] = useState(inicial);
  const { p, correr, aviso } = useAcao();
  return (
    <div className="form">
      <div className="lin">{campos.map((c) => (
        <div className="campo" key={c.chave}><span className="rot">{c.rotulo}</span><input inputMode="decimal" value={v[c.chave] ?? ''} onChange={(e) => setV({ ...v, [c.chave]: e.target.value })} /></div>
      ))}</div>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <button className="btn pri sm" disabled={p} onClick={() => correr(() => guardarParametros(ano, Object.fromEntries(campos.map((c) => [c.chave, c.pct ? n(v[c.chave]) / 100 : n(v[c.chave])]))))}>Guardar para {ano}</button>{aviso}
      </div>
    </div>
  );
}

export function TextoParametro({ ano, chave, inicial, rotulo, placeholder }: { ano: number; chave: string; inicial: string; rotulo: string; placeholder?: string }) {
  const [v, setV] = useState(inicial);
  const { p, correr, aviso } = useAcao();
  return (
    <div className="form">
      <div className="campo"><span className="rot">{rotulo}</span><input value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)} /></div>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}><button className="btn pri sm" disabled={p} onClick={() => correr(() => guardarParametros(ano, { [chave]: v.trim() }))}>Guardar</button>{aviso}</div>
    </div>
  );
}

export function CustoHora({ pessoaId, rotulo, atual, hoje }: { pessoaId: string | null; rotulo: string; atual: string; hoje: string }) {
  const [aberto, setAberto] = useState(false);
  const [valor, setValor] = useState('');
  const [data, setData] = useState(hoje);
  const { p, correr, aviso } = useAcao();
  return (
    <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', padding: '6px 0', borderTop: '1px dashed var(--line)' }}>
      <span style={{ minWidth: 200 }}><b>{rotulo}</b></span><span className="n">{atual}</span>
      {!aberto ? <button className="lnk small" onClick={() => setAberto(true)}>Mudar</button> : <>
        <input inputMode="decimal" placeholder="€/h" value={valor} onChange={(e) => setValor(e.target.value)} style={{ width: 80 }} />
        <span className="small muted">a partir de</span><div style={{ width: 150 }}><EscolherData valor={data} onChange={setData} /></div>
        <button className="btn pri sm" disabled={p} onClick={() => correr(async () => { const r = await novoCustoHora(pessoaId, n(valor), data); if (!r.erro) setAberto(false); return r; })}>Guardar</button>
        <button className="btn sm" onClick={() => setAberto(false)}>Cancelar</button></>}
      {aviso}
    </div>
  );
}

export function NomeSocios({ ano, inicial }: { ano: number; inicial: string }) {
  const [v, setV] = useState(inicial);
  const { p, correr, aviso } = useAcao();
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
      <input value={v} onChange={(e) => setV(e.target.value)} placeholder="ex.: CRAVO" style={{ maxWidth: 220 }} />
      <button className="btn pri sm" disabled={p || !v.trim()} onClick={() => correr(() => guardarNomeSocios(ano, v))}>Guardar para {ano}</button>{aviso}
    </div>
  );
}

export function Pessoa({ p: inicial }: { p: { id?: string; nome: string; email: string; perfil: string; ativo: boolean } }) {
  const [v, setV] = useState(inicial);
  const { p, correr, aviso } = useAcao();
  return (
    <tr>
      <td><input value={v.nome} onChange={(e) => setV({ ...v, nome: e.target.value })} placeholder="Nome" /></td>
      <td><input value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} placeholder="nome@casota.pt" /></td>
      <td><select value={v.perfil} onChange={(e) => setV({ ...v, perfil: e.target.value })}>
        <option value="socio">Sócio (vê tudo)</option><option value="colaboradora">Colaborador(a)</option><option value="producao">Produção</option><option value="leitura">Só leitura</option></select></td>
      <td><label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={v.ativo} onChange={(e) => setV({ ...v, ativo: e.target.checked })} style={{ width: 'auto' }} /> ativa</label></td>
      <td><button className="btn sm" disabled={p} onClick={() => correr(() => guardarPessoa(v))}>{v.id ? 'Guardar' : 'Acrescentar'}</button> {aviso}</td>
    </tr>
  );
}

export function Categoria({ nome, ativa }: { nome: string; ativa: boolean }) {
  const [a, setA] = useState(ativa);
  const { p, correr } = useAcao();
  return <button className={`chip ${a ? 'on' : ''}`} disabled={p} title={a ? 'Clicar para esconder da lista' : 'Clicar para voltar a mostrar'} onClick={() => correr(async () => { const r = await alternarCategoria(nome, !a); if (!r.erro) setA(!a); return r; })}>{nome}</button>;
}

export function NovaCategoria() {
  const [nome, setNome] = useState('');
  const { p, correr, aviso } = useAcao();
  const criar = () => correr(async () => { const r = await novaCategoria(nome); if (!r.erro) setNome(''); return r; }, 'Categoria acrescentada.');
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10, flexWrap: 'wrap' }}>
      <input value={nome} onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); criar(); } }} placeholder="Nova categoria, ex.: Formação" style={{ maxWidth: 260 }} />
      <button className="btn sm" disabled={p || !nome.trim()} onClick={criar}>+ Acrescentar categoria</button>{aviso}
    </div>
  );
}
