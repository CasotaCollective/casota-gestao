import { describe, it, expect } from 'vitest';
import { montarProposta, duracao } from '../src/lib/proposta';

const D = (servico: string, preco: number, meses: number, incluir: boolean, tipo = 'Direitos Casota') =>
  ({ servico, fase: 'Direitos / licenciamento', tipo, equipa: 1, quantidade: 1, preco, incluir, meses });
const S = { servico: 'Realização', fase: 'Produção', tipo: 'Trabalho interno', equipa: 1, quantidade: 10, preco: 45, incluir: true, meses: null };

describe('proposta ao cliente', () => {
  it('direitos opcionais viram a grelha meio × duração (como a proposta SCML 5)', () => {
    const p = montarProposta([S, D('Direitos Digitais', 1000, 12, false), D('Direitos Digitais', 1800, 24, false), D('Direitos TV', 1500, 12, false),
      D('Direitos TV', 500, 12, false, 'Direitos terceiros'), D('Direitos TV', 3600, 24, false)], 8500);
    expect(p.valorServicos).toBe(8500);
    expect(p.linhaDireitos).toBeNull();
    expect(p.grelha!.duracoes.map(duracao)).toEqual(['1 ano', '2 anos']);
    expect(p.grelha!.meios).toEqual([{ nome: 'Direitos Digitais', valores: [1000, 1800] }, { nome: 'Direitos TV', valores: [2000, 3600] }]);
  });
  it('direitos incluídos: linha final com o total e texto automático (como a proposta SCML 4)', () => {
    const p = montarProposta([S, D('Direitos digitais / redes sociais', 1000, 12, true), D('Direitos eventos', 1000, 12, true)], 10500);
    expect(p.valorServicos).toBeNull();
    expect(p.linhaDireitos).toEqual({ texto: 'Com direitos de imagem para digitais / redes sociais + eventos por 1 ano', valor: 10500 });
    expect(montarProposta([S, D('Direitos TV', 1, 12, true)], 1, 'Texto escrito à mão').linhaDireitos!.texto).toBe('Texto escrito à mão');
  });
});
