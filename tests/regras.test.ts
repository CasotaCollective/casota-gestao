import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { amortizacaoDoAno, amortizacaoAcumulada, amortizacaoGestao } from '../src/domain/ativos';
import { bancoDeHoras, fechoMensal, semanaDe } from '../src/domain/horas';
import { custoLiquido, efeitos, ibanValido } from '../src/domain/despesas';
import { projetosSemelhantes, normalizar, renomear } from '../src/domain/projetos';
import { anoDaSemana } from '../src/domain/horas';

const ativos = JSON.parse(readFileSync(new URL('./fixtures/ativos_2026.json', import.meta.url), 'utf8'));

describe('ativos: reproduz as amortizações de 2026 do _CADASTRO_ATIVOS', () => {
  for (const a of ativos) it(`${a.codigo} ${a.descricao}`, () => {
    expect(amortizacaoGestao({ ...a, acumuladaAnterior: a.acumTOC2025, confirmada: a.confirmada2026 }, 2026)).toBeCloseTo(a.usada2026, 2);
    if (a.inicio >= '2026') expect(amortizacaoAcumulada(a.valor, a.vida, a.inicio, 2026)).toBeCloseTo(a.acumulada2026, 2);
  });
  it('regra da contabilidade: comprado em dezembro conta só 1 mês; no último ano só os meses que faltam', async () => {
    expect(amortizacaoGestao({ valor: 3600, vida: 3, inicio: '2026-12-04' }, 2026)).toBeCloseTo(100, 2);
    expect(amortizacaoGestao({ valor: 3600, vida: 3, inicio: '2026-12-04' }, 2027)).toBeCloseTo(1200, 2);
    expect(amortizacaoGestao({ valor: 3600, vida: 3, inicio: '2026-12-04' }, 2029)).toBeCloseTo(1100, 2);
    const { irc, amortizacaoAteMes } = await import('../src/domain/exercicio');
    expect(irc(121827.34, { pme: 0.15, geral: 0.19, limitePme: 50000, derrama: 0.015, pagamentosPorConta: 1470 })).toMatchObject({ pme: 7500, excedente: 13647.19, derrama: 1827.41, total: 22974.6, aPagar: 21504.6 });
    expect(irc(-5000, { pme: 0.15, geral: 0.19, limitePme: 50000, derrama: 0.015 }).total).toBe(0);
    expect(amortizacaoAteMes({ id: 'x', descricao: '', valor: 1200, vida: 1, inicio: '2027-01-10', socio: false, provisorio: false }, 2027, 3)).toBeCloseTo(300, 2);
  });
  it('redução da SS até uma data: depois volta à taxa geral', async () => {
    const { resumoFixas, mesesAte } = await import('../src/domain/fixas');
    const l = { grupo: 'pessoal' as const, categoria: 'Colaboradores', descricao: 'Salário', periodicidade: 'mensal' as const, valor: 1000, nPessoas: 1, inicio: '2026-07-05', fim: null, sujeitoSS: true, taxaSS: 0.11875, taxaSSFim: '2031-06-30' };
    expect(resumoFixas([l], 2031, 0.2375).meses.slice(5, 7)).toEqual([1118.75, 1237.5]);
    expect(mesesAte('2026-12-17', '2031-06-30')).toBe(54);
  });
  it('duodécimos: comprado em março, vida de 1 ano, conta 10 meses no ano', () => {
    expect(amortizacaoDoAno(1200, 1, '2026-03-13', 2026)).toBe(1000);
    expect(amortizacaoDoAno(1200, 1, '2026-03-13', 2027)).toBe(200);
  });
  it('um investimento nunca conta duas vezes: compra fora do resultado, só a amortização entra', () => {
    expect(efeitos({ total: 1230, regime: '23% · deduz 100%', tipo: 'Suportado por sócio', tratamento: 'Investimento' }))
      .toMatchObject({ custoNoResultado: 0, vaiParaAtivos: true, saiDaContaCasota: false, pagamentosDeSocios: true });
  });
});

