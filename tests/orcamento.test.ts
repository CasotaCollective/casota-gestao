import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calcVersao, podeMudarEstado, validarAdjudicacao, type LinhaOrcamento } from '../src/domain/orcamento';

const versoes = JSON.parse(readFileSync(new URL('./fixtures/orcamentos_2026.json', import.meta.url), 'utf8'));
const n = (x: unknown) => (typeof x === 'number' ? x : 0);

describe('orçamento reproduz as versões reais guardadas no Excel (02_ORCAMENTOS)', () => {
  // Rascunhos não são snapshots congelados: no Excel, o cabeçalho e as linhas podem estar dessincronizados.
  // Caso real: ORC-2026-0014-LAB-DO-BRINCAR-V01 tem no cabeçalho 2625 € / 72,5 h, mas as linhas guardadas
  // somam 2105 € / 59,5 h (falta uma linha de produção de 13 h × 40 €). Fica no relatório de migração.
  for (const v of versoes.filter((x: any) => x.ESTADO !== 'Rascunho')) {
    it(v.ID_VERSAO, () => {
      const linhas: LinhaOrcamento[] = v.linhas.map((l: any) => ({
        servico: l.SERVICO, fase: l.FASE, tipo: l.TIPO, equipa: n(l.EQUIPA), quantidade: n(l.QUANTIDADE),
        precoAplicado: n(l.PRECO_APLICADO), custoExtUnit: l.CUSTO_EXT_UNIT ?? null, horasPessoa: n(l.HORAS_PESSOA),
      }));
      const r = calcVersao(linhas, {
        modelo: v.MODELO_FINANCEIRO === 'TOTAL_PROJETO_V211' ? 'TOTAL_PROJETO_V211' : 'LEGADO',
        imprevistosPct: n(v.IMPREVISTOS_PCT), descontoPct: n(v.DESCONTO_PCT), taxaIva: n(v.TAXA_IVA),
        custoHora: n(v.CUSTO_HORA_PLANEAMENTO) || 24,
      });
      // linha a linha
      v.linhas.forEach((l: any, i: number) => {
        expect(r.linhas[i].venda, `venda linha ${i + 1}`).toBeCloseTo(n(l.TOTAL_VENDA), 2);
        expect(r.linhas[i].custoExt, `custo ext linha ${i + 1}`).toBeCloseTo(n(l.CUSTO_EXT_TOTAL), 2);
        expect(r.linhas[i].custoInterno, `custo interno linha ${i + 1}`).toBeCloseTo(n(l.CUSTO_INTERNO), 2);
      });
      expect(r.servicos).toBeCloseTo(n(v.SUBTOTAL_SERVICOS), 2);
      expect(r.imprevistos).toBeCloseTo(n(v.IMPREVISTOS_VALOR), 2);
      expect(r.desconto).toBeCloseTo(n(v.DESCONTO_VALOR), 2);
      expect(r.vendaSemIva).toBeCloseTo(n(v.SUBTOTAL_VENDA), 2);
      expect(r.iva).toBeCloseTo(n(v.IVA), 2);
      expect(r.totalComIva).toBeCloseTo(n(v.TOTAL_C_IVA), 2);
      expect(r.horasPorFase).toEqual([n(v.HORAS_PRE), n(v.HORAS_PRODUCAO), n(v.HORAS_POS)]);
      expect(r.custosExternos).toBeCloseTo(n(v.CUSTOS_EXTERNOS_BASE), 2);
      expect(r.custoPrevisto).toBeCloseTo(n(v.CUSTO_PREVISTO), 2);
      expect(r.margem).toBeCloseTo(n(v.MARGEM_PREVISTA), 2);
    });
  }
});

describe('estados e opções', () => {
  it('uma versão fechada nunca volta a rascunho', () => {
    expect(podeMudarEstado('Enviado', 'Rascunho')).toBe(false);
    expect(podeMudarEstado('Enviado', 'Adjudicado')).toBe(true);
  });
  it('só uma opção adjudicada', () => {
    expect(validarAdjudicacao({ A: 'Adjudicado', B: 'Enviado' }, 'B')).toMatch(/já está adjudicada/);
    expect(validarAdjudicacao({ A: 'Enviado', B: 'Enviado' }, 'B')).toBeNull();
  });
});
