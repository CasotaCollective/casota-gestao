'use client';
import { useEffect, useRef, useState } from 'react';

// Calendário próprio: semana a começar à segunda-feira, em português, fecha ao escolher o dia
// (o calendário do browser depende do idioma do sistema e nem sempre fecha sozinho).
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
const iso = (a: number, m: number, d: number) => `${a}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const hojeIso = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format(new Date());
const legivel = (s: string) => { const [a, m, d] = s.split('-').map(Number); return `${d} ${MESES[m - 1].slice(0, 3)} ${a}`; };

export function EscolherData({ valor, onChange, id }: { valor: string; onChange: (v: string) => void; id?: string }) {
  const [aberto, setAberto] = useState(false);
  const [ano, setAno] = useState(Number(valor.slice(0, 4)));
  const [mes, setMes] = useState(Number(valor.slice(5, 7)) - 1);
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => { if (caixa.current && !caixa.current.contains(e.target as Node)) setAberto(false); };
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false); };
    document.addEventListener('mousedown', fora); document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', tecla); };
  }, [aberto]);

  const abrir = () => { setAno(Number(valor.slice(0, 4))); setMes(Number(valor.slice(5, 7)) - 1); setAberto(!aberto); };
  const mudarMes = (n: number) => { const x = new Date(Date.UTC(ano, mes + n, 1)); setAno(x.getUTCFullYear()); setMes(x.getUTCMonth()); };
  const escolher = (s: string) => { onChange(s); setAberto(false); };

  const primeiro = (new Date(Date.UTC(ano, mes, 1)).getUTCDay() + 6) % 7;   // 0 = segunda
  const nDias = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  const celulas: (number | null)[] = [...Array(primeiro).fill(null), ...Array.from({ length: nDias }, (_, i) => i + 1)];
  const hoje = hojeIso();

  return (
    <div className="data" ref={caixa}>
      <button type="button" id={id} className="data-campo" onClick={abrir} aria-haspopup="dialog" aria-expanded={aberto}>
        <span>{legivel(valor)}</span><svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>
      </button>
      {aberto && (
        <div className="data-pop" role="dialog" aria-label="Escolher dia">
          <div className="data-cab">
            <button type="button" className="btn sm" onClick={() => mudarMes(-1)} aria-label="Mês anterior">‹</button>
            <b>{MESES[mes]} {ano}</b>
            <button type="button" className="btn sm" onClick={() => mudarMes(1)} aria-label="Mês seguinte">›</button>
          </div>
          <div className="data-grelha">
            {DIAS.map((d, i) => <span key={i} className="data-dia-sem">{d}</span>)}
            {celulas.map((d, i) => d === null ? <span key={i} /> : (
              <button type="button" key={i} onClick={() => escolher(iso(ano, mes, d))}
                className={`data-dia ${iso(ano, mes, d) === valor ? 'on' : ''} ${iso(ano, mes, d) === hoje ? 'hoje' : ''} ${i % 7 >= 5 ? 'fds' : ''}`}>{d}</button>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
            <button type="button" className="lnk small" onClick={() => escolher(hoje)}>Hoje</button>
            <button type="button" className="lnk small" onClick={() => setAberto(false)}>Fechar</button>
          </div>
        </div>
      )}
    </div>
  );
}
