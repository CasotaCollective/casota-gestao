'use client';
import { useState, useTransition } from 'react';
import { fecharMes, reabrirMes } from './actions';

const hh = (x: number) => `${String(Math.round(x * 100) / 100).replace('.', ',')} h`;
const eur = (x: number) => new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(x);

export function LinhaFecho({ pessoaId, nome, mes, calc, fechado }: {
  pessoaId: string; nome: string; mes: string;
  calc: { horasMes: number; extra: number; fds: number; banco: number; acima: number; valorHora: number; valorFds: number };
  fechado: { id: number; horasPagas: number; valorHoras: number; suplemento: number; total: number; banco: number; extra: number; fds: number } | null;
}) {
  const [recebe, setRecebe] = useState(calc.acima > 0);
  const [horas, setHoras] = useState(String(calc.acima).replace('.', ','));
  const [erro, setErro] = useState('');
  const [p, start] = useTransition();
  const pagar = recebe ? Math.min(calc.acima, Number(horas.replace(',', '.')) || 0) : 0;
  const total = pagar * calc.valorHora + calc.fds * calc.valorFds;

  if (fechado) return (
    <tr>
      <td><b>{nome}</b></td><td className="r n">{hh(calc.horasMes)}</td><td className="r n">{hh(fechado.extra)}</td><td className="r n">{hh(fechado.fds)}</td>
      <td className="r n">{hh(fechado.banco)}</td><td className="r n">—</td>
      <td className="small">{fechado.horasPagas ? `Recebeu ${hh(fechado.horasPagas)}` : 'Goza as horas'}{fechado.suplemento ? ` · fds ${eur(fechado.suplemento)}` : ''}</td>
      <td className="r n"><b>{eur(fechado.total)}</b></td>
      <td><span className="tag good">Fechado</span> <button className="lnk small" disabled={p} onClick={() => { if (confirm(`Reabrir o fecho de ${nome}?`)) start(async () => { const r = await reabrirMes(fechado.id); if (r.erro) setErro(r.erro); }); }}>Reabrir</button>
        {erro && <div className="erro small">{erro}</div>}</td>
    </tr>
  );
  return (
    <tr>
      <td><b>{nome}</b></td><td className="r n">{hh(calc.horasMes)}</td><td className="r n">{hh(calc.extra)}</td>
      <td className="r n">{hh(calc.fds)}{calc.fds ? <div className="small muted">{eur(calc.fds * calc.valorFds)}</div> : null}</td>
      <td className={`r n ${calc.banco < 0 ? 'erro' : ''}`}>{hh(calc.banco)}</td>
      <td className={`r n ${calc.acima > 0 ? 'alerta' : 'muted'}`}>{calc.acima > 0 ? hh(calc.acima) : '—'}</td>
      <td className="small">
        {calc.acima > 0 ? (
          <div style={{ display: 'grid', gap: 4 }}>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="radio" checked={recebe} onChange={() => setRecebe(true)} style={{ width: 'auto' }} /> Recebe
              <input inputMode="decimal" value={horas} onChange={(e) => setHoras(e.target.value)} disabled={!recebe} style={{ width: 64, padding: '2px 6px' }} /> h</label>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="radio" checked={!recebe} onChange={() => setRecebe(false)} style={{ width: 'auto' }} /> Goza as horas</label>
          </div>
        ) : <span className="muted">Nada acima do limite</span>}
      </td>
      <td className="r n"><b>{eur(total)}</b></td>
      <td>
        <button className="btn sm pri" disabled={p} onClick={() => start(async () => { setErro(''); const r = await fecharMes(pessoaId, mes, pagar); if (r.erro) setErro(r.erro); })}>Fechar</button>
        {erro && <div className="erro small">{erro}</div>}
      </td>
    </tr>
  );
}
