'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { EscolherData } from '@/components/EscolherData';
import { supabaseBrowser } from '@/lib/supabase/client';
import { guardar, apagar, ordenar } from './actions';

export type Campo = {
  k: string; rot: string;
  tipo?: 'texto' | 'area' | 'data' | 'hora' | 'url' | 'num' | 'bool' | 'opcoes' | 'multi' | 'foto' | 'fotos';
  opcoes?: (string | { v: string; t: string })[];
  span?: 1 | 2 | 3; dica?: string;
};
type Linha = Record<string, unknown> & { id: number };
const txt = (v: unknown) => (v == null ? '' : String(v));
const opc = (o: string | { v: string; t: string }) => (typeof o === 'string' ? { v: o, t: o } : o);

/** Reduz uma foto no browser (máx. 1600 px, JPEG) e guarda-a no armazenamento de produção. */
export async function enviarFoto(ficheiro: File, pasta: string): Promise<string> {
  const img = await createImageBitmap(ficheiro);
  const esc = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * esc); c.height = Math.round(img.height * esc);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), 'image/jpeg', 0.82));
  const caminho = `${pasta}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await supabaseBrowser().storage.from('producao').upload(caminho, blob, { contentType: 'image/jpeg' });
  if (error) throw new Error(error.message);
  return caminho;
}

function CampoEdit({ c, v, set, fotos, pasta }: { c: Campo; v: unknown; set: (x: unknown) => void; fotos: Record<string, string>; pasta: string }) {
  const [aEnviar, setAEnviar] = useState(false);
  const [locais, setLocais] = useState<Record<string, string>>({});
  if (c.tipo === 'area') return <textarea rows={3} value={txt(v)} onChange={(e) => set(e.target.value)} placeholder={c.dica} />;
  if (c.tipo === 'data') return <EscolherData valor={txt(v)} onChange={set} />;
  if (c.tipo === 'bool') return <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={!!v} onChange={(e) => set(e.target.checked)} /> {c.dica ?? 'Sim'}</label>;
  if (c.tipo === 'multi') {
    const sel = ((v as (string | number)[]) ?? []).map(String);
    return <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>{c.opcoes!.map(opc).map((o) => <label key={o.v} className="small" style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
      <input type="checkbox" checked={sel.includes(o.v)} onChange={(e) => set(e.target.checked ? [...sel, o.v] : sel.filter((x) => x !== o.v))} />{o.t}</label>)}
      {!c.opcoes!.length && <span className="small muted">{c.dica}</span>}</div>;
  }
  if (c.tipo === 'opcoes') return <select value={txt(v)} onChange={(e) => set(e.target.value)}><option value="">—</option>{c.opcoes!.map(opc).map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}</select>;
  if (c.tipo === 'foto' || c.tipo === 'fotos') {
    const lista = c.tipo === 'foto' ? (v ? [String(v)] : []) : ((v as string[]) ?? []);
    const ver = (p: string) => locais[p] ?? fotos[p];
    return (
      <div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
          {lista.map((p) => <span key={p} style={{ position: 'relative' }}>{ver(p) ? <img src={ver(p)} alt="" style={{ height: 64, borderRadius: 6 }} /> : <span className="tag">foto</span>}
            <button type="button" className="lnk erro small" onClick={() => set(c.tipo === 'foto' ? null : lista.filter((x) => x !== p))}> ✕</button></span>)}
        </div>
        <input type="file" accept="image/*" multiple={c.tipo === 'fotos'} disabled={aEnviar} onChange={async (e) => {
          const fs = [...(e.target.files ?? [])]; if (!fs.length) return; setAEnviar(true);
          try {
            const novos: string[] = [];
            for (const f of fs) { const p = await enviarFoto(f, pasta); novos.push(p); setLocais((l) => ({ ...l, [p]: URL.createObjectURL(f) })); }
            set(c.tipo === 'foto' ? novos[0] : [...lista, ...novos]);
          } catch (err) { alert(`Não foi possível enviar a foto: ${(err as Error).message}`); } finally { setAEnviar(false); e.target.value = ''; }
        }} />{aEnviar && <span className="small muted"> a enviar…</span>}
      </div>
    );
  }
  if (c.tipo === 'hora') return <input type="time" value={txt(v).slice(0, 5)} onChange={(e) => set(e.target.value)} />;
  return <input type={c.tipo === 'url' ? 'url' : 'text'} inputMode={c.tipo === 'num' ? 'decimal' : undefined} value={txt(v)} onChange={(e) => set(e.target.value)} placeholder={c.dica} />;
}

export function Formulario({ tabela, campos, inicial, fixos, fotos = {}, pasta, onFim, rotuloGuardar }: {
  tabela: string; campos: Campo[]; inicial: Record<string, unknown>; fixos: Record<string, unknown>; fotos?: Record<string, string>; pasta: string; onFim: () => void; rotuloGuardar?: string;
}) {
  const router = useRouter();
  const [d, setD] = useState<Record<string, unknown>>(inicial);
  const [erro, setErro] = useState('');
  const [p, start] = useTransition();
  const id = inicial.id as number | undefined;
  return (
    <div className="form" style={{ background: 'var(--soft)', padding: 12, borderRadius: 10, margin: '8px 0' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
        {campos.map((c) => (
          <div key={c.k} className="campo" style={{ gridColumn: c.span === 3 || c.tipo === 'area' || c.tipo === 'fotos' || c.tipo === 'multi' ? '1 / -1' : c.span === 2 ? 'span 2' : undefined }}>
            <span className="rot">{c.rot}</span>
            <CampoEdit c={c} v={d[c.k]} set={(x) => setD((o) => ({ ...o, [c.k]: x }))} fotos={fotos} pasta={pasta} />
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10, flexWrap: 'wrap' }}>
        <button className="btn pri sm" disabled={p} onClick={() => start(async () => { setErro(''); const r = await guardar(tabela, { ...d, ...fixos }, id); if (r.erro) setErro(r.erro); else { onFim(); router.refresh(); } })}>{rotuloGuardar ?? (id ? 'Guardar' : 'Acrescentar')}</button>
        <button className="btn sm" onClick={onFim}>Cancelar</button>
        {id && <button className="lnk erro small" style={{ marginLeft: 'auto' }} disabled={p} onClick={() => { if (confirm('Apagar?')) start(async () => { const r = await apagar(tabela, id); if (r.erro) setErro(r.erro); else { onFim(); router.refresh(); } }); }}>Apagar</button>}
        {erro && <span className="erro small">{erro}</span>}
      </div>
    </div>
  );
}

/** Lista genérica: cada linha mostra os campos principais; carregar em Editar abre o formulário. */
export function Lista({ tabela, campos, linhas, fixos, principal, secundarios = [], links = [], fotos = {}, pasta, novo = '+ Acrescentar', vazio = 'Ainda não há nada.', ordenavel, marcar, base = {} }: {
  tabela: string; campos: Campo[]; linhas: Linha[]; fixos: Record<string, unknown>; principal: string; secundarios?: string[]; links?: { k: string; t: string }[];
  fotos?: Record<string, string>; pasta: string; novo?: string; vazio?: string; ordenavel?: boolean; marcar?: { k: string; t: string }; base?: Record<string, unknown>;
}) {
  const router = useRouter();
  const [editar, setEditar] = useState<number | 'novo' | null>(null);
  const [p, start] = useTransition();
  const mover = (i: number, dir: -1 | 1) => { const ids = linhas.map((l) => l.id); const j = i + dir; if (j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]]; start(async () => { await ordenar(tabela, ids); router.refresh(); }); };
  const nomeOpcao = (c: Campo | undefined, v: unknown) => (c?.opcoes ? (c.opcoes.map(opc).find((o) => o.v === v)?.t ?? txt(v)) : txt(v));
  return (
    <div>
      {linhas.map((l, i) => editar === l.id ? (
        <Formulario key={l.id} tabela={tabela} campos={campos} inicial={l} fixos={fixos} fotos={fotos} pasta={pasta} onFim={() => setEditar(null)} />
      ) : (
        <div key={l.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '8px 0', borderBottom: '1px solid var(--line)', opacity: marcar && l[marcar.k] ? 0.55 : 1 }}>
          {marcar && <input type="checkbox" title={marcar.t} checked={!!l[marcar.k]} disabled={p} style={{ marginTop: 4 }} onChange={(e) => start(async () => { await guardar(tabela, { ...l, ...fixos, [marcar.k]: e.target.checked }, l.id); router.refresh(); })} />}
          {campos.filter((c) => c.tipo === 'foto' || c.tipo === 'fotos').map((c) => { const f = c.tipo === 'foto' ? (l[c.k] as string) : ((l[c.k] as string[]) ?? [])[0]; return f && fotos[f] ? <img key={c.k} src={fotos[f]} alt="" style={{ width: 72, height: 54, objectFit: 'cover', borderRadius: 6, flex: 'none' }} /> : null; })}
          <div style={{ flex: 1, minWidth: 0 }}>
            <b style={{ textDecoration: marcar && l[marcar.k] ? 'line-through' : undefined }}>{txt(l[principal]) || '—'}</b>
            {secundarios.some((k) => l[k]) && <div className="small muted">{secundarios.filter((k) => l[k] != null && l[k] !== '').map((k) => nomeOpcao(campos.find((c) => c.k === k), l[k])).join(' · ')}</div>}
            {links.some((x) => l[x.k]) && <div className="small" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>{links.filter((x) => l[x.k]).map((x) => <a key={x.k} href={txt(l[x.k])} target="_blank" rel="noreferrer">{x.t}</a>)}</div>}
          </div>
          <div className="small" style={{ display: 'flex', gap: 8, flex: 'none' }}>
            {ordenavel && <><button className="lnk" disabled={p || i === 0} onClick={() => mover(i, -1)} title="Subir">↑</button><button className="lnk" disabled={p || i === linhas.length - 1} onClick={() => mover(i, 1)} title="Descer">↓</button></>}
            <button className="lnk" onClick={() => setEditar(l.id)}>Editar</button>
          </div>
        </div>
      ))}
      {!linhas.length && editar !== 'novo' && vazio && <p className="muted small">{vazio}</p>}
      {novo === '' ? null : editar === 'novo' ? <Formulario tabela={tabela} campos={campos} inicial={{ ...base, ...(ordenavel ? { ordem: linhas.length + 1 } : {}) }} fixos={fixos} fotos={fotos} pasta={pasta} onFim={() => setEditar(null)} />
        : <button className="btn sm" style={{ marginTop: 10 }} onClick={() => setEditar('novo')}>{novo}</button>}
    </div>
  );
}
