'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { EscolherData } from '@/components/EscolherData';
import { supabaseBrowser } from '@/lib/supabase/client';
import { CAMPOS_DOC } from '@/lib/contabilidade';
import { guardarAtivo, confirmarAtivo, abaterAtivo, amortizacaoConfirmada, apagarAtivo, passarACusto, guardarDocumento, apagarDocumento, abrirDocumento, type DadosAtivo } from './actions';

const eur = (x: number) => new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(x);
const pt = (x: number | null | undefined) => (x === null || x === undefined ? '' : String(x).replace('.', ','));
const CATS = ['Câmaras', 'Óticas', 'Luz', 'Som', 'Grip e suportes', 'Informática', 'Mobiliário', 'Viaturas', 'Outros'];

export function FormAtivo({ inicial, despesas, onFim }: { inicial: DadosAtivo; despesas: { id: string; texto: string }[]; onFim: () => void }) {
  const [d, setD] = useState(inicial);
  const [erro, setErro] = useState('');
  const [p, start] = useTransition();
  const m = (x: Partial<DadosAtivo>) => setD({ ...d, ...x });
  const guardar = () => start(async () => { setErro(''); const r = await guardarAtivo(d); if (r.erro) setErro(r.erro); else onFim(); });
  return (
    <div className="form" style={{ background: 'var(--soft)', padding: 12, borderRadius: 10, marginTop: 10 }}>
      <div className="lin">
        <div className="campo" style={{ gridColumn: 'span 2' }}><span className="rot">Bem</span><input value={d.descricao} onChange={(e) => m({ descricao: e.target.value })} placeholder="ex.: Blackmagic Pocket 6K Pro" /></div>
        <div className="campo"><span className="rot">Categoria</span><input list="cats-ativo" value={d.categoria} onChange={(e) => m({ categoria: e.target.value })} /><datalist id="cats-ativo">{CATS.map((c) => <option key={c} value={c} />)}</datalist></div>
      </div>
      <div className="lin">
        <div className="campo"><span className="rot">Data de compra</span><EscolherData valor={d.inicio} onChange={(x) => m({ inicio: x })} /></div>
        <div className="campo"><span className="rot">Valor sem IVA (€)</span><input inputMode="decimal" value={d.valor} onChange={(e) => m({ valor: e.target.value })} /></div>
        <div className="campo"><span className="rot">Vida útil (anos)</span><input inputMode="decimal" value={d.vida} onChange={(e) => m({ vida: e.target.value })} placeholder="3" /></div>
      </div>
      <div className="lin">
        <div className="campo"><span className="rot">Pago por</span><select value={d.socio ? 's' : 'c'} onChange={(e) => m({ socio: e.target.value === 's' })}><option value="c">Casota</option><option value="s">Sócio (pagamento de sócio)</option></select></div>
        <div className="campo"><span className="rot">Estado</span><select value={d.provisorio ? 'p' : 'i'} onChange={(e) => m({ provisorio: e.target.value === 'p' })}><option value="p">Provisório (falta a contabilidade confirmar)</option><option value="i">No inventário da contabilidade</option></select></div>
        <div className="campo"><span className="rot">Despesa ligada (opcional)</span><select value={d.despesaId} onChange={(e) => m({ despesaId: e.target.value })}><option value="">Nenhuma</option>{despesas.map((x) => <option key={x.id} value={x.id}>{x.texto}</option>)}</select></div>
      </div>
      <div className="campo"><span className="rot">Notas</span><input value={d.notas} onChange={(e) => m({ notas: e.target.value })} placeholder="ex.: número de série, onde está" /></div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><button className="btn pri sm" disabled={p} onClick={guardar}>{d.id ? 'Guardar' : 'Acrescentar ativo'}</button><button className="btn sm" onClick={onFim}>Cancelar</button>{erro && <span className="erro small">{erro}</span>}</div>
    </div>
  );
}

export function NovoAtivo({ hoje, despesas, prefill }: { hoje: string; despesas: { id: string; texto: string }[]; prefill?: Partial<DadosAtivo> & { rotulo?: string } }) {
  const [aberto, setAberto] = useState(false);
  const base: DadosAtivo = { descricao: '', categoria: '', inicio: hoje, valor: '', vida: '3', socio: false, provisorio: true, despesaId: '', notas: '' };
  if (!aberto) return <button className={prefill ? 'lnk' : 'btn sm'} onClick={() => setAberto(true)}>{prefill?.rotulo ?? '+ Novo ativo'}</button>;
  const { rotulo: _r, ...pf } = prefill ?? {}; void _r;
  return <FormAtivo inicial={{ ...base, ...pf }} despesas={despesas} onFim={() => setAberto(false)} />;
}

