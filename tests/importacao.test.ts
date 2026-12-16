import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { unaccent } from '@electric-sql/pglite/contrib/unaccent';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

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
    }
    const um = async (sql: string) => Object.values((await db.query<Record<string, unknown>>(sql)).rows[0])[0];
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
  }, 120000);
});
