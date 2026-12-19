import Link from 'next/link';
import type { SupabaseClient } from '@supabase/supabase-js';
import { hojeLisboa, curta } from '@/lib/datas';
import { eur, h, num } from '@/lib/formato';
import { Lista } from '../Lista';
import { DadosProjeto, LinhasRapidas, DuplicarDia } from './Componentes';
import { Cronograma } from '@/components/Cronograma';
import { urlsFotos } from '../actions';
import { CAMPOS_MARCO, CAMPOS_TAREFA, CAMPOS_EQUIPA, CAMPOS_LOCAL, CAMPOS_SHOT, CAMPOS_PAPEL, CAMPOS_CANDIDATO, CAMPOS_CALLSHEET, CAMPOS_LINHA_CS, SECCOES_TAREFA, ESTADOS_CAND, corDe, linkGoogleCalendar, pesquisaMapa } from '@/lib/producao';

/** Separadores da produção de um projeto (usados na ficha do projeto e em Produção). */
export const SECS_PRODUCAO = [['resumo', 'Resumo'], ['gastos', 'Horas e orçamento'], ['calendario', 'Calendário e tarefas'], ['equipa', 'Equipa e locais'], ['callsheets', 'Call sheets'], ['shotlist', 'Shotlist'], ['casting', 'Casting'], ['documentos', 'Documentos']] as const;
type L = Record<string, unknown> & { id: number };
const d10 = (x: unknown) => (x ? String(x).slice(0, 10) : null);

