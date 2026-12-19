import Link from 'next/link';
import { sessao, eSocio } from '@/lib/sessao';
import { hojeLisboa, segundaDe, somarDias, diasDaSemana, nomeDia, curta, comAno, eFds, valida } from '@/lib/datas';
import { h, num } from '@/lib/formato';
import { bancoDeHoras, metaSemana } from '@/domain/horas';
import { regrasHoras } from '@/lib/regras';
import { RegistoForm } from './RegistoForm';
import { Bloco } from './Bloco';
import { BancoHoras, type Movimento } from './BancoHoras';

type SP = Promise<{ semana?: string; pessoa?: string; vista?: string }>;
const nomeDe = (x: unknown) => (Array.isArray(x) ? x[0]?.nome : (x as { nome?: string } | null)?.nome) ?? '';

export default async function Horas({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { sb, pessoa, verComo } = await sessao();
  if (!pessoa) return null;
  const socio = eSocio(pessoa);
  const hoje = hojeLisboa();
  const seg = segundaDe(valida(sp.semana) ? sp.semana : hoje);
  const dom = somarDias(seg, 6);
  const dias = diasDaSemana(seg);
  const quemId = socio && sp.pessoa ? sp.pessoa : pessoa.id;
  const daEquipa = socio && sp.vista === 'equipa';
  const ano = Number(seg.slice(0, 4));
  const REGRAS = await regrasHoras(sb, ano);
  const META = metaSemana(seg, REGRAS);   // 35 h, ou menos numa semana de horário reduzido
  const link = (o: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries({ semana: seg, pessoa: sp.pessoa, vista: sp.vista, ...o }).filter(([, v]) => v) as [string, string][]);
    return `/horas?${p}`;
  };

  const [{ data: pessoas }, { data: projetos }, { data: aliases }, { data: atividades }] = await Promise.all([
    sb.from('pessoa').select('id, nome, perfil').eq('ativo', true).order('nome'),
    sb.from('projeto').select('id, nome, estado, cor, fechado_em').neq('estado', 'cancelado').is('fechado_em', null).order('criado_em', { ascending: false }),
    sb.from('projeto_alias').select('texto, projeto_id'),
    sb.from('atividade_interna').select('id, nome, ausencia').order('nome'),
  ]);
  const quem = (pessoas ?? []).find((p) => p.id === quemId) ?? pessoa;
  const aliasPor = new Map<string, string[]>();
  for (const a of aliases ?? []) aliasPor.set(a.projeto_id, [...(aliasPor.get(a.projeto_id) ?? []), a.texto]);
  // os concluídos (mas não fechados) só aparecem ao procurar pelo nome: ainda pode haver uma edição final
  const opcoes = (projetos ?? []).map((p) => ({ id: p.id, nome: p.nome, aliases: aliasPor.get(p.id), cor: p.cor as string | null, concluido: p.estado === 'concluido' }));

  const cabecalho = (
    <div className="cab">
      <div>
        <h1>Horas</h1>
        <div className="muted">Semana de {curta(seg)} a {comAno(dom)}</div>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {socio && (
          <div className="chips">
            <Link className={`chip ${daEquipa ? 'on' : ''}`} href={link({ vista: 'equipa', pessoa: undefined })}>Toda a equipa</Link>
            {(pessoas ?? []).map((p) => (
              <Link key={p.id} className={`chip ${!daEquipa && quemId === p.id ? 'on' : ''}`} href={link({ vista: undefined, pessoa: p.id === pessoa.id ? undefined : p.id })}>
                {p.nome.split(' ')[0]}
              </Link>
            ))}
          </div>
        )}
        <Link className="btn sm" href="/horas/analise">Pesquisar / por projeto</Link>
        {socio && <Link className="btn sm" href="/horas/fecho">Fecho do mês</Link>}
        <Link className="btn sm" href={link({ semana: somarDias(seg, -7) })}>‹ Anterior</Link>
        {seg !== segundaDe(hoje) && <Link className="btn sm" href={link({ semana: undefined })}>Esta semana</Link>}
        <Link className="btn sm" href={link({ semana: somarDias(seg, 7) })}>Seguinte ›</Link>
      </div>
    </div>
  );

  if (daEquipa) {
    const { data: regs } = await sb.from('registo_horas').select('pessoa_id, data, horas').gte('data', seg).lte('data', dom).limit(5000);
    const tot = (pid: string, dia?: string) => (regs ?? []).filter((r) => r.pessoa_id === pid && (!dia || r.data === dia)).reduce((a, r) => a + num(r.horas), 0);
    return (
      <>
        {cabecalho}
        <div className="card tabela">
          <table>
            <thead><tr><th>Pessoa</th>{dias.map((d) => <th key={d} className="r">{nomeDia(d).slice(0, 3)} {curta(d)}</th>)}<th className="r">Total</th><th className="r">vs {META} h</th></tr></thead>
            <tbody>
              {(pessoas ?? []).map((p) => {
                const t = tot(p.id); const dif = t - META;
                return (
                  <tr key={p.id}>
                    <td><Link href={link({ vista: undefined, pessoa: p.id === pessoa.id ? undefined : p.id })}>{p.nome}</Link></td>
                    {dias.map((d) => <td key={d} className={`r n ${eFds(d) ? 'muted' : ''}`}>{tot(p.id, d) ? String(tot(p.id, d)).replace('.', ',') : '·'}</td>)}
                    <td className="r n"><b>{h(t)}</b></td>
                    <td className={`r n ${dif > 0 ? 'alerta' : dif < 0 ? 'muted' : 'ok'}`}>{dif > 0 ? '+' : ''}{String(dif).replace('.', ',')}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="muted small">A diferença para as {META} h só entra no banco de horas quando a semana termina.</p>
      </>
    );
  }

  const [{ data: regs }, { data: doAno }, { data: movs }, { data: ofertas }, { data: descontosPrivados }] = await Promise.all([
    sb.from('registo_horas').select('id, data, horas, fase, tarefa, projeto_id, atividade_id, projeto(nome, cor), atividade_interna(nome)')
      .eq('pessoa_id', quemId).gte('data', seg).lte('data', dom).order('data').order('id'),
    sb.rpc('horas_por_dia', { p_pessoa: quemId, p_de: `${ano - 1}-12-25`, p_ate: `${ano + 1}-01-07` }),
    sb.from('movimento_banco').select('id, data, horas, tipo, nota').eq('pessoa_id', quemId).gte('data', `${ano}-01-01`).lte('data', `${ano}-12-31`),
    sb.from('horas_oferecidas').select('id, data, horas, motivo, projeto(nome)').eq('pessoa_id', quemId).gte('data', `${ano}-01-01`).lte('data', `${ano}-12-31`),
    socio ? Promise.resolve({ data: null }) : sb.rpc('banco_descontos', { p_pessoa: quemId, p_ano: ano }),
  ]);
  const movimentos: Movimento[] = [
    ...(movs ?? []).map((m) => ({ tipo: m.tipo as 'pagamento' | 'acerto', id: Number(m.id), data: m.data as string, horas: num(m.horas), texto: (m.nota as string) || (m.tipo === 'acerto' ? 'acerto' : 'horas pagas') })),
    ...(ofertas ?? []).map((o) => ({ tipo: 'oferta' as const, id: Number(o.id), data: o.data as string, horas: num(o.horas), texto: `${nomeDe(o.projeto)}${o.motivo ? ` — ${String(o.motivo).replace(/\s*\(\d{4}-\d{2}-\d{2}\)$/, '')}` : ''}` })),
  ].sort((a, b) => a.data.localeCompare(b.data));
  const blocos = (regs ?? []).map((r) => ({
    id: Number(r.id), data: r.data as string, horas: num(r.horas), fase: r.fase as string | null, tarefa: r.tarefa as string | null,
    atividade: !!r.atividade_id, nome: r.projeto_id ? nomeDe(r.projeto) : nomeDe(r.atividade_interna),
    cor: r.projeto_id ? ((Array.isArray(r.projeto) ? r.projeto[0] : r.projeto) as { cor?: string | null } | null)?.cor ?? null : null,
  }));
  const totalSemana = blocos.reduce((a, b) => a + b.horas, 0);
  const pct = Math.min(100, (totalSemana / META) * 100);
  const fechada = dom < hoje;
  const banco = bancoDeHoras(((doAno ?? []) as { data: string; horas: number }[]).map((r) => ({ pessoa: quemId, data: r.data, horas: num(r.horas) })),
    socio ? movimentos.map((m) => ({ pessoa: quemId, data: m.data, horas: m.horas, tipo: m.tipo }))
      : [{ pessoa: quemId, data: `${ano}-01-01`, horas: num(descontosPrivados), tipo: 'acerto' as const }],   // a colaboradora só vê o total
    quemId, ano, hoje, REGRAS);
  const proprio = quemId === pessoa.id && !verComo;   // no «ver como», o sócio regista e corrige em nome da pessoa (fica guardado que foi ele)
  const dataInicial = hoje >= seg && hoje <= dom ? hoje : seg;

  return (
    <>
      {cabecalho}
      <div className="stats">
        <div className="card stat"><span className="muted small">{proprio ? 'Esta semana' : `Semana de ${quem.nome.split(' ')[0]}`}</span><b className="n">{h(totalSemana)}</b>
          <div className={`barra ${totalSemana > META ? 'mais' : totalSemana === META ? 'ok' : ''}`}><i style={{ width: `${pct}%` }} /></div>
          <span className="small muted">de {META} h{META !== REGRAS.horasSemana ? ' (horário reduzido)' : ''}{fechada ? ` · saldo ${totalSemana - META > 0 ? '+' : ''}${String(totalSemana - META).replace('.', ',')} h` : ' · semana em curso'}</span>
        </div>
        <BancoHoras ano={ano} saldo={banco.saldo} semanas={banco.semanas.reduce((x, w) => x + w.saldo, 0)} nSemanas={banco.semanas.length}
          movimentos={movimentos} socio={socio} pessoaId={quemId} pessoaNome={quem.nome} projetos={opcoes} hoje={hoje}
          limite={REGRAS.limiteBanco} valorHora={REGRAS.valorHoraAcimaLimite} />
      </div>
      <div className="grid g2">
        <div className="card">
          <h2>{proprio ? 'A minha semana' : quem.nome}</h2>
          {dias.map((d) => {
            const doDia = blocos.filter((b) => b.data === d);
            const t = doDia.reduce((a, b) => a + b.horas, 0);
            return (
              <div className="dia" key={d}>
                <div className="dia-cab"><span><b>{nomeDia(d)}</b> <span className="muted small">{curta(d)}{d === hoje ? ' · hoje' : ''}</span></span><span className="n muted">{t ? h(t) : ''}</span></div>
                {t > 0 && <div className="dia-cores" aria-hidden>{doDia.map((b) => <i key={b.id} style={{ flexGrow: b.horas, background: b.cor ?? 'var(--interno)' }} title={`${b.nome} · ${h(b.horas)}`} />)}</div>}
                {doDia.map((b) => <Bloco key={b.id} b={b} editavel={proprio || socio || verComo} />)}
                {!doDia.length && !eFds(d) && <div className="muted small">Sem horas.</div>}
              </div>
            );
          })}
        </div>
        <div className="card registo" style={{ alignSelf: 'start' }}>
          {proprio ? <RegistoForm dataInicial={dataInicial} projetos={opcoes} atividades={atividades ?? []} />
            : <RegistoForm key={quemId} dataInicial={dataInicial} projetos={opcoes} atividades={atividades ?? []} pessoaId={quemId} pessoaNome={quem.nome} />}
        </div>
      </div>
    </>
  );
}
