import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { lerSaft, descodificar } from '../src/lib/saft';

const f = new URL('./fixtures/saft_2026.xml', import.meta.url);
describe.runIf(existsSync(f))('SAF-T do TOConline (2026)', () => {
  it('lê faturas, anuladas, clientes e recibos e bate com o Excel de gestão', () => {
    const s = lerSaft(descodificar(new Uint8Array(readFileSync(f))));
    expect(s.nif_empresa).toBe('518470890');
    expect(s.ano).toBe(2026);
    expect(s.faturas.length).toBe(76);
    expect(s.faturas.filter((x) => x.anulada).map((x) => x.id).sort()).toEqual(['FT 2025/98', 'FT 2026/1', 'FT 2026/14', 'FT 2026/4', 'FT 2026/64']);
    const valido = s.faturas.filter((x) => !x.anulada).reduce((a, x) => a + x.base, 0);
    expect(valido).toBeCloseTo(411369.08, 2);   // = 00_RESUMO do Excel de gestão (18/12)
    expect(s.faturas.find((x) => x.id === 'FT 2025/97')).toMatchObject({ base: 25126.42, iva: 1507.59, total: 26634.01, cliente_nome: 'SOMOS FORÇA DE PRODUÇÃO LDA' });
    expect(s.recebimentos.find((x) => x.recibo === 'RC 2025/67')).toMatchObject({ fatura_id: 'FT 2025/93', base: 350, total: 430.5 });
    expect(s.clientes.length).toBe(31);
  });
});
