'use client';
import { useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { calcVersao, type ModeloFinanceiro } from '@/domain/orcamento';
import { eur, h } from '@/lib/formato';
import { ESTADOS, FASES_ORC, TIPOS_EXT, NOME_TIPO, type LinhaDb } from '@/lib/orcamentos';
import { guardarVersao, mudarEstado, novaVersao } from '../actions';

interface Cat { id: number; servico: string; categoria: string; fase: string; tipo: string; unidade: string; preco_tabela: number; conta_horas: boolean }
interface Versao {
  id: string; opcao: string; versao: number; estado: string; nome_opcao: string | null; modelo: ModeloFinanceiro; taxa_iva: number;
  imprevistos_pct: number; desconto_pct: number; custo_hora: number; validade_dias: number; notas: string | null; descricao: string | null;
  servico_proposta: string | null; texto_direitos: string | null;
  data_envio: string | null; data_adjudicacao: string | null;
}
type L = {
  k: string; servico_id: number | null; servico: string; papel: string; categoria: string; fase: string; tipo: string; unidade: string;
  equipa: string; quantidade: string; preco_tabela: number | null; preco: string; custoExt: string; horas: string; horasManual: boolean; contaHoras: boolean; incluir: boolean;
  titular: string; meses: string; territorio: string;
};
const DIREITOS = 'Direitos / licenciamento';
const TIPOS_LIVRES = ['Trabalho interno', 'Custo direto', 'Subcontratação'];
const n = (s: string) => { const x = Number(String(s).replace(/\s/g, '').replace(',', '.')); return Number.isFinite(x) ? x : 0; };
const t = (x: number | null | undefined) => (x === null || x === undefined ? '' : String(x).replace('.', ','));
const pct = (x: number) => t(Math.round(x * 10000) / 100);
const auto = (l: L) => (l.contaHoras ? n(l.equipa) * n(l.quantidade) * (l.unidade === 'Dia' ? 7 : 1) : 0);
const eDireito = (l: L) => l.tipo === 'Direitos Casota' || l.tipo === 'Direitos terceiros';
let seq = 0; const chave = () => `l${++seq}`;

export function Editor({ versao, linhas: iniciais, catalogo, podeNovaOpcao, eUltima, orcId }: {
  versao: Versao; linhas: LinhaDb[]; catalogo: Cat[]; podeNovaOpcao: boolean; eUltima: boolean; orcId: string;
}) {
  const router = useRouter();
  const editavel = versao.estado === 'rascunho';
  const [modo, setModo] = useState<'editar' | 'resumo'>(editavel ? 'editar' : 'resumo');
  const catPor = useMemo(() => new Map(catalogo.map((c) => [c.id, c])), [catalogo]);
  const meios = useMemo(() => catalogo.filter((c) => c.fase === DIREITOS), [catalogo]);
  const [linhas, setLinhas] = useState<L[]>(() => iniciais.map((x) => {
    const c = x.servico_id ? catPor.get(x.servico_id) : undefined;
    const base: L = {
      k: chave(), servico_id: x.servico_id, servico: x.servico, papel: x.papel ?? '', categoria: x.categoria ?? '', fase: x.fase, tipo: x.tipo, unidade: x.unidade ?? '',
      equipa: t(Number(x.equipa)), quantidade: t(Number(x.quantidade)), preco_tabela: x.preco_tabela === null ? null : Number(x.preco_tabela), preco: t(Number(x.preco_aplicado)),
      custoExt: x.custo_ext_unit === null ? '' : t(Number(x.custo_ext_unit)), horas: t(Number(x.horas_pessoa)), horasManual: false,
      contaHoras: c?.conta_horas ?? (x.tipo === 'Trabalho interno' && (x.unidade === 'Hora' || Number(x.horas_pessoa) > 0)), incluir: x.incluir,
      titular: x.direitos_titular ?? (x.tipo === 'Direitos Casota' ? 'Casota' : ''), meses: x.direitos_meses ? String(x.direitos_meses) : '', territorio: x.direitos_territorio ?? '',
    };
    base.horasManual = Math.abs(Number(x.horas_pessoa) - auto(base)) > 0.001;
    return base;
  }));
  const [par, setPar] = useState({
    nome: versao.nome_opcao ?? '', imp: pct(versao.imprevistos_pct), desc: pct(versao.desconto_pct), iva: pct(versao.taxa_iva),
    validade: String(versao.validade_dias), notas: versao.notas ?? '', descricao: versao.descricao ?? '',
    servico: versao.servico_proposta ?? '', textoDir: versao.texto_direitos ?? '',
  });
  const [sujo, setSujo] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; erro?: string }>({});
  const [p, start] = useTransition();

  useEffect(() => {
    if (!sujo) return;
    const aviso = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', aviso); return () => window.removeEventListener('beforeunload', aviso);
  }, [sujo]);

  const mudar = (k: string, o: Partial<L>) => { setLinhas((ls) => ls.map((l) => (l.k === k ? { ...l, ...o } : l))); setSujo(true); setMsg({}); };
  const mudarPar = (o: Partial<typeof par>) => { setPar({ ...par, ...o }); setSujo(true); setMsg({}); };
  const remover = (k: string) => { setLinhas((ls) => ls.filter((l) => l.k !== k)); setSujo(true); };
  const mover = (k: string, d: -1 | 1) => {
    setLinhas((ls) => {
      const i = ls.findIndex((l) => l.k === k); const f = ls[i].fase;
      let j = i + d; while (j >= 0 && j < ls.length && ls[j].fase !== f) j += d;
      if (j < 0 || j >= ls.length) return ls;
      const c = [...ls]; [c[i], c[j]] = [c[j], c[i]]; return c;
    }); setSujo(true);
  };
  const inserir = (nova: L) => {
    setLinhas((ls) => {
      const fi = FASES_ORC.indexOf(nova.fase as never);
      const i = ls.map((l) => FASES_ORC.indexOf(l.fase as never)).findLastIndex((x) => x <= fi);
      const c = [...ls]; c.splice(i + 1, 0, nova); return c;
    });
    setSujo(true);
  };
  const vazia = (fase: string, tipo: string): L => ({
    k: chave(), servico_id: null, servico: '', papel: '', categoria: 'Outros', fase, tipo, unidade: tipo === 'Trabalho interno' ? 'Hora' : 'Unidade',
    equipa: '1', quantidade: '1', preco_tabela: null, preco: '0', custoExt: '', horas: '', horasManual: false, contaHoras: tipo === 'Trabalho interno', incluir: true,
    titular: tipo === 'Direitos Casota' ? 'Casota' : '', meses: '', territorio: '',
  });
  const adicionar = (fase: string, valor: string) => {
    if (!valor) return;
    if (valor.startsWith('livre:')) { inserir(vazia(fase, valor.slice(6))); return; }
    const c = catPor.get(Number(valor)); if (!c) return;
    inserir({ ...vazia(fase, c.tipo), servico_id: c.id, servico: c.servico, categoria: c.categoria, unidade: c.unidade, preco_tabela: c.preco_tabela, preco: t(c.preco_tabela), contaHoras: c.conta_horas });
  };
  const adicionarDireito = (tipo: 'Direitos Casota' | 'Direitos terceiros', valor: string) => {
    if (!valor) return;
    const c = valor === 'livre' ? null : catPor.get(Number(valor));
    inserir({ ...vazia(DIREITOS, tipo), servico_id: c?.id ?? null, servico: c?.servico ?? '', categoria: c?.categoria ?? 'Direitos de utilização', unidade: 'Licença', meses: '24', territorio: 'Portugal' });
  };

  const params = { modelo: versao.modelo, imprevistosPct: n(par.imp) / 100, descontoPct: n(par.desc) / 100, taxaIva: n(par.iva) / 100, custoHora: versao.custo_hora };
  const horasDe = (l: L) => (l.horasManual ? n(l.horas) : auto(l));
  const tot = calcVersao(linhas.map((l) => ({
    servico: l.servico, fase: l.fase, tipo: l.tipo, equipa: n(l.equipa), quantidade: n(l.quantidade), precoAplicado: n(l.preco),
    custoExtUnit: l.custoExt.trim() === '' ? null : n(l.custoExt), horasPessoa: horasDe(l), incluir: l.incluir,
  })), params);
  const venda = (l: L) => n(l.equipa) * n(l.quantidade) * n(l.preco);
  const custoExt = (l: L) => (TIPOS_EXT.includes(l.tipo) ? n(l.equipa) * n(l.quantidade) * (l.custoExt.trim() === '' ? n(l.preco) : n(l.custoExt)) : 0);

  const paraGuardar = () => ({
    params: { nome_opcao: par.nome, imprevistos_pct: n(par.imp) / 100, desconto_pct: n(par.desc) / 100, taxa_iva: n(par.iva) / 100, validade_dias: Math.round(n(par.validade)) || 30, notas: par.notas, descricao: par.descricao, servico_proposta: par.servico, texto_direitos: par.textoDir },
    linhas: linhas.map((l, i) => ({
      ordem: i + 1, servico_id: l.servico_id, servico: l.servico.trim() || 'Sem nome', papel: l.papel, categoria: l.categoria, fase: l.fase, tipo: l.tipo, unidade: l.unidade,
      equipa: n(l.equipa), quantidade: n(l.quantidade), preco_tabela: l.preco_tabela, preco_aplicado: n(l.preco),
      custo_ext_unit: TIPOS_EXT.includes(l.tipo) && l.custoExt.trim() !== '' ? n(l.custoExt) : null, horas_pessoa: horasDe(l), incluir: l.incluir,
      direitos_titular: eDireito(l) ? l.titular : null, direitos_meses: eDireito(l) && l.meses ? Math.round(n(l.meses)) : null, direitos_territorio: eDireito(l) ? l.territorio : null,
    })),
  });
  async function guardar(): Promise<boolean> {
    const faltaTitular = linhas.find((l) => l.tipo === 'Direitos terceiros' && !l.titular.trim());
    if (faltaTitular) { setMsg({ erro: `Indica o titular dos direitos de «${faltaTitular.servico || 'terceiros'}» (ex.: nome do ator).` }); return false; }
    const g = paraGuardar();
    const r = await guardarVersao(versao.id, g.params, g.linhas);
    if (r.erro) { setMsg({ erro: r.erro }); return false; }
    setSujo(false); setMsg({ ok: 'Guardado.' }); return true;
  }
  const acao = (fn: () => Promise<void>) => start(async () => { setMsg({}); await fn(); });
  const estado = (novo: string, pergunta?: string) => acao(async () => {
    if (pergunta && !confirm(pergunta)) return;
    if (editavel && sujo && !(await guardar())) return;
    const r = await mudarEstado(versao.id, novo);
    if (r.erro) setMsg({ erro: r.erro }); else { setSujo(false); router.refresh(); }
  });
  const nova = (opcao: boolean) => acao(async () => {
    if (editavel && sujo && !(await guardar())) return;
    const motivo = opcao ? undefined : (prompt('Motivo da revisão (opcional):') ?? undefined);
    const r = await novaVersao(versao.id, opcao, motivo);
    if (r.erro) setMsg({ erro: r.erro }); else router.push(`/orcamentos/${orcId}?v=${r.versao}`);
  });

  const est = ESTADOS[versao.estado];
  const incluidas = linhas.filter((l) => l.incluir);

  return (
    <div className="orc">
      <div className="orc-barra card">
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <b>V{String(versao.versao).padStart(2, '0')}</b> <span className={`tag ${est?.cls}`}>{est?.nome}</span>
          {versao.data_envio && <span className="small muted">enviado a {versao.data_envio}</span>}
          {versao.data_adjudicacao && <span className="small ok">adjudicado a {versao.data_adjudicacao}</span>}
          {sujo && <span className="small alerta">Alterações por guardar</span>}
          {msg.ok && !sujo && <span className="small ok">{msg.ok}</span>}
          <span className="chips" style={{ marginLeft: 6 }}>
            <button className={`chip ${modo === 'editar' ? 'on' : ''}`} onClick={() => setModo('editar')}>{editavel ? 'Editar' : 'Linhas'}</button>
            <button className={`chip ${modo === 'resumo' ? 'on' : ''}`} onClick={() => setModo('resumo')}>Resumo</button>
          </span>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {editavel && <>
            <button className="btn pri sm" disabled={p || !sujo} onClick={() => acao(async () => { await guardar(); router.refresh(); })}>Guardar</button>
            <button className="btn sm" disabled={p} onClick={() => estado('finalizado', 'Finalizar esta versão? Depois de finalizada já não se altera (cria-se uma revisão).')}>Finalizar</button>
          </>}
          {eUltima && versao.estado === 'finalizado' && <button className="btn sm" disabled={p} onClick={() => estado('enviado')}>Marcar como enviado</button>}
          {eUltima && ['finalizado', 'enviado'].includes(versao.estado) && <button className="btn sm pri" disabled={p} onClick={() => estado('adjudicado', 'Adjudicar esta opção? As outras opções em aberto passam a perdidas.')}>Adjudicar</button>}
          {eUltima && versao.estado === 'enviado' && <button className="btn sm" disabled={p} onClick={() => estado('perdido', 'Marcar como perdido?')}>Perdido</button>}
          {eUltima && versao.estado === 'adjudicado' && <button className="btn sm" disabled={p} onClick={() => estado('adjudicacao_anulada', 'Anular a adjudicação?')}>Anular adjudicação</button>}
          {eUltima && !editavel && <button className="btn sm" disabled={p} onClick={() => nova(false)}>Nova revisão</button>}
          {podeNovaOpcao && <button className="btn sm" disabled={p} onClick={() => nova(true)}>+ Opção alternativa</button>}
          <button className="btn sm" disabled={p} onClick={() => { if (sujo) { setMsg({ erro: 'Guarda as alterações antes de abrir a proposta.' }); return; } window.open(`/proposta/${encodeURIComponent(versao.id)}`, '_blank'); }}>Proposta para o cliente ↗</button>
          {eUltima && ['rascunho', 'finalizado', 'enviado'].includes(versao.estado) && <button className="btn sm lixo" disabled={p} onClick={() => estado('cancelado', 'Cancelar esta opção do orçamento?')}>Cancelar</button>}
        </div>
        {msg.erro && <p className="erro small" style={{ margin: 0, flexBasis: '100%' }}>{msg.erro}</p>}
      </div>

      {modo === 'editar' && (
        <div className="card form" style={{ marginBottom: 16 }}>
          <h3 style={{ margin: 0 }}>Texto da proposta ao cliente</h3>
            <div className="campo"><span className="rot">Serviço (título na proposta)</span><input disabled={!editavel} value={par.servico} placeholder="ex.: Campanha publicitária para Redes Sociais e TV" onChange={(e) => mudarPar({ servico: e.target.value })} /></div>
            <div className="campo"><span className="rot">Descrição para o cliente (vai na proposta)</span><textarea disabled={!editavel} rows={4} value={par.descricao} placeholder="ex.: Videoclipe de 3 a 4 minutos, 2 dias de rodagem em Leiria…" onChange={(e) => mudarPar({ descricao: e.target.value })} /></div>
            {linhas.some((l) => l.fase === DIREITOS && l.incluir) && <div className="campo"><span className="rot">Texto dos direitos incluídos (opcional)</span><input disabled={!editavel} value={par.textoDir} placeholder="automático: Com direitos de imagem para … por 1 ano" onChange={(e) => mudarPar({ textoDir: e.target.value })} /></div>}
            <p className="small muted" style={{ margin: 0 }}>Na proposta, os direitos incluídos no total aparecem numa linha final; os direitos marcados como opcionais (○) aparecem numa grelha de preços por meio e duração.</p>
        </div>
      )}

      {modo === 'resumo' ? (
        <div className="grid" style={{ gap: 16 }}>
          <div className="stats" style={{ marginBottom: 0 }}>
            <div className="card stat"><span className="muted small">Total s/ IVA</span><b className="n">{eur(tot.vendaSemIva)}</b><span className="small muted">c/ IVA {eur(tot.totalComIva)}</span></div>
            <div className="card stat"><span className="muted small">Custo previsto</span><b className="n">{eur(tot.custoPrevisto)}</b><span className="small muted">interno {eur(tot.custoInterno)} · externo {eur(tot.custosExternos)}</span></div>
            <div className="card stat"><span className="muted small">Margem</span><b className={`n ${tot.margem < 0 ? 'erro' : 'ok'}`}>{eur(tot.margem)}</b><span className="small muted">{Math.round(tot.margemPct * 100)}% da venda</span></div>
            <div className="card stat"><span className="muted small">Horas da equipa</span><b className="n">{h(tot.horasTotal)}</b><span className="small muted">pré {h(tot.horasPorFase[0])} · prod. {h(tot.horasPorFase[1])} · pós {h(tot.horasPorFase[2])}</span></div>
          </div>
          {par.descricao && <div className="card"><h3>Descrição para o cliente</h3><p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{par.descricao}</p></div>}
          <div className="card tabela">
            {FASES_ORC.filter((f) => f !== DIREITOS).map((fase) => {
              const ls = incluidas.filter((l) => l.fase === fase); if (!ls.length) return null;
              return (
                <table key={fase} className="res-tab" style={{ marginBottom: 14 }}>
                  <thead><tr><th>{fase}</th><th className="r">Quantidade</th><th className="r">Preço/un.</th><th className="r">Venda</th><th className="r">Horas</th><th className="r">Custo ext.</th></tr></thead>
                  <tbody>
                    {ls.map((l) => (
                      <tr key={l.k}>
                        <td>{l.servico}{l.papel && <span className="muted"> · {l.papel}</span>}<div className="small muted">{NOME_TIPO[l.tipo] ?? l.tipo}</div></td>
                        <td className="r n small">{n(l.equipa) !== 1 ? `${t(n(l.equipa))} × ` : ''}{t(n(l.quantidade))} {l.unidade.toLowerCase()}</td>
                        <td className="r n">{eur(n(l.preco))}</td><td className="r n"><b>{eur(venda(l))}</b></td>
                        <td className="r n muted">{horasDe(l) ? t(horasDe(l)) : ''}</td><td className="r n muted">{custoExt(l) ? eur(custoExt(l)) : ''}</td>
                      </tr>))}
                    <tr><td colSpan={3} className="muted small">Subtotal {fase.toLowerCase()}</td><td className="r n"><b>{eur(ls.reduce((a, l) => a + venda(l), 0))}</b></td><td className="r n muted small">{t(ls.reduce((a, l) => a + horasDe(l), 0))} h</td><td className="r n muted small">{eur(ls.reduce((a, l) => a + custoExt(l), 0))}</td></tr>
                  </tbody>
                </table>
              );
            })}
            {incluidas.some((l) => l.fase === DIREITOS) && (
              <table className="res-tab" style={{ marginBottom: 14 }}>
                <thead><tr><th>Direitos de utilização</th><th>Titular</th><th>Duração</th><th>Território</th><th className="r">Venda</th><th className="r">Custo</th></tr></thead>
                <tbody>
                  {incluidas.filter((l) => l.fase === DIREITOS).map((l) => (
                    <tr key={l.k}><td>{l.servico}<div className="small muted">{l.tipo === 'Direitos Casota' ? 'receita da Casota' : 'custo (pago ao titular)'}</div></td>
                      <td>{l.titular || '—'}</td><td>{l.meses ? `${l.meses} meses` : '—'}</td><td>{l.territorio || '—'}</td>
                      <td className="r n"><b>{eur(venda(l))}</b></td><td className="r n muted">{custoExt(l) ? eur(custoExt(l)) : '—'}</td></tr>))}
                </tbody>
              </table>
            )}
            <div className="orc-res" style={{ maxWidth: 420, marginLeft: 'auto' }}>
              <span>Serviços</span><b className="n">{eur(tot.servicos)}</b>
              {tot.direitos > 0 && <><span>Direitos</span><b className="n">{eur(tot.direitos)}</b></>}
              <span>Imprevistos ({par.imp || 0}%)</span><b className="n">{eur(tot.imprevistos)}</b>
              {tot.desconto > 0 && <><span>Desconto ({par.desc}%)</span><b className="n">−{eur(tot.desconto)}</b></>}
              <span className="sep">Total s/ IVA</span><b className="n sep grande">{eur(tot.vendaSemIva)}</b>
              <span>IVA ({par.iva}%)</span><b className="n">{eur(tot.iva)}</b>
              <span>Total c/ IVA</span><b className="n">{eur(tot.totalComIva)}</b>
            </div>
          </div>
          {linhas.some((l) => !l.incluir) && <p className="small muted">Linhas opcionais fora do total: {linhas.filter((l) => !l.incluir).map((l) => `${l.servico} (${eur(venda(l))})`).join(' · ')}</p>}
          {par.notas && <div className="card"><h3>Notas internas</h3><p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{par.notas}</p></div>}
        </div>
      ) : (
      <div className="orc-grid">
        <div className="card orc-linhas">
          {FASES_ORC.map((fase) => {
            const ls = linhas.filter((l) => l.fase === fase);
            const daFase = catalogo.filter((c) => c.fase === fase);
            if (!editavel && !ls.length) return null;
            const cats = [...new Set(daFase.map((c) => c.categoria))];
            return (
              <section key={fase} className="orc-fase">
                <div className="orc-fase-cab"><h3>{fase}</h3><span className="n muted small">{eur(ls.filter((l) => l.incluir).reduce((a, l) => a + venda(l), 0))}</span></div>
                {ls.length > 0 && (
                  <div className="orc-linha orc-cabecalho small muted">
                    <span>{fase === DIREITOS ? 'Meio · titular · duração · território' : 'Serviço'}</span><span className="r">Equipa</span><span className="r">Qtd.</span><span>Un.</span><span className="r">Preço/un.</span><span className="r">Custo · horas</span><span className="r">Total</span><span />
                  </div>
                )}
                {ls.map((l) => (
                  <div key={l.k} className={`orc-linha ${l.incluir ? '' : 'fora'}`}>
                    <div className="orc-serv">
                      {editavel && !l.servico_id ? <input value={l.servico} placeholder={eDireito(l) ? 'Meio (ex.: Direitos TV)' : 'Nome do serviço'} onChange={(e) => mudar(l.k, { servico: e.target.value })} /> : <b>{l.servico}</b>}
                      {eDireito(l) ? (
                        <div className="orc-dir">
                          {l.tipo === 'Direitos Casota' ? <span className="tag good">Casota · receita</span>
                            : editavel ? <input value={l.titular} placeholder="Titular (ex.: nome do ator)" onChange={(e) => mudar(l.k, { titular: e.target.value })} />
                            : <span>{l.titular}</span>}
                          {l.tipo === 'Direitos terceiros' && <span className="tag warn">custo</span>}
                          {editavel ? <>
                            <input className="r" inputMode="numeric" value={l.meses} placeholder="meses" onChange={(e) => mudar(l.k, { meses: e.target.value })} style={{ width: 64 }} aria-label="Duração em meses" />
                            <input value={l.territorio} placeholder="Território" onChange={(e) => mudar(l.k, { territorio: e.target.value })} style={{ width: 110 }} aria-label="Território" />
                          </> : <span className="small muted">{l.meses ? `${l.meses} meses` : ''}{l.territorio ? ` · ${l.territorio}` : ''}</span>}
                        </div>
                      ) : <>
                        {editavel ? <input className="orc-papel" value={l.papel} placeholder="detalhe (opcional)" onChange={(e) => mudar(l.k, { papel: e.target.value })} /> : l.papel && <span className="small muted">{l.papel}</span>}
                        <span className="small muted">
                          {editavel && !l.servico_id
                            ? <select value={l.tipo} onChange={(e) => { const tp = e.target.value; mudar(l.k, { tipo: tp, contaHoras: tp === 'Trabalho interno', unidade: tp === 'Trabalho interno' ? 'Hora' : l.unidade === 'Hora' ? 'Unidade' : l.unidade }); }} className="orc-tipo">
                                {TIPOS_LIVRES.map((x) => <option key={x} value={x}>{NOME_TIPO[x]}</option>)}</select>
                            : NOME_TIPO[l.tipo] ?? l.tipo}
                          {!l.incluir && ' · fora do total'}
                        </span>
                      </>}
                    </div>
                    <input className="r" inputMode="decimal" disabled={!editavel} value={l.equipa} onChange={(e) => mudar(l.k, { equipa: e.target.value })} aria-label="Equipa" />
                    <input className="r" inputMode="decimal" disabled={!editavel} value={l.quantidade} onChange={(e) => mudar(l.k, { quantidade: e.target.value })} aria-label="Quantidade" />
                    <input disabled={!editavel || !!l.servico_id} value={l.unidade} onChange={(e) => mudar(l.k, { unidade: e.target.value })} aria-label="Unidade" />
                    <div className="orc-preco">
                      <input className="r" inputMode="decimal" disabled={!editavel} value={l.preco} onChange={(e) => mudar(l.k, { preco: e.target.value })} aria-label="Preço por unidade" />
                      {l.preco_tabela !== null && l.preco_tabela > 0 && n(l.preco) !== l.preco_tabela && <span className="small muted">tabela {t(l.preco_tabela)}</span>}
                    </div>
                    <div className="orc-preco">
                      {TIPOS_EXT.includes(l.tipo) ? <>
                        <input className="r" inputMode="decimal" disabled={!editavel} value={l.custoExt} placeholder={l.preco || '0'} onChange={(e) => mudar(l.k, { custoExt: e.target.value })} aria-label="Custo externo por unidade" />
                        <span className="small muted">{l.custoExt.trim() === '' ? 'custo = preço' : 'custo/un.'}</span>
                      </> : l.tipo === 'Trabalho interno' ? <>
                        <input className="r" inputMode="decimal" disabled={!editavel} value={l.horasManual ? l.horas : t(auto(l))} onChange={(e) => mudar(l.k, { horas: e.target.value, horasManual: true })} aria-label="Horas" />
                        <span className="small muted">{l.horasManual ? <>horas · {editavel && <button className="lnk small" onClick={() => mudar(l.k, { horasManual: false })}>auto</button>}</> : 'horas'}</span>
                      </> : <span className="small muted">sem custo</span>}
                    </div>
                    <span className="r n"><b>{eur(venda(l))}</b></span>
                    <div className="orc-acoes">
                      {editavel && <>
                        <button className="lnk" title="Subir" onClick={() => mover(l.k, -1)}>↑</button>
                        <button className="lnk" title="Descer" onClick={() => mover(l.k, 1)}>↓</button>
                        <button className="lnk" title={l.incluir ? 'Tirar do total (linha opcional)' : 'Voltar a incluir'} onClick={() => mudar(l.k, { incluir: !l.incluir })}>{l.incluir ? '◉' : '○'}</button>
                        <button className="lnk erro" title="Apagar linha" onClick={() => remover(l.k)}>×</button>
                      </>}
                    </div>
                  </div>
                ))}
                {editavel && (fase === DIREITOS ? (
                  <div className="lin" style={{ marginTop: 8 }}>
                    <select className="orc-add" value="" onChange={(e) => adicionarDireito('Direitos Casota', e.target.value)}>
                      <option value="">＋ Direitos Casota (receita)…</option>
                      {meios.map((m) => <option key={m.id} value={m.id}>{m.servico}</option>)}<option value="livre">Outro meio…</option>
                    </select>
                    <select className="orc-add" value="" onChange={(e) => adicionarDireito('Direitos terceiros', e.target.value)}>
                      <option value="">＋ Direitos de atores / terceiros (custo)…</option>
                      {meios.map((m) => <option key={m.id} value={m.id}>{m.servico}</option>)}<option value="livre">Outro meio…</option>
                    </select>
                  </div>
                ) : (
                  <select className="orc-add" value="" onChange={(e) => adicionar(fase, e.target.value)}>
                    <option value="">＋ Adicionar serviço em {fase}…</option>
                    {cats.map((c) => <optgroup key={c} label={c}>{daFase.filter((x) => x.categoria === c).map((x) => <option key={x.id} value={x.id}>{x.servico}{x.preco_tabela ? ` · ${t(x.preco_tabela)} €/${x.unidade.toLowerCase()}` : ''}</option>)}</optgroup>)}
                    <optgroup label="Linha fora do catálogo">
                      <option value="livre:Trabalho interno">Linha livre · interna (horas da equipa)</option>
                      <option value="livre:Custo direto">Linha livre · custo externo (compra, aluguer…)</option>
                      <option value="livre:Subcontratação">Linha livre · subcontratação</option>
                    </optgroup>
                  </select>
                ))}
              </section>
            );
          })}
        </div>

        <aside className="orc-lado">
          <div className="card form">
            <h3 style={{ margin: 0 }}>Parâmetros</h3>
            <div className="campo"><span className="rot">Nome da opção (opcional)</span><input disabled={!editavel} value={par.nome} placeholder="ex.: Versão completa" onChange={(e) => mudarPar({ nome: e.target.value })} /></div>
            <div className="lin">
              <div className="campo"><span className="rot">Imprevistos %</span><input disabled={!editavel} inputMode="decimal" value={par.imp} onChange={(e) => mudarPar({ imp: e.target.value })} /></div>
              <div className="campo"><span className="rot">Desconto %</span><input disabled={!editavel || versao.modelo === 'LEGADO'} inputMode="decimal" value={par.desc} onChange={(e) => mudarPar({ desc: e.target.value })} /></div>
            </div>
            <div className="lin">
              <div className="campo"><span className="rot">IVA %</span><input disabled={!editavel} inputMode="decimal" value={par.iva} onChange={(e) => mudarPar({ iva: e.target.value })} /></div>
              <div className="campo"><span className="rot">Validade (dias)</span><input disabled={!editavel} inputMode="numeric" value={par.validade} onChange={(e) => mudarPar({ validade: e.target.value })} /></div>
            </div>
            <div className="campo"><span className="rot">Notas internas (não vão para o cliente)</span><textarea disabled={!editavel} rows={3} value={par.notas} onChange={(e) => mudarPar({ notas: e.target.value })} /></div>
            <p className="small muted" style={{ margin: 0 }}>Custo/hora desta versão: {t(versao.custo_hora)} € (fica fixo na versão).{versao.modelo === 'LEGADO' ? ' Versão de 2026 com o modelo antigo de imprevistos.' : ''}</p>
          </div>
          <div className="card orc-resumo-fixo">
            <h3>Resumo</h3>
            <div className="orc-res">
              <span>Serviços</span><b className="n">{eur(tot.servicos)}</b>
              {tot.direitos > 0 && <><span>Direitos</span><b className="n">{eur(tot.direitos)}</b></>}
              <span>Imprevistos ({par.imp || 0}%)</span><b className="n">{eur(tot.imprevistos)}</b>
              {tot.desconto > 0 && <><span>Desconto ({par.desc}%)</span><b className="n">−{eur(tot.desconto)}</b></>}
              <span className="sep">Total s/ IVA</span><b className="n sep grande">{eur(tot.vendaSemIva)}</b>
              <span>IVA ({par.iva}%)</span><b className="n">{eur(tot.iva)}</b>
              <span>Total c/ IVA</span><b className="n">{eur(tot.totalComIva)}</b>
            </div>
            <h3 style={{ marginTop: 16 }}>Custos e margem</h3>
            <div className="orc-res">
              <span>Trabalho interno ({h(tot.horasTotal)} × {t(versao.custo_hora)} €)</span><b className="n">{eur(tot.custoInterno)}</b>
              <span>Custos externos</span><b className="n">{eur(tot.custosExternos)}</b>
              <span>Imprevistos</span><b className="n">{eur(tot.imprevistos)}</b>
              <span className="sep">Custo previsto</span><b className="n sep">{eur(tot.custoPrevisto)}</b>
              <span>Margem</span><b className={`n grande ${tot.margem < 0 ? 'erro' : 'ok'}`}>{eur(tot.margem)} <span className="small">({Math.round(tot.margemPct * 100)}%)</span></b>
            </div>
            <div className="small muted" style={{ marginTop: 10 }}>Horas: pré {h(tot.horasPorFase[0])} · produção {h(tot.horasPorFase[1])} · pós {h(tot.horasPorFase[2])}</div>
          </div>
        </aside>
      </div>
      )}
    </div>
  );
}
