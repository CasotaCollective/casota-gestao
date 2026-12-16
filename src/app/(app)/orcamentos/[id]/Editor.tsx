'use client';
import { useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { calcVersao, type ModeloFinanceiro } from '@/domain/orcamento';
import { eur, h } from '@/lib/formato';
import { ESTADOS, FASES_ORC, TIPOS_EXT, type LinhaDb } from '@/lib/orcamentos';
import { guardarVersao, mudarEstado, novaVersao } from '../actions';

interface Cat { id: number; servico: string; categoria: string; fase: string; tipo: string; unidade: string; preco_tabela: number; conta_horas: boolean }
interface Versao {
  id: string; opcao: string; versao: number; estado: string; nome_opcao: string | null; modelo: ModeloFinanceiro; taxa_iva: number;
  imprevistos_pct: number; desconto_pct: number; custo_hora: number; validade_dias: number; notas: string | null; data_envio: string | null; data_adjudicacao: string | null;
}
type L = {
  k: string; servico_id: number | null; servico: string; papel: string; categoria: string; fase: string; tipo: string; unidade: string;
  equipa: string; quantidade: string; preco_tabela: number | null; preco: string; custoExt: string; horas: string; horasManual: boolean; contaHoras: boolean; incluir: boolean;
};
const TIPOS = ['Trabalho interno', 'Custo direto', 'Subcontratação', 'Direitos terceiros', 'Direitos Casota'];
const n = (s: string) => { const x = Number(String(s).replace(/\s/g, '').replace(',', '.')); return Number.isFinite(x) ? x : 0; };
const t = (x: number | null | undefined) => (x === null || x === undefined ? '' : String(x).replace('.', ','));
const pct = (x: number) => t(Math.round(x * 10000) / 100);
const auto = (l: L) => (l.contaHoras ? n(l.equipa) * n(l.quantidade) * (l.unidade === 'Dia' ? 7 : 1) : 0);
let seq = 0; const chave = () => `l${++seq}`;

export function Editor({ versao, linhas: iniciais, catalogo, podeNovaOpcao, eUltima, orcId }: {
  versao: Versao; linhas: LinhaDb[]; catalogo: Cat[]; podeNovaOpcao: boolean; eUltima: boolean; orcId: string;
}) {
  const router = useRouter();
  const editavel = versao.estado === 'rascunho';
  const catPor = useMemo(() => new Map(catalogo.map((c) => [c.id, c])), [catalogo]);
  const [linhas, setLinhas] = useState<L[]>(() => iniciais.map((x) => {
    const c = x.servico_id ? catPor.get(x.servico_id) : undefined;
    const base: L = {
      k: chave(), servico_id: x.servico_id, servico: x.servico, papel: x.papel ?? '', categoria: x.categoria ?? '', fase: x.fase, tipo: x.tipo, unidade: x.unidade ?? '',
      equipa: t(Number(x.equipa)), quantidade: t(Number(x.quantidade)), preco_tabela: x.preco_tabela === null ? null : Number(x.preco_tabela), preco: t(Number(x.preco_aplicado)),
      custoExt: x.custo_ext_unit === null ? '' : t(Number(x.custo_ext_unit)), horas: t(Number(x.horas_pessoa)), horasManual: false,
      contaHoras: c?.conta_horas ?? (x.tipo === 'Trabalho interno' && (x.unidade === 'Hora' || Number(x.horas_pessoa) > 0)), incluir: x.incluir,
    };
    base.horasManual = Math.abs(Number(x.horas_pessoa) - auto(base)) > 0.001;
    return base;
  }));
  const [par, setPar] = useState({ nome: versao.nome_opcao ?? '', imp: pct(versao.imprevistos_pct), desc: pct(versao.desconto_pct), iva: pct(versao.taxa_iva), validade: String(versao.validade_dias), notas: versao.notas ?? '' });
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
  const adicionar = (fase: string, valor: string) => {
    if (!valor) return;
    const c = valor === 'livre' ? null : catPor.get(Number(valor));
    const nova: L = c ? {
      k: chave(), servico_id: c.id, servico: c.servico, papel: '', categoria: c.categoria, fase, tipo: c.tipo, unidade: c.unidade, equipa: '1',
      quantidade: c.unidade === 'Hora' ? '1' : '1', preco_tabela: c.preco_tabela, preco: t(c.preco_tabela), custoExt: '', horas: '', horasManual: false, contaHoras: c.conta_horas, incluir: true,
    } : {
      k: chave(), servico_id: null, servico: '', papel: '', categoria: 'Outros', fase, tipo: fase === 'Direitos / licenciamento' ? 'Direitos terceiros' : 'Custo direto', unidade: 'Unidade',
      equipa: '1', quantidade: '1', preco_tabela: null, preco: '0', custoExt: '', horas: '', horasManual: false, contaHoras: false, incluir: true,
    };
    setLinhas((ls) => { const i = ls.map((l) => FASES_ORC.indexOf(l.fase as never)).findLastIndex((x) => x <= FASES_ORC.indexOf(fase as never)); const c2 = [...ls]; c2.splice(i + 1, 0, nova); return c2; });
    setSujo(true);
  };

  const params = { modelo: versao.modelo, imprevistosPct: n(par.imp) / 100, descontoPct: n(par.desc) / 100, taxaIva: n(par.iva) / 100, custoHora: versao.custo_hora };
  const horasDe = (l: L) => (l.horasManual ? n(l.horas) : auto(l));
  const tot = calcVersao(linhas.map((l) => ({
    servico: l.servico, fase: l.fase, tipo: l.tipo, equipa: n(l.equipa), quantidade: n(l.quantidade), precoAplicado: n(l.preco),
    custoExtUnit: l.custoExt.trim() === '' ? null : n(l.custoExt), horasPessoa: horasDe(l), incluir: l.incluir,
  })), params);

  const paraGuardar = () => ({
    params: { nome_opcao: par.nome, imprevistos_pct: n(par.imp) / 100, desconto_pct: n(par.desc) / 100, taxa_iva: n(par.iva) / 100, validade_dias: Math.round(n(par.validade)) || 30, notas: par.notas },
    linhas: linhas.map((l, i) => ({
      ordem: i + 1, servico_id: l.servico_id, servico: l.servico.trim() || 'Sem nome', papel: l.papel, categoria: l.categoria, fase: l.fase, tipo: l.tipo, unidade: l.unidade,
      equipa: n(l.equipa), quantidade: n(l.quantidade), preco_tabela: l.preco_tabela, preco_aplicado: n(l.preco),
      custo_ext_unit: TIPOS_EXT.includes(l.tipo) && l.custoExt.trim() !== '' ? n(l.custoExt) : null, horas_pessoa: horasDe(l), incluir: l.incluir,
    })),
  });
  async function guardar(): Promise<boolean> {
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

  const ext = (l: L) => TIPOS_EXT.includes(l.tipo);
  const est = ESTADOS[versao.estado];

  return (
    <div className="orc">
      <div className="orc-barra card">
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <b>V{String(versao.versao).padStart(2, '0')}</b> <span className={`tag ${est?.cls}`}>{est?.nome}</span>
          {versao.data_envio && <span className="small muted">enviado a {versao.data_envio}</span>}
          {versao.data_adjudicacao && <span className="small ok">adjudicado a {versao.data_adjudicacao}</span>}
          {sujo && <span className="small alerta">Alterações por guardar</span>}
          {msg.ok && !sujo && <span className="small ok">{msg.ok}</span>}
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
          {eUltima && ['rascunho', 'finalizado', 'enviado'].includes(versao.estado) && <button className="btn sm lixo" disabled={p} onClick={() => estado('cancelado', 'Cancelar esta opção do orçamento?')}>Cancelar</button>}
        </div>
        {msg.erro && <p className="erro small" style={{ margin: 0, flexBasis: '100%' }}>{msg.erro}</p>}
      </div>

      <div className="orc-grid">
        <div className="card orc-linhas">
          {FASES_ORC.map((fase) => {
            const ls = linhas.filter((l) => l.fase === fase);
            const daFase = catalogo.filter((c) => c.fase === fase);
            if (!editavel && !ls.length) return null;
            const cats = [...new Set(daFase.map((c) => c.categoria))];
            return (
              <section key={fase} className="orc-fase">
                <div className="orc-fase-cab"><h3>{fase}</h3><span className="n muted small">{eur(ls.filter((l) => l.incluir).reduce((a, l) => a + n(l.equipa) * n(l.quantidade) * n(l.preco), 0))}</span></div>
                {ls.length > 0 && (
                  <div className="orc-linha orc-cabecalho small muted">
                    <span>Serviço</span><span className="r">Equipa</span><span className="r">Qtd.</span><span>Un.</span><span className="r">Preço/un.</span><span className="r">Custo · horas</span><span className="r">Total</span><span />
                  </div>
                )}
                {ls.map((l) => (
                  <div key={l.k} className={`orc-linha ${l.incluir ? '' : 'fora'}`}>
                    <div className="orc-serv">
                      {editavel && !l.servico_id ? <input value={l.servico} placeholder="Nome do serviço" onChange={(e) => mudar(l.k, { servico: e.target.value })} /> : <b>{l.servico}</b>}
                      {editavel ? <input className="orc-papel" value={l.papel} placeholder="detalhe (opcional)" onChange={(e) => mudar(l.k, { papel: e.target.value })} /> : l.papel && <span className="small muted">{l.papel}</span>}
                      <span className="small muted">
                        {editavel && !l.servico_id ? <select value={l.tipo} onChange={(e) => mudar(l.k, { tipo: e.target.value, contaHoras: e.target.value === 'Trabalho interno' && l.unidade === 'Hora' })} style={{ padding: '2px 4px', width: 'auto', fontSize: 12 }}>{TIPOS.map((x) => <option key={x}>{x}</option>)}</select> : l.tipo}
                        {!l.incluir && ' · fora do total'}
                      </span>
                    </div>
                    <input className="r" inputMode="decimal" disabled={!editavel} value={l.equipa} onChange={(e) => mudar(l.k, { equipa: e.target.value })} aria-label="Equipa" />
                    <input className="r" inputMode="decimal" disabled={!editavel} value={l.quantidade} onChange={(e) => mudar(l.k, { quantidade: e.target.value })} aria-label="Quantidade" />
                    <input disabled={!editavel || !!l.servico_id} value={l.unidade} onChange={(e) => mudar(l.k, { unidade: e.target.value })} aria-label="Unidade" />
                    <div className="orc-preco">
                      <input className="r" inputMode="decimal" disabled={!editavel} value={l.preco} onChange={(e) => mudar(l.k, { preco: e.target.value })} aria-label="Preço por unidade" />
                      {l.preco_tabela !== null && n(l.preco) !== l.preco_tabela && <span className="small muted">tabela {t(l.preco_tabela)}</span>}
                    </div>
                    <div className="orc-preco">
                      {ext(l) ? <>
                        <input className="r" inputMode="decimal" disabled={!editavel} value={l.custoExt} placeholder={l.preco || '0'} onChange={(e) => mudar(l.k, { custoExt: e.target.value })} aria-label="Custo externo por unidade" />
                        <span className="small muted">{l.custoExt.trim() === '' ? 'custo = preço' : 'custo/un.'}</span>
                      </> : l.contaHoras || l.tipo === 'Trabalho interno' ? <>
                        <input className="r" inputMode="decimal" disabled={!editavel} value={l.horasManual ? l.horas : t(auto(l))} onChange={(e) => mudar(l.k, { horas: e.target.value, horasManual: true })} aria-label="Horas" />
                        <span className="small muted">{l.horasManual ? <>horas · {editavel && <button className="lnk small" onClick={() => mudar(l.k, { horasManual: false })}>auto</button>}</> : 'horas'}</span>
                      </> : <span className="small muted r">—</span>}
                    </div>
                    <span className="r n"><b>{eur(n(l.equipa) * n(l.quantidade) * n(l.preco))}</b></span>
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
                {editavel && (
                  <select className="orc-add" value="" onChange={(e) => adicionar(fase, e.target.value)}>
                    <option value="">＋ Adicionar serviço em {fase}…</option>
                    {cats.map((c) => <optgroup key={c} label={c}>{daFase.filter((x) => x.categoria === c).map((x) => <option key={x.id} value={x.id}>{x.servico}{x.preco_tabela ? ` · ${t(x.preco_tabela)} €/${x.unidade.toLowerCase()}` : ''}</option>)}</optgroup>)}
                    <option value="livre">Linha livre (serviço fora do catálogo)</option>
                  </select>
                )}
              </section>
            );
          })}
        </div>

        <aside className="orc-lado">
          <div className="card">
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
            <div className="campo"><span className="rot">Notas internas</span><textarea disabled={!editavel} rows={3} value={par.notas} onChange={(e) => mudarPar({ notas: e.target.value })} /></div>
            <p className="small muted" style={{ margin: 0 }}>Custo/hora desta versão: {t(versao.custo_hora)} € (fica fixo na versão).{versao.modelo === 'LEGADO' ? ' Versão de 2026 com o modelo antigo de imprevistos.' : ''}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