export async function SeccoesProducao({ sb, id, sec, base }: { sb: SupabaseClient; id: string; sec: string; base: string }) {
  const hoje = hojeLisboa();
  const [{ data: p }, { data: pessoas }, { data: marcos }, { data: tarefas }, { data: equipa }, { data: locais }, { data: shots }, { data: papeis }, { data: candidatos }, { data: callsheets }, { data: linhasCs }, { data: anexos }] = await Promise.all([
    sb.from('projeto').select('id, nome, estado, drive_url, producao_notas').eq('id', id).maybeSingle(),
    sb.from('pessoa').select('id, nome, email').eq('ativo', true).in('perfil', ['socio', 'colaboradora', 'producao']).order('nome'),
    sb.from('marco').select('*').eq('projeto_id', id).order('inicio'),
    sb.from('tarefa').select('*').eq('projeto_id', id).order('feita').order('prazo', { nullsFirst: false }).order('ordem'),
    sb.from('projeto_equipa').select('*').eq('projeto_id', id).order('ordem').order('id'),
    sb.from('local_producao').select('*').eq('projeto_id', id).order('ordem').order('id'),
    sb.from('shot').select('*').eq('projeto_id', id).order('ordem').order('numero'),
    sb.from('casting_papel').select('*').eq('projeto_id', id).order('ordem').order('id'),
    sb.from('casting_candidato').select('*, casting_papel!inner(projeto_id)').eq('casting_papel.projeto_id', id).order('id'),
    sb.from('callsheet').select('*').eq('projeto_id', id).order('data'),
    sb.from('callsheet_linha').select('*, callsheet!inner(projeto_id)').eq('callsheet.projeto_id', id).order('ordem').order('id'),
    sb.from('anexo').select('*').eq('projeto_id', id).order('criado_em', { ascending: false }),
  ]);
  if (!p) return null;
  const fixo = { projeto_id: id };
  const pasta = `${id}`;
  const caminhos = [...(locais ?? []).flatMap((l) => l.fotos ?? []), ...(papeis ?? []).flatMap((x) => x.referencias ?? []), ...(shots ?? []).map((s) => s.referencia).filter(Boolean), ...(candidatos ?? []).flatMap((c) => c.fotos ?? [])] as string[];
  const numerosProd = sec === 'gastos' ? ((await sb.rpc('producao_numeros', { p_projeto: id })).data as NumerosProducao | null) : null;
  const fotos = sec === 'equipa' || sec === 'shotlist' || sec === 'casting' ? await urlsFotos(caminhos).catch(() => ({})) : {};
  const nomePessoa = new Map((pessoas ?? []).map((x) => [x.id, x.nome]));
  const tarefasL = (tarefas ?? []).map((t) => ({ ...t, _resp: t.responsavel ? nomePessoa.get(t.responsavel) : null, _prazo: t.prazo ? `até ${curta(t.prazo)}` : null })) as L[];
  const emailDe = new Map((pessoas ?? []).map((x) => [x.id, x.email as string | null]));
  const marcosL = (marcos ?? []).map((m) => {
    const ini = d10(m.inicio)!, fim = d10(m.fim);
    const horas = m.hora_inicio ? ` · ${String(m.hora_inicio).slice(0, 5)}${m.hora_fim ? `–${String(m.hora_fim).slice(0, 5)}` : ''}` : '';
    return { ...m, inicio: ini, fim, _quando: `${curta(ini)}${fim && fim !== ini ? ` – ${curta(fim)}` : ''}${horas}`,
      _quem: ((m.pessoas ?? []) as string[]).map((x) => nomePessoa.get(x)?.split(' ')[0]).filter(Boolean).join(', ') || null,
      _gcal: linkGoogleCalendar({ ...m, inicio: ini, fim }, ((m.pessoas ?? []) as string[]).map((x) => emailDe.get(x)).filter(Boolean) as string[], p?.nome ?? id) };
  }) as L[];
  const cenas = [...new Set((shots ?? []).map((s) => s.cena ?? ''))];
  const shotsL = (shots ?? []).map((s) => ({ ...s, _t: `${s.numero ?? '—'} · ${s.tipo_plano ?? 'plano'}${s.descricao ? ` — ${String(s.descricao).split('\n')[0].slice(0, 90)}` : ''}` })) as L[];
  const tabLink = (s: string) => `${base}?sec=${s}`;
  const proximos = marcosL.filter((m) => String(m.fim ?? m.inicio) >= hoje).slice(0, 5);


  return (
    <>
      {sec === 'resumo' && (
        <div className="grid g2" style={{ alignItems: 'start' }}>
          <section className="card">
            <h2>Próximas datas</h2>
            {proximos.length ? <table className="small"><tbody>{proximos.map((m) => <tr key={m.id}><td className="n" style={{ whiteSpace: 'nowrap' }}><b>{String(m._quando)}</b></td><td>{String(m.nome)}<div className="muted">{[m.tipo, m.local].filter(Boolean).join(' · ')}</div></td></tr>)}</tbody></table>
              : <p className="muted small">Sem datas. <Link href={tabLink('calendario')}>Marcar no calendário</Link></p>}
            <h2 style={{ marginTop: 16 }}>Em números</h2>
            <div className="orc-res small">
              <span>Tarefas por fazer</span><b>{tarefasL.filter((t) => !t.feita).length} de {tarefasL.length}</b>
              <span>Equipa</span><b>{(equipa ?? []).length}</b>
              <span>Locais</span><b>{(locais ?? []).length}</b>
              <span>Call sheets</span><b>{(callsheets ?? []).length}</b>
              <span>Planos na shotlist</span><b>{(shots ?? []).filter((s) => s.filmado).length} filmados de {(shots ?? []).length}</b>
              <span>Casting</span><b>{(candidatos ?? []).filter((c) => c.estado === 'escolhido').length} escolhidos de {(papeis ?? []).length} papéis</b>
            </div>
          </section>
          <section className="card"><h2>Pasta e notas</h2><DadosProjeto projeto={id} drive={p.drive_url ?? ''} notas={p.producao_notas ?? ''} /></section>
        </div>
      )}

      {sec === 'gastos' && <HorasEOrcamento d={numerosProd} />}

      {sec === 'calendario' && (
        <div className="grid g2" style={{ alignItems: 'start' }}>
          <section className="card" style={{ gridColumn: '1 / -1' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <h2 style={{ margin: 0 }}>Cronograma</h2>
              <a className="btn sm" href={`/producao/${encodeURIComponent(id)}/calendario`} target="_blank" rel="noreferrer">Ver e descarregar PDF</a>
            </div>
            <div style={{ marginTop: 10 }}>
              <Cronograma hoje={hoje} vazio="Marca as datas em baixo para veres o cronograma." itens={[
                ...marcosL.map((m) => ({ id: `m${m.id}`, nome: String(m.nome), sub: [m.tipo, m._quem].filter(Boolean).join(' · ') || null, inicio: String(m.inicio), fim: (m.fim as string) ?? null, cor: corDe(m.cor as string, m.tipo as string), feito: !!m.feito })),
                ...tarefasL.filter((t) => t.prazo).map((t) => ({ id: `t${t.id}`, nome: String(t.titulo), sub: ['Prazo', t._resp].filter(Boolean).join(' · '), inicio: String(t.prazo), cor: '#9a9db0', feito: !!t.feita, marco: true })),
              ].sort((a, b) => a.inicio.localeCompare(b.inicio))} />
            </div>
          </section>
          <section className="card"><h2>Datas</h2>
            <p className="small muted" style={{ marginTop: 0 }}>Cada data tem o link «Adicionar ao Google Calendar»: abre o evento já preenchido (horas, local, notas, links) com a equipa escolhida como convidada.</p>
            <Lista tabela="marco" campos={CAMPOS_MARCO(pessoas ?? [])} linhas={marcosL} fixos={fixo} principal="nome" secundarios={['_quando', 'tipo', 'local', '_quem']} links={[{ k: '_gcal', t: 'Adicionar ao Google Calendar' }]} pasta={pasta} novo="+ Marcar data" vazio="Sem datas marcadas." base={{ inicio: hoje, tipo: 'Rodagem' }} marcar={{ k: 'feito', t: 'Feito' }} />
          </section>
          <section className="card"><h2>Tarefas e entregas</h2>
            {SECCOES_TAREFA.map((s) => { const ls = tarefasL.filter((t) => (t.seccao ?? 'Pré-produção') === s); return (
              <div key={s} style={{ marginBottom: 14 }}><div className="small muted" style={{ fontWeight: 600, marginBottom: 2 }}>{s}</div>
                <Lista tabela="tarefa" campos={CAMPOS_TAREFA(pessoas ?? [])} linhas={ls} fixos={fixo} principal="titulo" secundarios={['_resp', '_prazo']} pasta={pasta} novo="+ Tarefa" vazio="—" base={{ seccao: s }} marcar={{ k: 'feita', t: 'Feita' }} />
              </div>); })}
          </section>
        </div>
      )}

      {sec === 'equipa' && (
        <div className="grid g2" style={{ alignItems: 'start' }}>
          <section className="card"><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}><h2 style={{ margin: 0 }}>Equipa</h2><a className="btn sm" href={`/producao/${encodeURIComponent(id)}/contactos`} target="_blank" rel="noreferrer">PDF de equipa e locais</a></div>
            <p className="small muted" style={{ marginTop: 0 }}>Toda a equipa do projeto, da Casota e de fora, com função e contacto. Sai na capa das call sheets.</p>
            <Lista tabela="projeto_equipa" campos={CAMPOS_EQUIPA} linhas={(equipa ?? []) as L[]} fixos={fixo} principal="nome" secundarios={['funcao', 'telefone', 'email']} pasta={pasta} novo="+ Pessoa" ordenavel />
          </section>
          <section className="card"><h2>Locais</h2>
            <p className="small muted" style={{ marginTop: 0 }}>Locais de rodagem, ponto de encontro e alojamento. Com a morada preenchida, a app faz sozinha os links do mapa, da farmácia e do hospital mais próximos (pesquisa no Google Maps); se quiseres um sítio exato, cola o link em Editar.</p>
            <Lista tabela="local_producao" campos={CAMPOS_LOCAL} linhas={(locais ?? []).map((l) => { const onde = l.morada || `${l.nome}${l.regiao ? `, ${l.regiao}` : ''}`; return { ...l, _mapa: l.mapa_url || pesquisaMapa(onde), _farm: l.farmacia_url || pesquisaMapa(`farmácia perto de ${onde}`), _hosp: l.hospital_url || pesquisaMapa(`hospital perto de ${onde}`) }; }) as L[]} fixos={fixo} principal="nome" secundarios={['tipo', 'regiao', 'morada']} links={[{ k: '_mapa', t: 'Mapa' }, { k: '_farm', t: 'Farmácia' }, { k: '_hosp', t: 'Hospital' }]} fotos={fotos} pasta={`${pasta}/locais`} novo="+ Local" ordenavel base={{ tipo: 'rodagem' }} />
          </section>
        </div>
      )}

      {sec === 'callsheets' && (
        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <h2 style={{ margin: 0 }}>Call sheets</h2>
            {(callsheets ?? []).length > 0 && <a className="btn sm" href={`/producao/${encodeURIComponent(id)}/callsheet`} target="_blank" rel="noreferrer">Ver e descarregar PDF</a>}
          </div>
          <p className="small muted">Uma por dia de rodagem. Em «Horários» entram todas as fases do dia, cada uma numa linha (crew call, pequeno-almoço, viagem, chegada, montagens, makeup, rodagem de cada cena, almoço, arrumações, jantar, wrap); os botões rápidos acrescentam as mais comuns. A capa junta os locais (mapa, farmácia, hospital) e a equipa, de «Equipa e locais».</p>
          {(callsheets ?? []).map((c) => (
            <div key={c.id} className="card" style={{ marginBottom: 12, background: 'var(--soft)' }}>
              <Lista tabela="callsheet" campos={CAMPOS_CALLSHEET(((locais ?? []) as { id: number; nome: string }[]))} linhas={[{ ...c, _t: `${curta(c.data)} ${c.data.slice(0, 4)}${c.titulo ? ` · ${c.titulo}` : ''}` } as L]} fixos={fixo} principal="_t" secundarios={['objetivo', 'horario_rodagem']} links={[{ k: 'scripts_url', t: 'Scripts' }]} pasta={pasta} novo="" />
              <div style={{ marginLeft: 14 }}><div className="small muted" style={{ fontWeight: 600, marginTop: 6 }}>Horários</div>
                <Lista tabela="callsheet_linha" campos={CAMPOS_LINHA_CS} linhas={(linhasCs ?? []).filter((l) => l.callsheet_id === c.id).map((l) => ({ ...l, _t: `${l.horas} · ${l.tarefa}` })) as L[]} fixos={{ callsheet_id: c.id }} principal="_t" secundarios={['equipa']} pasta={pasta} novo="+ Linha de horário" vazio="Sem horários." ordenavel base={{ equipa: 'Todos' }} />
                <LinhasRapidas callsheet={c.id} ordem={(linhasCs ?? []).filter((l) => l.callsheet_id === c.id).length} />
                <DuplicarDia callsheet={c.id} data={c.data} /></div>
            </div>
          ))}
          <Lista tabela="callsheet" campos={CAMPOS_CALLSHEET(((locais ?? []) as { id: number; nome: string }[]))} linhas={[]} fixos={fixo} principal="titulo" pasta={pasta} novo="+ Call sheet de um dia" vazio={(callsheets ?? []).length ? '' : 'Ainda não há call sheets.'} base={{ data: hoje }} />
        </section>
      )}

      {sec === 'shotlist' && (
        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <h2 style={{ margin: 0 }}>Shotlist</h2>
            {(shots ?? []).length > 0 && <div className="chips"><a className="btn sm" href={`/producao/${encodeURIComponent(id)}/shotlist`} target="_blank" rel="noreferrer">Ver e descarregar PDF</a><a className="btn sm" href={`/api/exportar/shotlist?projeto=${encodeURIComponent(id)}`}>Exportar Excel</a></div>}
          </div>
          <p className="small muted">Planos agrupados por cena. Marca o visto quando o plano estiver filmado.</p>
          {cenas.map((c) => (
            <div key={c} style={{ marginBottom: 18 }}>
              <div style={{ fontWeight: 700, margin: '8px 0 2px' }}>{c || 'Sem cena'}</div>
              <Lista tabela="shot" campos={CAMPOS_SHOT} linhas={shotsL.filter((s) => (s.cena ?? '') === c)} fixos={fixo} principal="_t" secundarios={['int_ext', 'local', 'altura_dia', 'angulo', 'movimento', 'audio', 'personagens']} fotos={fotos} pasta={`${pasta}/shotlist`} novo="+ Plano nesta cena"
                base={{ cena: c, numero: shotsL.filter((s) => (s.cena ?? '') === c).length + 1, int_ext: shotsL.filter((s) => (s.cena ?? '') === c).at(-1)?.int_ext, local: shotsL.filter((s) => (s.cena ?? '') === c).at(-1)?.local, altura_dia: shotsL.filter((s) => (s.cena ?? '') === c).at(-1)?.altura_dia }} ordenavel marcar={{ k: 'filmado', t: 'Filmado' }} />
            </div>
          ))}
          <div style={{ borderTop: '1px solid var(--line)', paddingTop: 8 }}>
            <Lista tabela="shot" campos={CAMPOS_SHOT} linhas={[]} fixos={fixo} principal="_t" pasta={`${pasta}/shotlist`} novo="+ Nova cena" vazio={cenas.length ? '' : 'Ainda não há planos.'} base={{ numero: 1, ordem: (shots ?? []).length + 1 }} />
          </div>
        </section>
      )}

      {sec === 'casting' && (
        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <h2 style={{ margin: 0 }}>Casting</h2>
            {(papeis ?? []).length > 0 && <a className="btn sm" href={`/producao/${encodeURIComponent(id)}/casting`} target="_blank" rel="noreferrer">Ver e descarregar PDF</a>}
          </div>
          <p className="small muted">Um papel por personagem e, em cada papel, as pessoas propostas, com fotos, self-tape, disponibilidade, cachet e estado.</p>
          {(papeis ?? []).map((pp) => { const cs = (candidatos ?? []).filter((c) => c.papel_id === pp.id).map((c) => ({ ...c, _estado: ESTADOS_CAND.find((e) => e.v === c.estado)?.t, _idade: c.idade ? `${c.idade} anos` : null, _aval: c.avaliacao ? `${c.avaliacao}/5` : null })) as L[]; return (
            <div key={pp.id} className="card" style={{ marginBottom: 12, background: 'var(--soft)' }}>
              <Lista tabela="casting_papel" campos={CAMPOS_PAPEL} linhas={[pp as L]} fixos={fixo} principal="nome" secundarios={['perfil', 'dias']} links={[{ k: 'video_url', t: 'Vídeo de referência' }]} fotos={fotos} pasta={`${pasta}/casting`} novo="" />
              <div style={{ marginLeft: 14 }}>
                <Lista tabela="casting_candidato" campos={CAMPOS_CANDIDATO} linhas={cs} fixos={{ papel_id: pp.id }} principal="nome" secundarios={['_estado', '_idade', 'cidade', 'agencia', 'disponibilidade', '_aval']} links={[{ k: 'selftape_url', t: 'Self-tape' }, { k: 'video_url', t: 'Vídeo' }]} fotos={fotos} pasta={`${pasta}/casting`} novo="+ Proposta para este papel" vazio="Ainda ninguém proposto." base={{ estado: 'proposto' }} />
              </div>
            </div>); })}
          <Lista tabela="casting_papel" campos={CAMPOS_PAPEL} linhas={[]} fixos={fixo} principal="nome" pasta={pasta} novo="+ Papel" vazio={(papeis ?? []).length ? '' : 'Ainda não há papéis.'} base={{ ordem: (papeis ?? []).length + 1 }} />
        </section>
      )}

      {sec === 'documentos' && (
        <div className="grid g2" style={{ alignItems: 'start' }}>
          <section className="card"><h2>Pasta do projeto</h2><DadosProjeto projeto={id} drive={p.drive_url ?? ''} notas={p.producao_notas ?? ''} /></section>
          <section className="card"><h2>Documentos</h2>
            <p className="small muted" style={{ marginTop: 0 }}>Guiões, contratos, autorizações, briefings, moodboards: o link para cada um (Drive, WeTransfer…).</p>
            <Lista tabela="anexo" campos={[{ k: 'nome', rot: 'Documento', span: 2 }, { k: 'url', rot: 'Link', tipo: 'url', span: 3 }]} linhas={(anexos ?? []) as L[]} fixos={fixo} principal="nome" links={[{ k: 'url', t: 'Abrir' }]} pasta={pasta} novo="+ Documento" />
          </section>
        </div>
      )}
    </>
  );
}

type NumerosProducao = {
  fonte: 'app' | 'excel' | null; horas_previstas: Record<string, number> | null; horas: Record<string, number>; oferecidas: number;
  por_pessoa: { nome: string; horas: number }[];
  linhas: { fase: string; tipo: string; servico: string; detalhe: string | null; categoria: string | null; custo: number }[];
  gasto: { categoria: string; subcategoria: string | null; valor: number; n: number }[];
};
const FASES_H = ['Pré-produção', 'Produção', 'Pós-produção'];
const TIPO_CUSTO: Record<string, string> = { 'Custo direto': 'Compra / aluguer', 'Subcontratação': 'Subcontratação', 'Direitos terceiros': 'Direitos de terceiros' };

/** Horas por fase (previstas e gastas) e o dinheiro previsto para gastos de produção, sem valores de venda nem margem. */
function HorasEOrcamento({ d }: { d: NumerosProducao | null }) {
  if (!d) return <div className="card"><p className="muted">Sem dados.</p></div>;
  const prev = d.horas_previstas ?? {};
  const totalPrev = FASES_H.reduce((a, f) => a + num(prev[f]), 0) || num(prev.total);
  const gastas = Object.values(d.horas).reduce((a, x) => a + num(x), 0);
  const previstoCustos = d.linhas.reduce((a, l) => a + num(l.custo), 0);
  const gastoTotal = d.gasto.reduce((a, g) => a + num(g.valor), 0);
  const barra = (usado: number, total: number) => total > 0 ? <div className={`barra ${usado > total ? 'mais' : 'ok'}`}><i style={{ width: `${Math.min(usado / total, 1) * 100}%` }} /></div> : null;
  const porFase = new Map<string, NumerosProducao['linhas']>();
  for (const l of d.linhas) porFase.set(l.fase, [...(porFase.get(l.fase) ?? []), l]);
  return (
    <div className="grid g2" style={{ alignItems: 'start' }}>
      <section className="card tabela">
        <h2>Horas</h2>
        <table>
          <thead><tr><th>Fase</th><th className="r">Previstas</th><th className="r">Gastas</th><th className="r">Faltam</th></tr></thead>
          <tbody>
            {FASES_H.map((f) => { const p = prev[f] === undefined ? null : num(prev[f]); const g = num(d.horas[f]); return (
              <tr key={f}><td>{f}</td><td className="r n">{p === null ? '—' : h(p)}</td><td className="r n">{h(g)}</td>
                <td className={`r n ${p !== null && g > p ? 'alerta' : 'muted'}`}>{p === null ? '' : g > p ? `+${h(g - p)} a mais` : h(p - g)}</td></tr>); })}
            {num(d.horas['Sem fase']) > 0 && <tr className="small"><td className="muted">Sem fase</td><td /><td className="r n muted">{h(num(d.horas['Sem fase']))}</td><td /></tr>}
            <tr style={{ fontWeight: 700 }}><td>Total</td><td className="r n">{totalPrev ? h(totalPrev) : '—'}</td><td className="r n">{h(gastas)}</td><td className={`r n ${totalPrev && gastas > totalPrev ? 'alerta' : ''}`}>{totalPrev ? (gastas > totalPrev ? `+${h(gastas - totalPrev)}` : h(totalPrev - gastas)) : ''}</td></tr>
          </tbody>
        </table>
        {totalPrev > 0 && <div style={{ marginTop: 10 }}><div className="small muted" style={{ marginBottom: 4 }}>{Math.round((gastas / totalPrev) * 100)}% das horas previstas</div>{barra(gastas, totalPrev)}</div>}
        {d.oferecidas > 0 && <p className="small muted">Inclui {h(d.oferecidas)} oferecidas ao projeto (saíram do banco de horas de quem as ofereceu).</p>}
        {!d.fonte && <p className="small muted">Ainda sem orçamento adjudicado: não há horas previstas.</p>}
        {d.por_pessoa.length > 0 && <><div className="small muted" style={{ fontWeight: 600, marginTop: 12 }}>Por pessoa</div>
          <table className="small"><tbody>{d.por_pessoa.map((x) => <tr key={x.nome}><td>{x.nome}</td><td className="r n">{h(num(x.horas))}</td></tr>)}</tbody></table></>}
      </section>
      <section className="card tabela">
        <h2>Gastos de produção</h2>
        <div className="orc-res">
          <span>Previsto no orçamento</span><b className="n">{d.fonte === 'app' ? eur(previstoCustos) : '—'}</b>
          <span>Já lançado nas despesas</span><b className="n">{eur(gastoTotal)}</b>
          {d.fonte === 'app' && <><span className="sep">Ainda disponível</span><b className={`n sep ${gastoTotal > previstoCustos ? 'erro' : 'ok'}`}>{eur(previstoCustos - gastoTotal)}</b></>}
        </div>
        {d.fonte === 'app' && previstoCustos > 0 && <div style={{ marginTop: 8 }}>{barra(gastoTotal, previstoCustos)}</div>}
        {d.fonte !== 'app' && <p className="small muted">O orçamento deste projeto não foi feito na app, por isso não há o detalhe dos gastos previstos.</p>}
        {d.linhas.length > 0 && <><div className="small muted" style={{ fontWeight: 600, marginTop: 12 }}>Previsto, por fase</div>
          <table className="small"><tbody>
            {[...porFase.entries()].map(([f, ls]) => ls.map((l, i) => <tr key={f + i}><td>{i === 0 ? <b>{f}</b> : ''}</td><td>{l.servico}{l.detalhe ? <span className="muted"> · {l.detalhe}</span> : null}<div className="muted">{TIPO_CUSTO[l.tipo] ?? l.tipo}</div></td><td className="r n">{eur(num(l.custo))}</td></tr>))}
          </tbody></table></>}
        {d.gasto.length > 0 && <><div className="small muted" style={{ fontWeight: 600, marginTop: 12 }}>Lançado, por categoria</div>
          <table className="small"><tbody>{d.gasto.map((g) => <tr key={g.categoria + (g.subcategoria ?? '')}><td>{g.categoria}{g.subcategoria ? <span className="muted"> · {g.subcategoria}</span> : null}<div className="muted">{g.n} {g.n === 1 ? 'despesa' : 'despesas'}</div></td><td className="r n">{eur(num(g.valor))}</td></tr>)}</tbody></table></>}
        <p className="small muted" style={{ marginBottom: 0 }}>Valores sem IVA. Só os gastos de produção (compras, alugueres, subcontratações, direitos de terceiros): o valor do projeto não aparece aqui.</p>
      </section>
    </div>
  );
}