describe('horas e banco de horas', () => {
  const sem = (seg: string, horasDia: number[]) => horasDia.map((h, i) => {
    const x = new Date(seg + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + i); return { pessoa: 'rui', data: x.toISOString().slice(0, 10), horas: h };
  }).filter(r => r.horas);
  it('exemplo dos sócios: 30 h úteis + 8 h ao fim de semana dão 3 h extra e 8 h de fim de semana', () => {
    const regs = sem('2027-03-01', [6, 6, 6, 6, 6, 8, 0]);
    const f = fechoMensal(regs, 'rui', '2027-03', 0, 0);
    expect(f.extraSemanal).toBe(3);
    expect(f.horasFimDeSemana).toBe(8);
    expect(f.suplementoFimDeSemana).toBe(80);
    expect(f.entraNoResumoFinanceiro).toBe(false);
  });
  it('acima de 21 h no banco paga-se a 5 €/h; não se paga mais do que o excesso', () => {
    const f = fechoMensal([], 'rui', '2027-03', 30, 9);
    expect(f.valorHoras).toBe(45);
    expect(f.bancoDepois).toBe(21);
    expect(() => fechoMensal([], 'rui', '2027-03', 30, 10)).toThrow(/até 9 h/);
  });
  it('banco: só semanas fechadas, pode ser negativo, volta a zero no ano novo', () => {
    const regs = [...sem('2027-01-04', [8, 8, 8, 8, 8]), ...sem('2027-01-11', [6, 6, 6, 6, 6]), ...sem('2027-01-18', [10, 10])];
    const b = bancoDeHoras(regs, [], 'rui', 2027, '2027-01-19');
    expect(b.semanas.map(s => s.saldo)).toEqual([5, -5]);
    expect(b.saldo).toBe(0);
    expect(bancoDeHoras(regs, [], 'rui', 2028, '2028-02-01').saldo).toBe(0);
    expect(semanaDe('2027-01-03')).toBe('2026-12-28');
  });
  it('passagem 2026 → 2027: a semana de 28/12 fica em 2026; 2027 começa a 4/1', () => {
    expect(anoDaSemana(semanaDe('2027-01-01'))).toBe(2026);
    expect(semanaDe('2027-01-04')).toBe('2027-01-04');
    const regs = [...sem('2026-12-28', [8, 8, 8, 8, 7]), ...sem('2027-01-04', [7, 7, 7, 7, 7])];
    expect(bancoDeHoras(regs, [], 'rui', 2026, '2027-01-11').saldo).toBe(4);
    expect(bancoDeHoras(regs, [], 'rui', 2027, '2027-01-11').saldo).toBe(0);
  });
});

describe('despesas', () => {
  it('custo líquido segundo o regime de IVA', () => {
    expect(custoLiquido(123, '23% · deduz 100%')).toBe(100);
    expect(custoLiquido(123, '23% · deduz 50%')).toBe(111.5);
    expect(custoLiquido(50, 'Sem IVA / Isento')).toBe(50);
  });
  it('adiantamento conta uma só vez; reembolso é tesouraria', () => {
    const a = efeitos({ total: 123, regime: '23% · deduz 100%', tipo: 'Adiantamento', tratamento: 'Despesa corrente' });
    const b = efeitos({ total: 123, regime: '23% · deduz 100%', tipo: 'Adiantamento', tratamento: 'Despesa corrente', reembolsado: true });
    expect(a.custoNoResultado).toBe(b.custoNoResultado);
    expect(a.reembolsoPendente).toBe(true);
    expect(b.saiDaContaCasota).toBe(true);
  });
  it('IBAN', () => {
    expect(ibanValido('PT50 0002 0123 1234 5678 9015 4')).toBe(true);
    expect(ibanValido('PT50 1234')).toBe(false);
  });
});

describe('projetos: nomes nunca se desligam por um travessão', () => {
  const existentes = [{ nome: 'Videoclipe Maré Alta' }, { nome: 'Documentário Serra', aliases: ['DOC SERRA'] }, { nome: 'Spot Festival Verão' }];
  it('normaliza acentos, maiúsculas, travessões e espaços', () => {
    expect(normalizar('  VIDEOCLIPE  Maré–Alta ')).toBe(normalizar('videoclipe mare alta'));
  });
  it('igual bloqueia, parecido pergunta, diferente passa', () => {
    expect(projetosSemelhantes('videoclipe mare-alta', existentes)[0].tipo).toBe('igual');
    expect(projetosSemelhantes('doc serra', existentes)[0].tipo).toBe('igual');
    expect(projetosSemelhantes('Videoclip Maré Alta', existentes)[0].tipo).toBe('parecido');
    expect(projetosSemelhantes('Concerto Planetas', existentes)).toHaveLength(0);
  });
  it('um projeto criado nas horas pode mudar de nome no orçamento sem perder o ID', () => {
    const todos = [{ id: 'P1', nome: 'Videoclipe Maré Alta' }, { id: 'P9', nome: 'planetas cenario serra' }];
    const r = renomear(todos[1], 'Espetáculo Planetas · Cenário', todos);
    expect(r.ok && r.projeto).toMatchObject({ id: 'P9', nome: 'Espetáculo Planetas · Cenário', aliases: ['planetas cenario serra'] });
    const r2 = renomear(todos[1], 'videoclipe mare-alta', todos);
    expect(r2.ok).toBe(false);
  });
});

