import Link from 'next/link';
import { sessao, eSocio } from '@/lib/sessao';
import { hojeLisboa } from '@/lib/datas';
import { eur, h, num } from '@/lib/formato';
import { regrasHoras } from '@/lib/regras';
import { calcularFecho, PRIMEIRO_MES_APP, limiteDoMes } from './calculo';
import { LinhaFecho } from './LinhaFecho';
import { ResumoPagamento } from './Resumo';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const somarMes = (m: string, k: number) => { const d = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1 + k, 1)); return d.toISOString().slice(0, 7); };

export default async function Fecho({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const sp = await searchParams;
  const { sb, pessoa } = await sessao();
  if (!eSocio(pessoa)) return <div className="card"><p className="muted">O fecho do mês só está disponível para os sócios.</p></div>;
  const hoje = hojeLisboa();
  // por defeito: o mês anterior enquanto não estiver todo fechado; depois, o mês em curso (nunca antes de dezembro de 2026)
  let mes = /^\d{4}-\d{2}$/.test(sp.mes ?? '') ? sp.mes! : somarMes(hoje.slice(0, 7), -1);
  if (!sp.mes) {
    if (mes < PRIMEIRO_MES_APP) mes = PRIMEIRO_MES_APP;
    else {
      const [{ count: ativos }, { count: fechados }] = await Promise.all([
        sb.from('pessoa').select('id', { count: 'exact', head: true }).eq('ativo', true),
        sb.from('fecho_mensal').select('id', { count: 'exact', head: true }).eq('mes', `${mes}-01`),
      ]);
      if ((fechados ?? 0) >= (ativos ?? 1) && somarMes(mes, 1) <= hoje.slice(0, 7)) mes = somarMes(mes, 1);
    }
  }
  const doExcel = mes < PRIMEIRO_MES_APP;
  const { segunda } = limiteDoMes(mes);
  const ultimaSemanaAcaba = new Date(new Date(segunda + 'T00:00:00Z').getTime() - 86400000).toISOString().slice(0, 10);
  const aindaNaoAcabou = hoje <= ultimaSemanaAcaba;
  const REGRAS_2027 = await regrasHoras(sb, Number(mes.slice(0, 4)));
  const [{ data: pessoas }, { data: fechos }] = await Promise.all([
    sb.from('pessoa').select('id, nome').eq('ativo', true).order('nome'),
    sb.from('fecho_mensal').select('*').eq('mes', `${mes}-01`),
  ]);
  const linhas = await Promise.all((pessoas ?? []).map(async (p) => {
    const fechado = (fechos ?? []).find((f) => f.pessoa_id === p.id);
    const calc = await calcularFecho(sb, p.id, mes, 0);
    return { p, fechado, calc };
  }));
  const total = linhas.reduce((a, l) => a + (l.fechado ? num(l.fechado.total_a_pagar) : 0), 0);
  const [a, m] = mes.split('-');

  return (
    <>
      <div className="cab">
        <div><div className="small muted"><Link href="/horas">Horas</Link></div><h1>Fecho de {MESES[Number(m) - 1]} {a}</h1>
          <div className="muted">Horas extra semanais, fim de semana a {REGRAS_2027.valorHoraFimDeSemana} €/h e horas acima das {REGRAS_2027.limiteBanco} h no banco a {REGRAS_2027.valorHoraAcimaLimite} €/h. Não entra no resumo financeiro.</div></div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Link className="btn sm" href={`/horas/fecho?mes=${somarMes(mes, -1)}`}>‹ Mês anterior</Link>
          <Link className="btn sm" href={`/horas/fecho?mes=${somarMes(mes, 1)}`}>Mês seguinte ›</Link>
        </div>
      </div>
      {doExcel && <div className="aviso warn">Este mês foi fechado no Excel: os pagamentos de horas já vieram na importação. Aqui é só para consulta.</div>}
      {!doExcel && aindaNaoAcabou && <div className="aviso warn">A última semana deste mês só acaba a {ultimaSemanaAcaba.split('-').reverse().join('/')}. Podes ver as contas, mas fecha o mês depois dessa data, com as horas todas registadas.</div>}
      <div className="card tabela">
        <table>
          <thead><tr><th>Pessoa</th><th className="r">Horas no mês</th><th className="r">Extra semanal</th><th className="r">Fim de semana</th><th className="r">Banco no fim do mês</th><th className="r">Acima de {REGRAS_2027.limiteBanco} h</th><th>Decisão</th><th className="r">A pagar</th><th /></tr></thead>
          <tbody>
            {linhas.map(({ p, fechado, calc }) => (
              <LinhaFecho key={p.id} pessoaId={p.id} nome={p.nome} mes={mes}
                calc={{ horasMes: calc.horasMes, extra: calc.extraSemanal, fds: calc.horasFimDeSemana, banco: calc.bancoAntes, acima: calc.acimaDoLimite,
                  valorHora: REGRAS_2027.valorHoraAcimaLimite, valorFds: REGRAS_2027.valorHoraFimDeSemana }}
                fechado={fechado ? { id: Number(fechado.id), horasPagas: num(fechado.horas_pagas), valorHoras: num(fechado.valor_horas), suplemento: num(fechado.suplemento_fds),
                  total: num(fechado.total_a_pagar), banco: num(fechado.banco_antes), extra: num(fechado.extra_semanal), fds: num(fechado.horas_fim_semana) } : null} />
            ))}
          </tbody>
        </table>
        <p className="small muted" style={{ marginBottom: 0 }}>Total a pagar dos meses fechados: <b className="n">{eur(total)}</b>. Quem goza as horas fica com elas no banco. As horas pagas saem do banco no último dia do mês.</p>
      </div>
      <ResumoPagamento titulo={`Pagamento de horas · ${MESES[Number(m) - 1]} ${a}`}
        linhas={linhas.filter((l) => l.fechado && num(l.fechado.total_a_pagar) > 0).map(({ p, fechado }) => {
          const hp = num(fechado!.horas_pagas), fds = num(fechado!.horas_fim_semana);
          const partes = [hp ? `${String(hp).replace('.', ',')} h acima do limite × ${String(num(fechado!.valor_hora_pago)).replace('.', ',')} € = ${eur(num(fechado!.valor_horas))}` : '',
            fds ? `${String(fds).replace('.', ',')} h ao fim de semana × ${String(num(fechado!.valor_hora_fds)).replace('.', ',')} € = ${eur(num(fechado!.suplemento_fds))}` : ''].filter(Boolean);
          return { nome: p.nome, texto: partes.join(' + '), total: eur(num(fechado!.total_a_pagar)) };
        })}
        total={eur(total)} porFechar={doExcel ? [] : linhas.filter((l) => !l.fechado).map((l) => l.p.nome)} />
      <p className="small muted">Cada semana conta no mês da sua segunda-feira (a semana de 28/12/2026 a 3/1/2027 é de dezembro). Extra semanal = horas de cada semana acima das {REGRAS_2027.horasSemana} h (fim de semana incluído){Object.keys(REGRAS_2027.semanasReduzidas ?? {}).length ? ', ou do horário reduzido dessa semana' : ''}. O banco no fim do mês inclui todas as semanas do mês.</p>
    </>
  );
}
