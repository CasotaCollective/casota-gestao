import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { unaccent } from '@electric-sql/pglite/contrib/unaccent';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { lerSaft, descodificar } from '../src/lib/saft';

const f = (p: string) => readFileSync(new URL(`../supabase/${p}`, import.meta.url), 'utf8');
const temDados = existsSync(new URL('../supabase/importacao/1_horas_2026.sql', import.meta.url));
const ler = (n: string, alt: string) => JSON.parse(readFileSync(new URL(existsSync(new URL(`../scripts/importacao/${n}`, import.meta.url)) ? `../scripts/importacao/${n}` : alt, import.meta.url), 'utf8'));
const excel = ler('dados_2026.json', '../scripts/importacao/dados_2026.json');
const orcsExcel = ler('orcamentos_2026.json', './fixtures/orcamentos_2026.json');
const ativosExcel = ler('ativos_2026.json', './fixtures/ativos_2026.json');

describe.runIf(temDados)('importação de 2026 (base igual à de produção: migrações + dados iniciais)', () => {
  it('importa tudo, bate certo com os Excel e pode correr duas vezes', async () => {
    const db = await PGlite.create({ extensions: { unaccent, pg_trgm } });
    await db.exec(`create schema extensions; create role anon; create role authenticated; create schema auth; create table auth.users (id uuid primary key, email text);
      create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;`);
    const migs = readdirSync(new URL('../supabase/migrations', import.meta.url)).sort();
    for (const m of migs.filter((x) => x < '0004')) await db.exec(f(`migrations/${m}`));
    await db.exec(f('seed/0100_dados_iniciais.sql'));
    for (const m of migs.filter((x) => x >= '0004')) await db.exec(f(`migrations/${m}`));
    for (let vez = 0; vez < 2; vez++) {
      await db.exec(f('importacao/1_horas_2026.sql'));
      await db.exec(f('importacao/2_despesas_2026.sql'));
      await db.exec(f('importacao/3_orcamentos_ativos_2026.sql'));
      await db.exec(f('importacao/6_gestao_2026.sql'));
      if (existsSync(new URL('../supabase/importacao/5_despesas_fixas_2026.sql', import.meta.url))) await db.exec(f('importacao/5_despesas_fixas_2026.sql'));
    }
    const um = async (sql: string) => Object.values((await db.query<Record<string, unknown>>(sql)).rows[0])[0];
    expect(Number(await um(`select count(*) from despesa_fixa`))).toBeGreaterThan(30);
    const horasExcel = excel.horas.filter((h: any) => h.horas > 0).reduce((a: number, h: any) => a + h.horas, 0);
    expect(Number(await um(`select sum(horas) from registo_horas where origem = 'migracao_2026'`))).toBeCloseTo(horasExcel, 2);
    const pagas = excel.horas.filter((h: any) => h.horas < 0 && /banco/i.test(h.projeto ?? '')).reduce((a: number, h: any) => a - h.horas, 0);
    expect(Number(await um(`select sum(horas) from movimento_banco`))).toBeCloseTo(pagas, 2);
    expect(Number(await um(`select count(*) from despesa`))).toBe(excel.despesas.length);
    const totalExcel = excel.despesas.reduce((a: number, d: any) => a + Math.round((d.total ?? 0) * 100) / 100, 0);
    expect(Number(await um(`select sum(total) from despesa`))).toBeCloseTo(totalExcel, 2);
    const liqExcel = excel.despesas.reduce((a: number, d: any) => a + Math.round((d.liquido ?? d.total ?? 0) * 100) / 100, 0);   // a base guarda cêntimos
    expect(Number(await um(`select sum(custo_liquido) from despesa`))).toBeCloseTo(liqExcel, 1);   // arredondamentos ao cêntimo
    expect(Number(await um(`select count(*) from despesa where scan_bizdocs = false`))).toBe(0);
    expect(Number(await um(`select count(*) from orcamento_versao`))).toBe(orcsExcel.length);
    expect(Number(await um(`select count(*) from orcamento_versao where estado = 'adjudicado'`))).toBe(new Set(orcsExcel.filter((v: any) => v.ESTADO === 'Adjudicado').map((v: any) => v.ID_ORCAMENTO)).size);   // uma por orçamento
    expect(Number(await um(`select count(*) from ativo`))).toBe(ativosExcel.length);
    // horas por pessoa iguais às do Excel
    const porPessoa = (await db.query<{ nome: string; h: string }>(`select p.nome, sum(r.horas) h from registo_horas r join pessoa p on p.id = r.pessoa_id group by p.nome`)).rows;
    for (const { nome, h } of porPessoa) {
      const e = excel.horas.filter((x: any) => x.pessoa === nome && x.horas > 0).reduce((a: number, x: any) => a + x.horas, 0);
      expect(Number(h), nome).toBeCloseTo(e, 2);
    }
    // faturação: SAF-T importado por um sócio na app e depois o ficheiro 4
    const saft = new URL('./fixtures/saft_2026.xml', import.meta.url);
    if (existsSync(saft) && existsSync(new URL('../supabase/importacao/4_faturacao_2026.sql', import.meta.url))) {
      await db.exec(`update pessoa set auth_user_id = '00000000-0000-0000-0000-00000000000a' where nome = 'Miguel Ferraz'; grant usage on schema auth to authenticated; grant usage on schema extensions to authenticated;
        create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;`);
      const s = lerSaft(descodificar(new Uint8Array(readFileSync(saft))));
      await db.exec(`set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';`);
      await db.query(`select public.importar_saft($1)`, [JSON.stringify({ ...s, ficheiro: 't', sha256: 't' })]);
      await db.exec('reset role;');
      await db.exec(f('importacao/4_faturacao_2026.sql'));
      const res = (await db.query<{ o_que: string; quantos: string }>(`select 'x' o_que, coalesce(string_agg(distinct coalesce(projeto,'?') || ' (' || fatura || ')', ' | '), '—') quantos from (select 1) z left join lateral (select null::text projeto, null::text fatura) y on true`)).rows;
      const porAtribuir = Number(await um(`select count(*) from fatura f where not f.anulada and f.classificacao = 'projeto' and not exists (select 1 from fatura_projeto fp where fp.fatura_id = f.id)`));
      const somaRep = Number(await um(`select sum(valor) from fatura_projeto`)) + Number(await um(`select coalesce(sum(base),0) from fatura where classificacao = 'outro_proveito' and not anulada`));
      const faturado = Number(await um(`select sum(base) from fatura where not anulada`));
      console.log('faturas por atribuir depois do ficheiro 4:', porAtribuir, '| atribuído', somaRep, 'de', faturado, res.length);
      expect(porAtribuir).toBeLessThanOrEqual(2);
    }

    // resumo do exercício de 2026 igual ao 00_RESUMO do Excel de gestão (diferenças explicadas: ver abaixo)
    const { calcExercicio } = await import('../src/domain/exercicio');
    const ds = (await db.query<any>(`select id, data::text, custo_liquido, tipo, tratamento, projeto_id, por_rever, reembolsado_em, anos_amortizacao, categoria, subcategoria, compensa_projeto_id from despesa`)).rows;
    const as = (await db.query<any>(`select a.*, a.inicio::text ini from ativo a`)).rows;
    const r = calcExercicio({ ano: 2026, faturado: 0, outrosProveitos: Number(await um(`select sum(valor) from outro_proveito`)), fixas: 0,
      taxas: { pme: 0.15, geral: 0.19, limitePme: 50000, derrama: 0.015 },
      despesas: ds.map((d) => ({ id: d.id, data: d.data, custo: +d.custo_liquido, tipo: d.tipo, tratamento: d.tratamento, projeto: !!d.projeto_id, porRever: d.por_rever, reembolsado: !!d.reembolsado_em, anos: d.anos_amortizacao, categoria: d.categoria, subcategoria: d.subcategoria, permuta: !!d.compensa_projeto_id })),
      ativos: as.map((a) => ({ id: a.id, descricao: a.descricao, valor: +a.valor, vida: +a.vida_anos, inicio: a.ini, acumuladaAnterior: a.acumulada_toc_inicial == null ? null : +a.acumulada_toc_inicial, socio: a.suportado_por_socio, provisorio: a.provisorio, despesaId: a.despesa_id })) });
    // totais do 00_RESUMO do Excel de gestão (lidos do próprio ficheiro)
    const R: Record<string, number> = ler('gestao_2026.json', './fixtures/gestao_2026.json').resumo;
    const xl = (k: string): number => { const v = Object.entries(R).find(([n]) => n.startsWith(k))?.[1]; if (v === undefined) throw new Error(`Falta «${k}» no 00_RESUMO`); return v; };
    expect(r.outrosProveitos).toBeCloseTo(xl('Outros proveitos'), 1);
    expect(r.gerais).toBeCloseTo(xl('Despesas variáveis gerais'), 1);
    expect(r.projetos - r.adiantamentos.valor).toBeCloseTo(xl('Despesas de projeto'), 0);   // o Excel deixa de fora os adiantamentos por reembolsar; a app conta-os
    expect(r.socios).toBeCloseTo(xl('PAÇO'), 0);
    expect(Math.abs(r.amortizacoes - xl('Amortizações do exercício'))).toBeLessThan(100);   // diferenças de arredondamento e compras ainda sem ativo
    expect(r.porRever.n).toBe(0);
    expect(r.permutas.valor).toBeCloseTo(4262.70, 2);          // cachet da Jenna trocado pelo videoclipe: fora do exercício (como no Excel)
    const subc = r.porCategoria.find((c) => c.nome === 'Subcontratações')!;
    expect(subc.total).toBeGreaterThan(0);
    expect(subc.subs.map((x) => x.nome)).toEqual(expect.arrayContaining(['Atores / Elenco', 'Equipa técnica', 'Outras subcontratações']));
    expect(r.porCategoria.filter((c) => c.nome.toLowerCase() === 'alugueres')).toHaveLength(1);   // «alugueres» junta-se a «Alugueres»
    expect(Number(await um(`select em_especie from resumo_projetos('PROJ-LEGACY-2026-0069')`))).toBeCloseTo(4262.70, 2);
    expect(Number(await um(`select count(*) from despesa_fixa where taxa_ss_fim = '2031-06-30'`))).toBeGreaterThan(0);
    expect(Number(await um(`select custo_horas from resumo_projetos('PROJ-LEGACY-2026-0001')`))).toBeCloseTo(1950, 2);   // A PORTA - AFTERMOVIE no 01_PROJETOS
    expect(Number(await um(`select count(*) from projeto_previsto`))).toBeGreaterThan(70);
  }, 120000);
});
