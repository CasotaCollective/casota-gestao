import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { ocorrencias, resumoFixas, type LinhaFixa } from '../src/domain/fixas';

describe('ocorrências das despesas fixas', () => {
  it('mensal a partir do dia de início, até ao fim inclusive; anual no mês de início; único uma vez', () => {
    expect(ocorrencias({ periodicidade: 'mensal', inicio: '2026-06-12', fim: '2026-07-04' }, 2026)).toEqual(['2026-06-12']);
    expect(ocorrencias({ periodicidade: 'mensal', inicio: '2026-08-20', fim: null }, 2026).length).toBe(5);
    expect(ocorrencias({ periodicidade: 'anual', inicio: '2026-06-10', fim: '2027-06-10' }, 2027)).toEqual(['2027-06-10']);
    expect(ocorrencias({ periodicidade: 'semestral', inicio: '2026-01-04', fim: '2026-06-12' }, 2026)).toEqual(['2026-01-04']);
    expect(ocorrencias({ periodicidade: 'unico', inicio: '2026-11-30', fim: null }, 2027)).toEqual([]);
    expect(ocorrencias({ periodicidade: 'mensal', inicio: '2026-01-31', fim: null }, 2026)[1]).toBe('2026-02-28');
  });
});

const f = new URL('../scripts/importacao/fixas_2026.json', import.meta.url);
describe.runIf(existsSync(f))('despesas fixas de 2026 iguais ao Excel de gestão', () => {
  it('cada categoria, mês a mês (incluindo pessoal com Segurança Social patronal de 23,75%)', () => {
    const d = JSON.parse(readFileSync(f, 'utf8'));
    const linhas: (LinhaFixa & { reais?: Record<number, number> })[] = [
      ...d.estrutura.map((x: any) => ({ grupo: 'estrutura', categoria: x.categoria, descricao: x.descricao, periodicidade: x.periodicidade, valor: x.valor, nPessoas: 1, inicio: x.inicio, fim: x.fim, sujeitoSS: false })),
      ...d.pessoal.map((x: any) => ({ grupo: 'pessoal', categoria: x.categoria, descricao: x.descricao, periodicidade: x.periodicidade, valor: x.valor, nPessoas: x.n, inicio: x.inicio, fim: x.fim, sujeitoSS: true,
        taxaSS: x.categoria === 'Colaboradores' && x.inicio >= '2026-07-01' ? 0.11875 : null })),   // contrato da Adriana: redução de 50%
      ...d.variaveis.map((x: any) => ({ grupo: 'pessoal', categoria: x.categoria, descricao: x.descricao, periodicidade: 'mensal', valor: 0, nPessoas: 1, inicio: '2026-01-01', fim: null, sujeitoSS: false,
        reais: Object.fromEntries(x.meses.map((v: number | null, i: number) => [i + 1, v ?? 0])) })),
    ];
    const r = resumoFixas(linhas, 2026, 0.2375);
    for (const [nome, meses] of Object.entries(d.resumo as Record<string, number[]>)) {
      const c = r.categorias.find((x) => x.nome === nome);
      const esperado = meses.reduce((a, x) => a + x, 0);
      if (!esperado) continue;
      expect(c, nome).toBeDefined();
      c!.meses.forEach((v, i) => expect(v, `${nome} mês ${i + 1}`).toBeCloseTo(meses[i], 1));
    }
  });
});