export function AcoesAtivo({ a, ano, despesas, hoje }: { a: DadosAtivo & { id: string; abate: string | null; abateValor: number | null; confirmada: number | null; estimada: number }; ano: number; despesas: { id: string; texto: string }[]; hoje: string }) {
  const [modo, setModo] = useState<'' | 'editar' | 'abate' | 'conf'>('');
  const [aberto, setAberto] = useState(false);
  const [data, setData] = useState(a.abate ?? hoje);
  const [venda, setVenda] = useState(pt(a.abateValor));
  const [conf, setConf] = useState(pt(a.confirmada));
  const [erro, setErro] = useState('');
  const [p, start] = useTransition();
  const correr = (f: () => Promise<{ erro?: string }>) => start(async () => { setErro(''); const r = await f(); if (r.erro) setErro(r.erro); else setModo(''); });
  if (modo === 'editar') return <FormAtivo inicial={a} despesas={despesas} onFim={() => setModo('')} />;
  if (!aberto) return <button className="lnk small" onClick={() => setAberto(true)}>Gerir</button>;
  return (
    <div className="small" style={{ display: 'grid', gap: 4 }}>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button className="lnk" onClick={() => setModo('editar')}>Editar</button>
        {a.provisorio ? <button className="lnk" disabled={p} onClick={() => correr(() => confirmarAtivo(a.id, false))}>Confirmado pela contabilidade</button>
          : <button className="lnk muted" disabled={p} onClick={() => correr(() => confirmarAtivo(a.id, true))}>Voltar a provisório</button>}
        <button className="lnk" onClick={() => setModo(modo === 'conf' ? '' : 'conf')}>Amortização {ano} da contabilidade</button>
        <button className="lnk" onClick={() => setModo(modo === 'abate' ? '' : 'abate')}>{a.abate ? 'Venda/abate' : 'Vender ou abater'}</button>
        <button className="lnk" disabled={p} onClick={() => { if (confirm(`Passar «${a.descricao}» a custo direto?\n\nDeixa de ser investimento: a ficha do ativo sai e ${a.despesaId ? `a despesa ${a.despesaId} passa` : `é criada uma despesa geral de ${a.valor} € (o valor da ficha), que passa`} a contar inteira como custo no ano da compra (${a.inicio.slice(0, 4)}), em vez de ser amortizada.`)) correr(() => passarACusto(a.id)); }}>Passar a custo direto</button>
        <button className="lnk erro" disabled={p} onClick={() => { if (confirm(`Apagar o ativo «${a.descricao}»? Usar só se foi lançado por engano (para um bem vendido, usar «Vender ou abater»).`)) correr(() => apagarAtivo(a.id)); }}>Apagar</button>
      </div>
      {modo === 'conf' && (
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className="muted">Valor do mapa de amortizações de {ano} (estimativa da app: {eur(a.estimada)}):</span>
          <input inputMode="decimal" value={conf} onChange={(e) => setConf(e.target.value)} style={{ width: 110 }} placeholder="vazio = estimativa" />
          <button className="btn sm" disabled={p} onClick={() => correr(() => amortizacaoConfirmada(a.id, ano, conf))}>Guardar</button>
        </div>
      )}
      {modo === 'abate' && (
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className="muted">Data</span><EscolherData valor={data} onChange={setData} />
          <span className="muted">Valor de venda s/ IVA (0 se abatido)</span><input inputMode="decimal" value={venda} onChange={(e) => setVenda(e.target.value)} style={{ width: 100 }} />
          <button className="btn sm" disabled={p} onClick={() => correr(() => abaterAtivo(a.id, data, venda))}>Guardar</button>
          {a.abate && <button className="btn sm" disabled={p} onClick={() => correr(() => abaterAtivo(a.id, null, ''))}>Anular venda/abate</button>}
        </div>
      )}
      {erro && <span className="erro">{erro}</span>}
    </div>
  );
}

