import { describe, it, expect } from 'vitest';
import { lerHoras, mostrarHoras } from '../src/lib/lerHoras';
describe('lerHoras', () => {
  it('aceita as formas habituais', () => {
    for (const [t, h] of [['1,75', 1.75], ['1.75', 1.75], ['4,5', 4.5], [',5', 0.5], ['3', 3], ['3h', 3], ['1:45', 1.75], ['1h45', 1.75], ['2h30m', 2.5],
      ['0:15', 0.25], ['45m', 0.75], ['90 min', 1.5], [' 2,25 ', 2.25]] as [string, number][]) expect(lerHoras(t)).toBe(h);
  });
  it('recusa o que não percebe', () => {
    for (const t of ['', 'abc', '1:75', '1,5,5']) expect(lerHoras(t)).toBeNaN();
  });
  it('mostra horas e minutos', () => {
    expect(mostrarHoras(1.75)).toBe('1,75 h (1h45)');
    expect(mostrarHoras(2)).toBe('2 h');
  });
});
