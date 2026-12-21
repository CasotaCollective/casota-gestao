import Link from 'next/link';
import { redirect } from 'next/navigation';
import { sessao, eSocio } from '@/lib/sessao';
import { hojeLisboa, segundaDe, somarDias, curta } from '@/lib/datas';
import { eur, h, num } from '@/lib/formato';
import { regrasHoras } from '@/lib/regras';
import { carregarExercicio } from '@/lib/exercicio';
import { orcados, numeros } from '@/lib/projetos';
import { bancoDeHoras, metaSemana } from '@/domain/horas';
import { mesesAte } from '@/domain/fixas';
import { PRIMEIRO_MES_APP, INICIO_APP } from './horas/fecho/calculo';
import { migracoesEmFalta, verificarDados } from '@/lib/verificacao';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
type Alerta = { texto: React.ReactNode; href: string; acao: string; nivel: 'warn' | 'info' };

export default async function Inicio() {
  const { sb, pessoa } = await sessao();
  if (!pessoa || !eSocio(pessoa)) redirect('/espaco');
  const hoje = hojeLisboa();
  const ano = Number(hoje.slice(0, 4)), mes = Number(hoje.slice(5, 7));
  const segAtual = segundaDe(hoje), segPassada = somarDias(segAtual, -7);
  const mesAnterior = mes === 1 ? `${ano - 1}-12` : `${ano}-${String(mes - 1).padStart(2, '0')}`;
  const ha60 = somarDias(hoje, -60);

  const [ex, regras, { data: pessoas }, { data: movs }, { data: ofertas }, { count: semScan }, { count: porDecidir }, { data: pendPag },
    { data: faturas }, { data: recs }, { data: fechos }, { data: fixasSS }, { data: projs }, orc, nums, { data: minhas }] = await Promise.all([
    carregarExercicio(sb, ano, mes),
    regrasHoras(sb, ano),
    sb.from('pessoa').select('id, nome, perfil').eq('ativo', true).in('perfil', ['socio', 'colaboradora']).order('nome'),
    sb.from('movimento_banco').select('pessoa_id, data, horas, tipo').gte('data', `${ano}-01-01`).lte('data', `${ano}-12-31`),
    sb.from('horas_oferecidas').select('pessoa_id, data, horas').gte('data', `${ano}-01-01`).lte('data', `${ano}-12-31`),
    sb.from('despesa').select('id', { count: 'exact', head: true }).eq('scan_bizdocs', false),
    sb.from('despesa').select('id', { count: 'exact', head: true }).eq('possivel_investimento', true).eq('tratamento', 'corrente'),
    sb.from('despesa').select('id, tipo, custo_liquido, total').or('and(tipo.eq.adiantamento,reembolsado_em.is.null),and(tipo.eq.por_pagar,pago_em.is.null)'),
    sb.from('fatura').select('id, data, base, anulada, classificacao, fatura_projeto(valor)').eq('anulada', false).gte('data', `${ano - 1}-01-01`),
    sb.from('recebimento').select('fatura_id, base').eq('anulado', false),
    sb.from('fecho_mensal').select('pessoa_id').eq('mes', `${mesAnterior}-01`),
    sb.from('despesa_fixa').select('id, descricao, pessoas, taxa_ss_fim, fim').not('taxa_ss_fim', 'is', null),
    sb.from('projeto').select('id, nome, estado, cor, gestor:pessoa!projeto_gestor_id_fkey(nome)').in('estado', ['adjudicado', 'em_producao']),
    orcados(sb), numeros(sb),
    sb.from('pessoal_tarefa').select('id, texto, prazo').eq('pessoa_id', pessoa.id).eq('feita', false).order('prazo', { nullsFirst: false }).order('criado_em').limit(5),
  ]);

  // horas de cada pessoa: banco do ano e semana passada
  const equipa = await Promise.all((pessoas ?? []).map(async (p) => {
    const { data: dias } = await sb.rpc('horas_por_dia', { p_pessoa: p.id, p_de: `${ano - 1}-12-25`, p_ate: hoje });
    const regs = ((dias ?? []) as { data: string; horas: number }[]).map((r) => ({ pessoa: p.id, data: r.data, horas: num(r.horas) }));
    const ms = [...(movs ?? []).filter((m) => m.pessoa_id === p.id).map((m) => ({ pessoa: p.id, data: m.data as string, horas: num(m.horas), tipo: m.tipo as 'pagamento' })),
      ...(ofertas ?? []).filter((o) => o.pessoa_id === p.id).map((o) => ({ pessoa: p.id, data: o.data as string, horas: num(o.horas), tipo: 'oferta' as const }))];
    const banco = bancoDeHoras(regs, ms, p.id, ano, hoje, regras);
    const semanaPassada = regs.filter((r) => r.data >= segPassada && r.data < segAtual).reduce((a, r) => a + r.horas, 0);
    const estaSemana = regs.filter((r) => r.data >= segAtual).reduce((a, r) => a + r.horas, 0);
    return { ...p, saldo: banco.saldo, semanaPassada, estaSemana };
  }));

  // faturação: por receber e por atribuir
  const recebido = new Map<string, number>();
  for (const r of recs ?? []) if (r.fatura_id) recebido.set(r.fatura_id, (recebido.get(r.fatura_id) ?? 0) + num(r.base));
  const emDivida = (faturas ?? []).map((f) => ({ ...f, falta: num(f.base) - (recebido.get(f.id) ?? 0) })).filter((f) => f.falta > 0.01);
  const porReceber = emDivida.reduce((a, f) => a + f.falta, 0);
  const atrasadas = emDivida.filter((f) => f.data < ha60);
  const porAtribuir = (faturas ?? []).filter((f) => f.classificacao === 'projeto' && f.data >= `${ano}-01-01` && !((f.fatura_projeto ?? []) as unknown[]).length);

  const alertas: Alerta[] = [];
  for (const x of (await verificarDados(sb)).filter((v) => v.nivel === 'erro' || /depois do fecho|16 h|duplicad/.test(v.texto))) alertas.push({ nivel: x.nivel === 'erro' ? 'warn' : 'info', texto: <><b>{x.texto}.</b>{x.detalhe ? <> {x.detalhe}</> : null}</>, href: x.href, acao: 'Ver' });
  for (const x of await migracoesEmFalta(sb)) alertas.push({ nivel: 'warn', texto: <><b>Falta correr no Supabase a migração {x.m}</b> ({x.o_que}): ficheiro {x.ficheiro}.</>, href: '/configuracao#base', acao: 'Ver' });
  if (semScan) alertas.push({ nivel: 'warn', texto: <><b>{semScan} {semScan === 1 ? 'despesa' : 'despesas'} sem scan no BizDocs</b>: a contabilidade precisa dos documentos.</>, href: '/despesas?scan=pendente', acao: 'Ver' });
  const fechoEmFalta = mesAnterior >= PRIMEIRO_MES_APP ? equipa.filter((p) => !(fechos ?? []).some((f) => f.pessoa_id === p.id)) : [];
  if (fechoEmFalta.length) alertas.push({ nivel: 'warn', texto: <><b>Fecho de {MESES[Number(mesAnterior.slice(5)) - 1]} por fazer</b>: {fechoEmFalta.map((p) => p.nome.split(' ')[0]).join(', ')}.</>, href: `/horas/fecho?mes=${mesAnterior}`, acao: 'Fechar' });
  const metaPassada = metaSemana(segPassada, regras);
  const semRegisto = segPassada >= INICIO_APP ? equipa.filter((p) => p.semanaPassada < metaPassada) : [];   // antes de 21/12/2026 as horas estavam no Excel
  if (semRegisto.length) alertas.push({ nivel: 'info', texto: <><b>Semana passada abaixo de {metaPassada} h</b>: {semRegisto.map((p) => `${p.nome.split(' ')[0]} (${h(p.semanaPassada)})`).join(', ')}. Pode faltar registar horas.</>, href: `/horas?semana=${segPassada}`, acao: 'Ver' });
  if (porAtribuir.length) alertas.push({ nivel: 'info', texto: <><b>{porAtribuir.length} {porAtribuir.length === 1 ? 'fatura sem projeto' : 'faturas sem projeto'}</b> ({eur(porAtribuir.reduce((a, f) => a + num(f.base), 0))}).</>, href: '/faturacao', acao: 'Atribuir' });
  if (atrasadas.length) alertas.push({ nivel: 'warn', texto: <><b>{atrasadas.length} {atrasadas.length === 1 ? 'fatura por receber' : 'faturas por receber'} há mais de 60 dias</b> ({eur(atrasadas.reduce((a, f) => a + f.falta, 0))}).</>, href: '/faturacao?ver=por_receber', acao: 'Ver' });
  const adiant = (pendPag ?? []).filter((d) => d.tipo === 'adiantamento'), porPagar = (pendPag ?? []).filter((d) => d.tipo === 'por_pagar');
  if (adiant.length) alertas.push({ nivel: 'info', texto: <><b>{adiant.length} {adiant.length === 1 ? 'adiantamento' : 'adiantamentos'} por reembolsar</b> ({eur(adiant.reduce((a, d) => a + num(d.total), 0))} com IVA).</>, href: '/despesas?tipo=adiantamento', acao: 'Ver' });
  if (porPagar.length) alertas.push({ nivel: 'warn', texto: <><b>{porPagar.length} {porPagar.length === 1 ? 'despesa por pagar' : 'despesas por pagar'}</b> ({eur(porPagar.reduce((a, d) => a + num(d.total), 0))} com IVA).</>, href: '/despesas?tipo=por_pagar', acao: 'Ver' });
  if (porDecidir) alertas.push({ nivel: 'info', texto: <><b>{porDecidir} {porDecidir === 1 ? 'despesa por classificar' : 'despesas por classificar'}</b>: PAÇO lançadas pela Adriana ou possíveis investimentos. Ver se alguma é investimento.</>, href: '/despesas?scan=investimento', acao: 'Decidir' });
  if (ex.porRever.n) alertas.push({ nivel: 'info', texto: <><b>{ex.porRever.n} {ex.porRever.n === 1 ? 'despesa por rever' : 'despesas por rever'}</b> ({eur(ex.porRever.valor)}), fora das contas.</>, href: `/exercicio?ano=${ano}`, acao: 'Ver' });
  for (const f of fixasSS ?? []) {
    if (!f.taxa_ss_fim) continue;
    const m = mesesAte(hoje, f.taxa_ss_fim as string);
    if ((!f.fim || f.fim >= hoje) && m <= 6 && m >= -2) alertas.push({ nivel: 'warn', texto: <><b>Redução da Segurança Social</b> de {f.descricao}{f.pessoas ? ` (${f.pessoas})` : ''} {m < 0 ? 'acabou' : 'acaba'} a {curta(f.taxa_ss_fim as string)}.</>, href: '/fixas', acao: 'Ver' });
  }

  // projetos em curso
  const emCurso = (projs ?? []).map((p) => {
    const o = orc.get(p.id), n = nums.get(p.id);
    const prev = o?.horas ?? null, usadas = n?.horas ?? 0;
    return { ...p, venda: o?.venda ?? null, faturado: n?.faturado ?? 0, porFaturar: Math.max((o?.venda ?? 0) - (n?.faturado ?? 0), 0), prev, usadas, uso: prev ? usadas / prev : null, ultima: n?.ultima ?? '' };
  }).sort((a, b) => b.ultima.localeCompare(a.ultima));
  const porFaturarTotal = emCurso.reduce((a, p) => a + p.porFaturar, 0);
  const verProjetos = emCurso.slice(0, 10);

  const nomeMes = MESES[mes - 1];
  return (
    <>
      <div className="cab">
        <div><h1>Olá, {pessoa.nome.split(' ')[0]}</h1><div className="muted">{Number(hoje.slice(8))} de {nomeMes} de {ano}</div></div>
      </div>

      <div className="stats">
        <Link href={`/exercicio?ano=${ano}`} className="card stat"><span className="muted small">Resultado {ano} até {nomeMes}</span><b className={`n ${ex.resultado < 0 ? 'erro' : ''}`}>{eur(ex.resultado)}</b><span className="small muted">antes de IRC · líquido {eur(ex.liquido)}</span></Link>
        <Link href={`/faturacao?ano=${ano}`} className="card stat"><span className="muted small">Faturado {ano}</span><b className="n">{eur(ex.faturado)}</b><span className="small muted">+ {eur(ex.outrosProveitos)} de outros proveitos</span></Link>
        <Link href="/faturacao?ver=por_receber" className="card stat"><span className="muted small">Por receber</span><b className={`n ${porReceber > 0 ? 'alerta' : ''}`}>{eur(porReceber)}</b><span className="small muted">{emDivida.length} {emDivida.length === 1 ? 'fatura' : 'faturas'}</span></Link>
        <Link href="/projetos?ano=todos&estado=curso" className="card stat"><span className="muted small">Por faturar (adjudicado)</span><b className="n">{eur(porFaturarTotal)}</b><span className="small muted">nos projetos em curso</span></Link>
      </div>

      <div className="grid g2" style={{ alignItems: 'start' }}>
        <section className="card">
          <h2>Para tratar</h2>
          {alertas.length === 0 && <p className="muted" style={{ margin: 0 }}>Está tudo em dia.</p>}
          <div style={{ display: 'grid', gap: 8 }}>
            {alertas.map((a, i) => (
              <div key={i} className={`aviso ${a.nivel === 'warn' ? 'warn' : ''} small`} style={{ margin: 0 }}><span>{a.texto}</span><Link className="btn sm" href={a.href}>{a.acao}</Link></div>
            ))}
          </div>
          <div style={{ borderTop: '1px solid var(--line)', marginTop: 14, paddingTop: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}><b className="small">As minhas tarefas</b><Link className="small" href="/espaco">O meu espaço →</Link></div>
            {(minhas ?? []).length ? <ul className="todos" style={{ marginTop: 4 }}>{(minhas ?? []).map((t) => <li key={t.id} className="todo small"><span className="todo-t">{t.texto}</span>{t.prazo && <span className={`tag ${t.prazo < hoje ? 'warn' : ''}`}>{curta(t.prazo)}</span>}</li>)}</ul>
              : <p className="muted small" style={{ margin: '4px 0 0' }}>Sem tarefas pessoais por fazer.</p>}
          </div>
        </section>

        <section className="card tabela">
          <h2>Banco de horas da equipa · {ano}</h2>
          <table className="small">
            <thead><tr><th>Pessoa</th><th className="r">Sem. passada</th><th className="r">Esta semana</th><th className="r">Banco</th></tr></thead>
            <tbody>
              {equipa.map((p) => (
                <tr key={p.id} style={{ whiteSpace: 'nowrap' }}>
                  <td><Link href={`/horas?pessoa=${p.id}`}>{p.nome}</Link></td>
                  <td className={`r n ${segPassada >= INICIO_APP && p.semanaPassada < metaPassada ? 'alerta' : ''}`}>{h(p.semanaPassada)}</td>
                  <td className="r n muted">{h(p.estaSemana)}</td>
                  <td className={`r n ${p.saldo > regras.limiteBanco ? 'alerta' : p.saldo < 0 ? 'erro' : ''}`}><b>{p.saldo > 0 ? '+' : ''}{h(p.saldo)}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="small muted" style={{ marginBottom: 0 }}>Banco: semanas fechadas acima ou abaixo de {regras.horasSemana} h, menos horas pagas e oferecidas. Acima de {regras.limiteBanco} h a laranja (receber {eur(regras.valorHoraAcimaLimite)}/h ou gozar).</p>
        </section>
      </div>

      <section className="card tabela" style={{ marginTop: 16 }}>
        <h2>Projetos em curso</h2>
        <table className="small">
          <thead><tr><th>Projeto</th><th className="r">Adjudicado</th><th className="r">Por faturar</th><th>Horas</th></tr></thead>
          <tbody>
            {verProjetos.map((p) => (
              <tr key={p.id}>
                <td>{p.cor && <span className="ponto" style={{ background: p.cor }} />}<Link href={`/projetos/${encodeURIComponent(p.id)}`}><b>{p.nome}</b></Link><div className="muted">{[((Array.isArray(p.gestor) ? p.gestor[0] : p.gestor) as { nome: string } | null)?.nome ? `gestor: ${((Array.isArray(p.gestor) ? p.gestor[0] : p.gestor) as { nome: string }).nome.split(' ')[0]}` : null, p.ultima ? `últimas horas a ${curta(p.ultima)}` : null].filter(Boolean).join(' · ')}</div></td>
                <td className="r n">{p.venda != null ? eur(p.venda) : <span className="muted">—</span>}</td>
                <td className={`r n ${p.porFaturar > 0.01 ? 'alerta' : 'muted'}`}>{p.porFaturar > 0.01 ? eur(p.porFaturar) : '—'}</td>
                <td style={{ minWidth: 200 }}>
                  {p.uso !== null ? <><div className={`barra ${p.uso > 1 ? 'mais' : p.uso > 0.85 ? 'mais' : 'ok'}`}><i style={{ width: `${Math.min(p.uso, 1) * 100}%` }} /></div>
                    <span className={p.uso > 1 ? 'alerta' : 'muted'}>{h(p.usadas)} de {h(p.prev!)} ({Math.round(p.uso * 100)}%)</span></> : <span className="muted">{h(p.usadas)}</span>}
                </td>
              </tr>
            ))}
            {emCurso.length > 10 && <tr><td colSpan={4} className="small"><Link href="/projetos?ano=todos&estado=curso">Ver os {emCurso.length} projetos em curso</Link></td></tr>}
            {!emCurso.length && <tr><td colSpan={4} className="muted">Nenhum projeto adjudicado ou em produção.</td></tr>}
          </tbody>
        </table>
      </section>
    </>
  );
}