// ---------- documentos da contabilidade ----------
export function NovoDocumento({ ano, hoje }: { ano: number; hoje: string }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [tipo, setTipo] = useState('demonstracao_resultados');
  const [data, setData] = useState(hoje);
  const [valores, setValores] = useState<Record<string, string>>({});
  const [notas, setNotas] = useState('');
  const [ficheiro, setFicheiro] = useState<File | null>(null);
  const [erro, setErro] = useState('');
  const [p, start] = useTransition();
  if (!aberto) return <button className="btn sm" onClick={() => setAberto(true)}>+ Carregar documento</button>;
  const guardar = () => start(async () => {
    setErro('');
    let caminho: string | null = null;
    if (ficheiro) {
      if (ficheiro.size > 20 * 1024 * 1024) { setErro('O ficheiro tem mais de 20 MB.'); return; }
      caminho = `${ano}/${tipo}/${Date.now()}-${ficheiro.name.normalize('NFKD').replace(/[^\w.\-]+/g, '_')}`;
      const { error } = await supabaseBrowser().storage.from('contabilidade').upload(caminho, ficheiro, { upsert: false });
      if (error) { setErro(`Não foi possível guardar o ficheiro: ${error.message}`); return; }
    }
    const vs: Record<string, number> = {};
    for (const [k, v] of Object.entries(valores)) { const x = Number(v.replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); if (v.trim() && Number.isFinite(x)) vs[k] = x; }
    const r = await guardarDocumento({ exercicio: ano, tipo, data, nome: ficheiro?.name ?? null, caminho, valores: vs, notas });
    if (r.erro) setErro(r.erro); else { setAberto(false); setValores({}); setNotas(''); setFicheiro(null); router.refresh(); }
  });
  return (
    <div className="form" style={{ background: 'var(--soft)', padding: 12, borderRadius: 10, marginTop: 10 }}>
      <div className="lin">
        <div className="campo"><span className="rot">Documento</span><select value={tipo} onChange={(e) => setTipo(e.target.value)}>{Object.entries(CAMPOS_DOC).map(([k, v]) => <option key={k} value={k}>{v.nome}</option>)}</select></div>
        <div className="campo"><span className="rot">Período até (ex.: 31/10 para um balancete de outubro)</span><EscolherData valor={data} onChange={setData} /></div>
        <div className="campo"><span className="rot">Ficheiro (PDF ou Excel)</span><input type="file" accept=".pdf,.xlsx,.xls,.csv" onChange={(e) => setFicheiro(e.target.files?.[0] ?? null)} /></div>
      </div>
      {CAMPOS_DOC[tipo].campos.length > 0 && (
        <>
          <div className="small muted">Copia do documento os valores principais (do ano {ano}, sem IVA). Os que ficarem vazios não entram na comparação.</div>
          <div className="lin">{CAMPOS_DOC[tipo].campos.map(([k, rot]) => <div key={k} className="campo"><span className="rot">{rot}</span><input inputMode="decimal" value={valores[k] ?? ''} onChange={(e) => setValores({ ...valores, [k]: e.target.value })} /></div>)}</div>
        </>
      )}
      <div className="campo"><span className="rot">Notas</span><input value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="ex.: provisório, enviado pela contabilista a 15/01" /></div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><button className="btn pri sm" disabled={p} onClick={guardar}>Guardar</button><button className="btn sm" onClick={() => setAberto(false)}>Cancelar</button>{erro && <span className="erro small">{erro}</span>}</div>
    </div>
  );
}

export function AcoesDocumento({ id, temFicheiro }: { id: number; temFicheiro: boolean }) {
  const [p, start] = useTransition();
  const [erro, setErro] = useState('');
  return (
    <span className="small" style={{ whiteSpace: 'nowrap' }}>
      {temFicheiro && <button className="lnk" disabled={p} onClick={() => start(async () => { const r = await abrirDocumento(id); if (r.url) window.open(r.url, '_blank'); else setErro(r.erro ?? ''); })}>Abrir</button>}{' '}
      <button className="lnk erro" disabled={p} onClick={() => { if (confirm('Apagar este documento?')) start(async () => { const r = await apagarDocumento(id); if (r.erro) setErro(r.erro); }); }}>Apagar</button>
      {erro && <span className="erro"> {erro}</span>}
    </span>
  );
}