describe('banco de horas com ofertas', () => {
  it('semanas negativas compensam-se; pagamentos e ofertas descontam', async () => {
    const { bancoDeHoras } = await import('../src/domain/horas');
    const regs = [
      { pessoa: 'p', data: '2027-01-04', horas: 30 },  // semana 1: −5
      { pessoa: 'p', data: '2027-01-11', horas: 45 },  // semana 2: +10
      { pessoa: 'p', data: '2027-01-18', horas: 50 },  // semana 3: +15
    ];
    const movs = [{ pessoa: 'p', data: '2027-01-20', horas: 4, tipo: 'oferta' as const }, { pessoa: 'p', data: '2027-01-31', horas: 2, tipo: 'pagamento' as const }];
    expect(bancoDeHoras(regs, [], 'p', 2027, '2027-01-12').saldo).toBe(-5);
    expect(bancoDeHoras(regs, movs, 'p', 2027, '2027-02-01').saldo).toBe(-5 + 10 + 15 - 4 - 2);
  });
});

describe('ativos vendidos ou abatidos', () => {
  it('deixam de amortizar depois do mês da venda', async () => {
    const { amortizacaoGestao, acumuladaGestao } = await import('../src/domain/ativos');
    const a = { valor: 3600, vida: 3, inicio: '2027-01-10', abate: '2028-03-20' };
    expect(amortizacaoGestao(a, 2027)).toBeCloseTo(1200, 2);
    expect(amortizacaoGestao(a, 2028)).toBeCloseTo(300, 2);
    expect(amortizacaoGestao(a, 2029)).toBe(0);
    expect(acumuladaGestao(a, 2029)).toBeCloseTo(1500, 2);
  });
});

describe('passagem de dezembro de 2026 e semanas reduzidas', async () => {
  const { bancoDeHoras, fechoMensal, semanasDoMes, metaSemana } = await import('../src/domain/horas');
  const R = { horasSemana: 35, limiteBanco: 21, valorHoraAcimaLimite: 5, valorHoraFimDeSemana: 10, semanasReduzidas: { '2026-02-02': 20, '2026-02-09': 20 } };
  it('semanas de fevereiro de 2026 contam 20 h, as outras 35 h', () => {
    expect(metaSemana('2026-02-02', R)).toBe(20); expect(metaSemana('2026-02-16', R)).toBe(35);
    const regs = [{ pessoa: 'm', data: '2026-02-03', horas: 21.75 }, { pessoa: 'm', data: '2026-02-17', horas: 35 }];
    expect(bancoDeHoras(regs, [], 'm', 2026, '2026-03-02', R).saldo).toBeCloseTo(1.75, 2);
  });
  it('a semana de 28/12/2026 a 3/1/2027 é de dezembro e entra no banco de 2026', () => {
    expect(semanasDoMes('2026-12')).toEqual(['2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28']);
    expect(semanasDoMes('2027-01')).toEqual(['2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25']);
    const regs = ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01'].map((d) => ({ pessoa: 'm', data: d, horas: 8 }));
    const banco = bancoDeHoras(regs, [], 'm', 2026, '2027-01-04', R, '2027-01-04');
    expect(banco.saldo).toBe(5);                       // 40 h − 35 h
    const f = fechoMensal(regs, 'm', '2026-12', banco.saldo, 0, R);
    expect(f.horasMes).toBe(40); expect(f.extraSemanal).toBe(5);
    expect(fechoMensal(regs, 'm', '2027-01', 0, 0, R).horasMes).toBe(0);
  });
  it('o fim de semana de 2–3/1/2027 paga-se no fecho de dezembro', () => {
    const regs = [{ pessoa: 'm', data: '2027-01-02', horas: 4 }];
    expect(fechoMensal(regs, 'm', '2026-12', 0, 0, R).horasFimDeSemana).toBe(4);
  });
});
