// Cronograma visual (servidor): uma barra por data/período, com a escala em semanas e a linha de hoje.
const DIA = 86400000;
const t = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export type ItemCrono = { id: string | number; nome: string; sub?: string | null; inicio: string; fim?: string | null; cor: string; feito?: boolean; href?: string; marco?: boolean };

export function Cronograma({ itens, hoje, vazio = 'Sem datas para mostrar.' }: { itens: ItemCrono[]; hoje: string; vazio?: string }) {
  if (!itens.length) return <p className="muted small">{vazio}</p>;
  const ini = Math.min(...itens.map((i) => t(i.inicio)), t(hoje));
  const fim = Math.max(...itens.map((i) => t(i.fim || i.inicio)), t(hoje)) + DIA;
  const de = ini - ((new Date(ini).getUTCDay() + 6) % 7) * DIA;                 // começa numa segunda
  const ate = Math.max(fim, de + 28 * DIA);
  const total = ate - de;
  const pct = (x: number) => `${((x - de) / total) * 100}%`;
  const semanas: number[] = []; for (let x = de; x < ate; x += 7 * DIA) semanas.push(x);
  const passo = semanas.length > 26 ? 4 : semanas.length > 12 ? 2 : 1;
  return (
    <div className="crono">
      <div className="crono-l crono-cab" />
      <div className="crono-t crono-cab">
        {semanas.map((x, i) => i % passo === 0 && <span key={x} style={{ left: pct(x) }}>{new Date(x).getUTCDate()} {MES[new Date(x).getUTCMonth()]}</span>)}
      </div>
      {itens.map((i) => {
        const a = t(i.inicio), b = t(i.fim || i.inicio) + DIA;
        return [
          <div key={`l${i.id}`} className="crono-l" title={i.nome} style={{ opacity: i.feito ? 0.5 : 1 }}>{i.href ? <a href={i.href}>{i.nome}</a> : i.nome}{i.sub && <div className="muted">{i.sub}</div>}</div>,
          <div key={`t${i.id}`} className="crono-t">
            {semanas.map((x) => <i key={x} className="crono-sem" style={{ left: pct(x) }} />)}
            <i className="crono-hoje" style={{ left: pct(t(hoje)) }} />
            {i.marco ? <b className="crono-ponto" style={{ left: pct(a + DIA / 2), background: i.cor, opacity: i.feito ? 0.4 : 1 }} title={i.nome} />
              : <b className="crono-barra" style={{ left: pct(a), width: `max(6px, ${((b - a) / total) * 100}%)`, background: i.cor, opacity: i.feito ? 0.4 : 1 }} title={i.nome} />}
          </div>,
        ];
      })}
    </div>
  );
}
