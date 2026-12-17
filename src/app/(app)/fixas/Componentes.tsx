'use client';
import { useState, useTransition } from 'react';
import { EscolherData } from '@/components/EscolherData';
import { CATEGORIAS_FIXAS } from '@/lib/categoriasFixas';
import { guardarFixa, mudarValor, terminarFixa, apagarFixa, guardarReais, type DadosFixa } from './actions';

const CATEGORIAS = CATEGORIAS_FIXAS;
const PER = [['mensal', 'Mensal'], ['trimestral', 'Trimestral'], ['semestral', 'Semestral'], ['anual', 'Anual'], ['unico', 'Único (lançamento individual)']];
const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const n = (s: string) => Number(String(s).replace(/\s/g, '').replace(',', '.'));
const t = (x: number | null | undefined) => (x === null || x === undefined ? '' : String(x).replace('.', ','));

export function FormFixa({ inicial, id, hoje, onFim }: { inicial?: Partial<DadosFixa>; id?: number; hoje: string; onFim?: () => void }) {
  const [d, setD] = useState<DadosFixa>({ grupo: 'estrutura', categoria: '', descricao: '', pessoas: '', nPessoas: 1, periodicidade: 'mensal', valor: 0, inicio: hoje, fim: '', sujeitoSS: true, taxaSS: '', observacoes: '', ...inicial });
  const [valor, setValor] = useState(t(inicial?.valor ?? null));
  const [erro, setErro] = useState('');
  const [p, start] = useTransition();
  const m = (o: Partial<DadosFixa>) => setD({ ...d, ...o });
  return (
    <div className="form">
      <div className="lin">
        <div className="campo"><span className="rot">Grupo</span><select value={d.grupo} onChange={(e) => m({ grupo: e.target.value, categoria: '' })}><option value="estrutura">Estrutura</option><option value="pessoal">Pessoal</option></select></div>
        <div className="campo"><span className="rot">Categoria</span><select value={d.categoria} onChange={(e) => m({ categoria: e.target.value })}><option value="" disabled>Escolher…</option>{CATEGORIAS[d.grupo as 'estrutura'].map((c) => <option key={c}>{c}</option>)}</select></div>
        <div className="campo" style={{ gridColumn: 'span 2' }}><span className="rot">{d.grupo === 'pessoal' ? 'Rubrica' : 'Despesa'}</span><input value={d.descricao} onChange={(e) => m({ descricao: e.target.value })} placeholder={d.grupo === 'pessoal' ? 'ex.: Vencimento base' : 'ex.: Google Workspace'} /></div>
      </div>
      <div className="lin">
        <div className="campo"><span className="rot">Periodicidade</span><select value={d.periodicidade} onChange={(e) => m({ periodicidade: e.target.value })}>{PER.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div className="campo"><span className="rot">{d.grupo === 'pessoal' ? 'Valor por pessoa (€)' : 'Valor por vez (€)'}</span><input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} /></div>
        {d.grupo === 'pessoal' && <div className="campo"><span className="rot">N.º de pessoas</span><input inputMode="decimal" value={t(d.nPessoas)} onChange={(e) => m({ nPessoas: n(e.target.value) })} /></div>}
        <div className="campo"><span className="rot">{d.periodicidade === 'unico' ? 'Data' : 'Início (1.ª vez)'}</span><EscolherData valor={d.inicio} onChange={(v) => m({ inicio: v })} /></div>
        {d.periodicidade !== 'unico' && <div className="campo"><span className="rot">Fim (opcional)</span><input type="date" value={d.fim} onChange={(e) => m({ fim: e.target.value })} /></div>}
      </div>
      {d.grupo === 'pessoal' && <div className="lin">
        <div className="campo"><span className="rot">A quem se aplica</span><input value={d.pessoas} onChange={(e) => m({ pessoas: e.target.value })} placeholder="ex.: Manel, Miguel, Pedro, Rui, Telmo" /></div>
        <label className="escolha" style={{ alignSelf: 'end' }}><input type="checkbox" checked={d.sujeitoSS} onChange={(e) => m({ sujeitoSS: e.target.checked })} /> <span>Sujeito a Segurança Social patronal</span></label>
        {d.sujeitoSS && <div className="campo"><span className="rot">Taxa própria % (vazio = geral)</span><input inputMode="decimal" value={d.taxaSS} onChange={(e) => m({ taxaSS: e.target.value })} placeholder="ex.: 11,875" /></div>}
        {d.sujeitoSS && d.taxaSS.trim() && <div className="campo"><span className="rot">Taxa própria até (depois volta à geral)</span><EscolherData valor={d.taxaSSFim ?? ''} onChange={(x) => m({ taxaSSFim: x })} /></div>}
      </div>}
      <div className="campo"><span className="rot">Observações</span><input value={d.observacoes} onChange={(e) => m({ observacoes: e.target.value })} /></div>
      {erro && <span className="erro small">{erro}</span>}
      <div style={{ display: 'flex', gap: 8 }}>
        <button className="btn pri sm" disabled={p} onClick={() => start(async () => { const r = await guardarFixa({ ...d, valor: n(valor) }, id); if (r.erro) setErro(r.erro); else { setErro(''); onFim?.(); if (!id) { setValor(''); m({ descricao: '', observacoes: '' }); } } })}>{id ? 'Guardar alterações' : 'Acrescentar'}</button>
        {onFim && <button className="btn sm" onClick={onFim}>Cancelar</button>}
      </div>
    </div>
  );
}

