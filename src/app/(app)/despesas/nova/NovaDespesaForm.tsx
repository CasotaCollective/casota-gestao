'use client';
import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { EscolherProjeto, type Escolha, type OpcaoProjeto } from '@/components/EscolherProjeto';
import { custoLiquido, ibanValido, REGIMES_IVA, REGIME_MANUAL, type RegimeIva } from '@/domain/despesas';
import { eur } from '@/lib/formato';
import { Campo } from '@/components/Campo';
import { EscolherData } from '@/components/EscolherData';
import { novaDespesa, type TipoPag } from '../actions';
import { criarProjeto } from '../../horas/actions';

const n = (s: string) => Number(s.replace(/\s/g, '').replace(',', '.'));

export function NovaDespesaForm({ hoje, socio, euId, projetos, pessoas, externos, nomesSocios, categorias }: {
  hoje: string; socio: boolean; euId: string; projetos: OpcaoProjeto[]; categorias: string[];
  pessoas: { id: string; nome: string; perfil: string }[]; externos: { id: string; nome: string; iban: string | null }[]; nomesSocios: Record<number, string>;
}) {
  const router = useRouter();
  const [data, setData] = useState(hoje);
  const [descricao, setDescricao] = useState('');
  const [fornecedor, setFornecedor] = useState('');
  const [total, setTotal] = useState('');
  const [regime, setRegime] = useState<string>('23% · deduz 100%');
  const [manual, setManual] = useState('');
  const [categoria, setCategoria] = useState('');
  const [novaCat, setNovaCat] = useState('');
  const [tipo, setTipo] = useState<TipoPag>('pago_pela_casota');
  const [projeto, setProjeto] = useState<Escolha>(null);
  const [geral, setGeral] = useState(false);
  const [investimento, setInvestimento] = useState(false);
  const [possivel, setPossivel] = useState(false);
  const [anos, setAnos] = useState('3');
  const [quem, setQuem] = useState(euId);            // adiantamento / sócio que pagou
  const [externo, setExterno] = useState('');        // '' = da equipa; 'novo'; ou id
  const [extNome, setExtNome] = useState('');
  const [extIban, setExtIban] = useState('');
  const [scan, setScan] = useState(false);
  const [erro, setErro] = useState('');
  const [p, start] = useTransition();

  const liquido = useMemo(() => {
    const t = n(total); if (!(t >= 0)) return null;
    if (regime === REGIME_MANUAL) { const m = n(manual); return m >= 0 ? m : null; }
    return custoLiquido(t, regime as RegimeIva);
  }, [total, regime, manual]);
  const socios = pessoas.filter((x) => x.perfil === 'socio');
  const ano = Number(data.slice(0, 4));
  const nomeSocios = nomesSocios[ano];
  const ibanOk = !extIban || ibanValido(extIban);

  function guardar(e: React.FormEvent) {
    e.preventDefault(); setErro('');
    if (tipo !== 'suportado_por_socio' && !projeto && !geral) { setErro('Escolhe o projeto, ou marca «Despesa geral».'); return; }
    start(async () => {
      const r = await novaDespesa({
        data, descricao, fornecedor, total: n(total), regime, custoManual: regime === REGIME_MANUAL ? n(manual) : null,
        categoria: categoria === '__nova__' ? novaCat : categoria, categoriaNova: categoria === '__nova__', tipo,
        projetoId: tipo === 'suportado_por_socio' || geral ? null : projeto?.id ?? null, investimento, anos: investimento ? Number(anos) : null,
        pagoPorPessoa: tipo === 'suportado_por_socio' || (tipo === 'adiantamento' && !externo) ? quem : null,
        externoId: tipo === 'adiantamento' && externo && externo !== 'novo' ? externo : null,
        externoNome: extNome, externoIban: extIban, scan, possivelInvestimento: possivel,
      });
      if (r.erro) setErro(r.erro); else { router.push(`/despesas?ok=${r.id}`); router.refresh(); }
    });
  }

  const tipos: [TipoPag, string, string][] = [
    ['pago_pela_casota', 'Pago pela Casota', 'Saiu da conta ou cartão da empresa'],
    ['por_pagar', 'Por pagar', 'A Casota ainda vai pagar ao fornecedor'],
    ['adiantamento', 'Adiantamento', 'Alguém pagou do seu bolso e tem de ser reembolsado'],
    ...(socio ? [['suportado_por_socio', 'Pagamento de sócio', 'Sócio pagou com o NIF da Casota (não é reembolsado)'] as [TipoPag, string, string]] : []),
  ];

  return (
    <form className="form" onSubmit={guardar}>
      <div className="lin">
        <Campo rotulo="Data da fatura" id="d-data"><EscolherData id="d-data" valor={data} onChange={setData} /></Campo>
        <Campo rotulo="Fornecedor"><input value={fornecedor} onChange={(e) => setFornecedor(e.target.value)} placeholder="ex.: Pingo Doce" /></Campo>
      </div>
      <Campo rotulo="Descrição"><input value={descricao} onChange={(e) => setDescricao(e.target.value)} required placeholder="ex.: Almoço da equipa na rodagem" /></Campo>
      <div className="lin">
        <Campo rotulo="Total com IVA (€)"><input inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} required placeholder="0,00" /></Campo>
        <Campo rotulo="Regime de IVA"><select value={regime} onChange={(e) => setRegime(e.target.value)}>
            {[...Object.keys(REGIMES_IVA), REGIME_MANUAL].map((r) => <option key={r}>{r}</option>)}
          </select>
        </Campo>
        {regime === REGIME_MANUAL && <Campo rotulo="Custo líquido (€)"><input inputMode="decimal" value={manual} onChange={(e) => setManual(e.target.value)} required /></Campo>}
        <Campo rotulo="Categoria"><select value={categoria} onChange={(e) => setCategoria(e.target.value)} required>
            <option value="" disabled>Escolher…</option>{categorias.map((c) => <option key={c}>{c}</option>)}
            <option value="__nova__">+ Nova categoria…</option>
          </select>
          {categoria === '__nova__' && <input autoFocus value={novaCat} onChange={(e) => setNovaCat(e.target.value)} placeholder="Nome da nova categoria" required />}
        </Campo>
      </div>
      {liquido !== null && n(total) > 0 && <p className="small muted" style={{ margin: 0 }}>Custo líquido para a Casota: <b className="n">{eur(liquido)}</b>{liquido < n(total) ? ` (IVA recuperado ${eur(n(total) - liquido)})` : ''}</p>}

      <div><div className="small muted" style={{ marginBottom: 6 }}>Como foi pago</div>
        <div style={{ display: 'grid', gap: 6 }}>
          {tipos.map(([k, t, s]) => (
            <label key={k} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', color: 'var(--ink)', fontSize: 14, cursor: 'pointer' }}>
              <input type="radio" name="tipo" checked={tipo === k} onChange={() => setTipo(k)} style={{ width: 'auto', marginTop: 3 }} />
              <span><b>{t}</b> <span className="muted small">· {s}</span></span>
            </label>
          ))}
        </div>
      </div>

      {tipo === 'adiantamento' && (
        <div className="card" style={{ padding: 12, display: 'grid', gap: 10 }}>
          <Campo rotulo="Quem adiantou"><select value={externo ? externo : quem} onChange={(e) => { const v = e.target.value; if (pessoas.some((x) => x.id === v)) { setQuem(v); setExterno(''); } else setExterno(v); }}>
              <optgroup label="Equipa">{pessoas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</optgroup>
              {externos.length > 0 && <optgroup label="Fora da equipa">{externos.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</optgroup>}
              <option value="novo">+ Outra pessoa (fora da equipa)…</option>
            </select>
          </Campo>
          {externo === 'novo' && (
            <div className="lin">
              <Campo rotulo="Nome"><input value={extNome} onChange={(e) => setExtNome(e.target.value)} required placeholder="Nome completo" /></Campo>
              <Campo rotulo="IBAN"><input value={extIban} onChange={(e) => setExtIban(e.target.value.toUpperCase())} required placeholder="PT50 …" style={!ibanOk ? { borderColor: 'var(--bad)' } : undefined} /></Campo>
            </div>
          )}
          {externo === 'novo' && !ibanOk && <p className="erro small" style={{ margin: 0 }}>Este IBAN não parece válido.</p>}
          <p className="muted small" style={{ margin: 0 }}>O reembolso fica pendente até um sócio o marcar como feito. O IBAN pode ser copiado na lista de despesas.</p>
        </div>
      )}

      {tipo === 'suportado_por_socio' ? (
        <div className="card" style={{ padding: 12, display: 'grid', gap: 10 }}>
          <Campo rotulo="Sócio que pagou"><select value={quem} onChange={(e) => setQuem(e.target.value)}>{socios.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></Campo>
          <p className="small muted" style={{ margin: 0 }}>Entra em <b>{nomeSocios ?? `Pagamentos de sócios ${ano}`}</b>{!nomeSocios ? ' (nome do ano ainda por definir)' : ''}. Conta como custo da empresa, sem projeto e sem reembolso.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 6 }}>
          <div className="small muted">Projeto</div>
          {!geral && <EscolherProjeto projetos={projetos} atividades={[]} comAtividades={false} valor={projeto} onChange={setProjeto} criar={criarProjeto} />}
          {socio && <label style={{ display: 'flex', gap: 8, alignItems: 'center', color: 'var(--ink)', fontSize: 14 }}>
            <input type="checkbox" checked={geral} onChange={(e) => setGeral(e.target.checked)} style={{ width: 'auto' }} /> Despesa geral da Casota (sem projeto)
          </label>}
        </div>
      )}

      {socio && (
        <div style={{ display: 'grid', gap: 6 }}>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', color: 'var(--ink)', fontSize: 14 }}>
            <input type="checkbox" checked={investimento} onChange={(e) => setInvestimento(e.target.checked)} style={{ width: 'auto' }} /> É um investimento (equipamento que dura vários anos)
          </label>
          {investimento && <Campo rotulo="Amortiza em quantos anos" style={{ maxWidth: 220 }}><input type="number" min={1} max={20} value={anos} onChange={(e) => setAnos(e.target.value)} /></Campo>}
        </div>
      )}

      {!socio && (
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', color: 'var(--ink)', fontSize: 14 }}>
          <input type="checkbox" checked={possivel} onChange={(e) => setPossivel(e.target.checked)} style={{ width: 'auto' }} /> Pode ser um investimento (equipamento que dura vários anos) · um sócio decide
        </label>
      )}

      <label style={{ display: 'flex', gap: 8, alignItems: 'center', color: 'var(--ink)', fontSize: 14 }}>
        <input type="checkbox" checked={scan} onChange={(e) => setScan(e.target.checked)} style={{ width: 'auto' }} /> Já enviei o scan da fatura para o BizDocs
      </label>

      {erro && <p className="erro small" style={{ margin: 0 }}>{erro}</p>}
      <div><button className="btn pri" disabled={p}>{p ? 'A guardar…' : 'Lançar despesa'}</button></div>
    </form>
  );
}
