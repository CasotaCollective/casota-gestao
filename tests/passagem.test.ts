import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { unaccent } from '@electric-sql/pglite/contrib/unaccent';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const f = (p: string) => readFileSync(new URL(`../supabase/${p}`, import.meta.url), 'utf8');
const temDados = existsSync(new URL('../supabase/importacao/1_horas_2026.sql', import.meta.url));
const IMPORTS = ['1_horas_2026', '2_despesas_2026', '3_orcamentos_ativos_2026', '5_despesas_fixas_2026', '6_gestao_2026'];

describe.runIf(temDados)('passagem para a app: as reimportações nunca apagam o que foi feito na app', () => {
  it('mantém horas, despesas, ativos, fixas, outros proveitos e orçamentos mexidos na app', async () => {
    const db = await PGlite.create({ extensions: { unaccent, pg_trgm } });
    await db.exec(`create schema extensions; create role anon; create role authenticated; create schema auth; create table auth.users (id uuid primary key, email text);
      create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;`);
    const migs = readdirSync(new URL('../supabase/migrations', import.meta.url)).sort();
    for (const m of migs.filter((x) => x < '0004')) await db.exec(f(`migrations/${m}`));
    await db.exec(f('seed/0100_dados_iniciais.sql'));
    for (const m of migs.filter((x) => x >= '0004')) await db.exec(f(`migrations/${m}`));
    for (const x of IMPORTS) await db.exec(f(`importacao/${x}.sql`));
    const um = async (sql: string) => Object.values((await db.query<Record<string, unknown>>(sql)).rows[0] ?? { x: null })[0];

    // um sócio entra na app e trabalha
    await db.exec(`update pessoa set auth_user_id = '00000000-0000-0000-0000-00000000000a' where nome = 'Miguel Ferraz'; grant usage on schema auth to authenticated; grant usage on schema extensions to authenticated;
      create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;`);
    const comoMiguel = async (sql: string) => { await db.exec(`set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';`); try { await db.exec(sql); } finally { await db.exec('reset role; reset request.jwt.claim.sub;'); } };
    const despesa = String(await um(`select id from despesa where id like 'MIG-%' and tratamento = 'corrente' and not por_rever order by id limit 1`));
    const ativo = String(await um(`select id from ativo where provisorio order by id limit 1`));
    const fixa = String(await um(`select id from despesa_fixa where origem = 'migracao_2026' and grupo = 'estrutura' order by id limit 1`));
    const blocoExcel = (await db.query<any>(`select id, horas from registo_horas where origem = 'migracao_2026' and data < '2026-12-01' order by id limit 1`)).rows[0];
    const proj = String(await um(`select id from projeto where estado <> 'cancelado' order by id limit 1`));
    const apagada = String(await um(`select id from despesa d where id like 'MIG-%' and id <> '${despesa}' and not exists (select 1 from ativo a where a.despesa_id = d.id) order by id desc limit 1`));
    const blocoApagado = (await db.query<any>(`select id, pessoa_id, data::text, projeto_id, atividade_id from registo_horas where origem = 'migracao_2026' and data < '2026-12-01' and id <> ${blocoExcel.id} order by id desc limit 1`)).rows[0];
    await db.exec(`delete from registo_horas where id = -1`);   // apagar fora da app (SQL Editor) não fica registado
    expect(Number(await um(`select count(*) from registo_apagado`))).toBe(0);
    // passar a custo direto um ativo do Excel ligado a uma despesa: a ficha sai e não volta na importação
    const custo = (await db.query<any>(`select a.id, a.despesa_id from ativo a join despesa d on d.id = a.despesa_id where a.criado_por is null and a.editado_na_app is null order by a.id limit 1`)).rows[0];
    await comoMiguel(`update despesa set tratamento = 'corrente', anos_amortizacao = null where id = '${custo.despesa_id}';
      delete from amortizacao_confirmada where ativo_id = '${custo.id}'; delete from ativo where id = '${custo.id}';
      insert into despesa (data, descricao, total, custo_liquido, regime_iva, categoria, tratamento, tipo, projeto_id, scan_bizdocs, observacoes)
        values ('2026-12-17', 'Baterias Hawk-woods e blackmagic', 459, 459, 'Misto / manual', 'Equipamento', 'corrente', 'pago_pela_casota', null, false, 'Passado a custo direto a partir do ativo GEST-20261218-181528-D84ACDED');
      delete from ativo where id = 'GEST-20261218-181528-D84ACDED';`);
    expect(Number(await um(`select count(*) from ativo where id = 'GEST-20261218-181528-D84ACDED'`))).toBe(0);
    await comoMiguel(`
      update despesa set descricao = 'corrigida na app', categoria = 'Outros' where id = '${despesa}';
      update ativo set provisorio = false, notas = 'confirmado na app' where id = '${ativo}';
      update despesa_fixa set valor = 999 where id = ${fixa};
      update registo_horas set horas = horas + 1 where id = ${blocoExcel.id};
      select public.registar_horas('2026-12-22'::date, 3::numeric, '${proj}', null, 'Produção', 'na app', null);
      insert into despesa (id, data, descricao, total, regime_iva, custo_liquido, categoria, tratamento, tipo, scan_bizdocs)
        values ('D-2026-9001', '2026-12-22', 'despesa nova na app', 10, 'Sem IVA / Isento', 10, 'Outros', 'corrente', 'pago_pela_casota', true);
      delete from despesa where id = '${apagada}';
      delete from registo_horas where id = ${blocoApagado.id};`);
    expect(Number(await um(`select count(*) from registo_apagado`))).toBe(4);   // despesa, bloco de horas e os dois ativos passados a custo
    expect(await um(`select editado_na_app is not null from despesa where id = '${despesa}'`)).toBe(true);

    // reimportação (como em janeiro)
    for (const x of IMPORTS) await db.exec(f(`importacao/${x}.sql`));

    expect(await um(`select descricao from despesa where id = '${despesa}'`)).toBe('corrigida na app');
    expect(await um(`select count(*)::int from despesa where id = '${despesa}'`)).toBe(1);
    expect(await um(`select notas from ativo where id = '${ativo}'`)).toBe('confirmado na app');
    expect(await um(`select provisorio from ativo where id = '${ativo}'`)).toBe(false);
    expect(Number(await um(`select valor from despesa_fixa where id = ${fixa}`))).toBe(999);
    expect(Number(await um(`select horas from registo_horas where id = ${blocoExcel.id}`))).toBeCloseTo(Number(blocoExcel.horas) + 1, 2);
    expect(Number(await um(`select count(*) from registo_horas where tarefa = 'na app' and data = '2026-12-22'`))).toBe(1);
    expect(Number(await um(`select count(*) from despesa where id = 'D-2026-9001'`))).toBe(1);
    expect(Number(await um(`select count(*) from ativo where id = '${custo.id}'`))).toBe(0);
    expect(Number(await um(`select count(*) from ativo where id = 'GEST-20261218-181528-D84ACDED'`))).toBe(0);
    expect(Number(await um(`select count(*) from despesa where descricao = 'Baterias Hawk-woods e blackmagic' and tratamento = 'corrente'`))).toBe(1);
    expect(String(await um(`select tratamento from despesa where id = '${custo.despesa_id}'`))).toBe('corrente');
    // o que foi apagado na app não volta
    expect(Number(await um(`select count(*) from despesa where id = '${apagada}'`))).toBe(0);
    expect(Number(await um(`select count(*) from registo_horas where pessoa_id = '${blocoApagado.pessoa_id}' and data = '${blocoApagado.data}'
      and projeto_id is not distinct from ${blocoApagado.projeto_id ? `'${blocoApagado.projeto_id}'` : 'null'} and atividade_id is not distinct from ${blocoApagado.atividade_id ? `'${blocoApagado.atividade_id}'` : 'null'}`))).toBe(0);
    // e não duplicou nada do Excel
    expect(Number(await um(`select count(*) from despesa_fixa where origem = 'migracao_2026'`))).toBe(Number(await um(`select count(distinct (grupo, categoria, descricao, inicio)) from despesa_fixa where origem = 'migracao_2026'`)));
    expect(Number(await um(`select count(*) from (select pessoa_id, data, coalesce(projeto_id, atividade_id), coalesce(fase, '-') from registo_horas group by 1, 2, 3, 4 having count(*) > 1) x`))).toBe(0);

    // semanas reduzidas, cores e projetos juntos
    expect(await um(`select valor->>'2026-02-02' from parametro where exercicio = 2026 and chave = 'semanas_reduzidas'`)).toBe('20');
    expect(Number(await um(`select count(*) from projeto where cor is null`))).toBe(0);
    await db.exec(`insert into projeto (id, nome, exercicio_origem) values ('PROJ-TESTE-COR', 'Projeto teste cor', 2027)`);
    expect(await um(`select cor from projeto where id = 'PROJ-TESTE-COR'`)).toMatch(/^#[0-9A-F]{6}$/);
    expect(Number(await um(`select count(*) from registo_horas where projeto_id in ('PROJ-LEGACY-2026-0032', 'PROJ-LEGACY-2026-0026')`))).toBe(0);
    expect(Number(await um(`select sum(horas) from registo_horas where projeto_id = 'PROJ-LEGACY-2026-0029'`))).toBeGreaterThan(400);
    expect(await um(`select projeto_id from projeto_alias where texto_norm = public.normalizar('FBAC+SALVADOR')`)).toBe('PROJ-LEGACY-2026-0029');
  });
});