export function AcoesFixa({ id, dados, ano, hoje, mensal, reais, previstos }: { id: number; dados: DadosFixa; ano: number; hoje: string; mensal: boolean; reais: (number | null)[]; previstos: number[] }) {
  const [modo, setModo] = useState<'' | 'editar' | 'valor' | 'terminar' | 'reais'>('');
  const [valor, setValor] = useState('');
  const [dataX, setDataX] = useState(hoje);
  const [mes, setMes] = useState(reais.map((x) => t(x)));
  const [erro, setErro] = useState('');
  const [p, start] = useTransition();
  const correr = (fn: () => Promise<{ erro?: string }>) => start(async () => { const r = await fn(); if (r.erro) setErro(r.erro); else { setErro(''); setModo(''); } });
  return (
    <div className="small">
      <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button className="lnk small" onClick={() => setModo(modo === 'valor' ? '' : 'valor')}>Mudar valor</button>
        <button className="lnk small" onClick={() => setModo(modo === 'terminar' ? '' : 'terminar')}>{dados.fim ? 'Fim' : 'Terminar'}</button>
        {mensal && <button className="lnk small" onClick={() => setModo(modo === 'reais' ? '' : 'reais')}>Valores reais</button>}
        <button className="lnk small" onClick={() => setModo(modo === 'editar' ? '' : 'editar')}>Editar</button>
        <button className="lnk small erro" disabled={p} onClick={() => { if (confirm(`Apagar «${dados.descricao}»? Para deixar de contar a partir de uma data, usa «Terminar».`)) correr(() => apagarFixa(id)); }}>Apagar</button>
      </span>
      {modo === 'valor' && <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 6, flexWrap: 'wrap' }}>
        <input inputMode="decimal" placeholder="novo valor €" value={valor} onChange={(e) => setValor(e.target.value)} style={{ width: 110 }} /> a partir de <div style={{ width: 150 }}><EscolherData valor={dataX} onChange={setDataX} /></div>
        <button className="btn pri sm" disabled={p} onClick={() => correr(() => mudarValor(id, n(valor), dataX))}>Guardar</button>
        <span className="muted">O valor antigo fica até à véspera.</span></div>}
      {modo === 'terminar' && <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 6, flexWrap: 'wrap' }}>
        Última vez a <div style={{ width: 150 }}><EscolherData valor={dados.fim || dataX} onChange={setDataX} /></div>
        <button className="btn pri sm" disabled={p} onClick={() => correr(() => terminarFixa(id, dataX))}>Terminar</button>
        {dados.fim && <button className="btn sm" disabled={p} onClick={() => correr(() => terminarFixa(id, null))}>Continuar sem fim</button>}</div>}
      {modo === 'reais' && <div style={{ marginTop: 6 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 4 }}>
          {MESES.map((nm, i) => <label key={nm} className="small muted" style={{ display: 'grid' }}>{nm}<input inputMode="decimal" value={mes[i]} placeholder={t(previstos[i])} onChange={(e) => setMes(mes.map((x, j) => (j === i ? e.target.value : x)))} style={{ padding: '3px 5px' }} /></label>)}
        </div>
        <div style={{ display: 'flex', gap: 6, marginTop: 6 }}><button className="btn pri sm" disabled={p} onClick={() => correr(() => guardarReais(id, ano, mes.map((x) => (x.trim() === '' ? null : n(x)))))}>Guardar {ano}</button>
          <span className="muted">Vazio = usa o previsto.</span></div></div>}
      {modo === 'editar' && <div className="card" style={{ marginTop: 6 }}><FormFixa inicial={dados} id={id} hoje={hoje} onFim={() => setModo('')} /></div>}
      {erro && <div className="erro">{erro}</div>}
    </div>
  );
}

export function NovaFixa({ hoje }: { hoje: string }) {
  const [aberto, setAberto] = useState(false);
  if (!aberto) return <button className="btn pri" onClick={() => setAberto(true)}>+ Nova despesa fixa</button>;
  return <div className="card" style={{ marginBottom: 16 }}><h3>Nova despesa fixa</h3><FormFixa hoje={hoje} onFim={() => setAberto(false)} /></div>;
}
