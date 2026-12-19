import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { unaccent } from '@electric-sql/pglite/contrib/unaccent';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const f = (p: string) => readFileSync(new URL(`../supabase/${p}`, import.meta.url), 'utf8');
const temDados = existsSync(new URL('../supabase/importacao/1_horas_2026.sql', import.meta.url));

describe.runIf(temDados)('espaço pessoal, gestor, fechar projeto e números de produção', () => {
  it('cada um vê só o seu; a colaboradora vê horas e gastos de produção mas não valores financeiros', async () => {
    const db = await PGlite.create({ extensions: { unaccent, pg_trgm } });
    await db.exec(`create schema extensions; create role anon; create role authenticated; create schema auth; create table auth.users (id uuid primary key, email text);
      create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;`);
    const migs = readdirSync(new URL('../supabase/migrations', import.meta.url)).sort();
    for (const m of migs.filter((x) => x < '0004')) await db.exec(f(`migrations/${m}`));
    await db.exec(f('seed/0100_dados_iniciais.sql'));
    for (const m of migs.filter((x) => x >= '0004')) await db.exec(f(`migrations/${m}`));
    for (const x of ['1_horas_2026', '2_despesas_2026', '3_orcamentos_ativos_2026', '6_gestao_2026']) await db.exec(f(`importacao/${x}.sql`));
    await db.exec(`update pessoa set auth_user_id = '00000000-0000-0000-0000-00000000000a' where nome = 'Miguel Ferraz';
      update pessoa set auth_user_id = '00000000-0000-0000-0000-00000000000b' where nome = 'Adriana Valente';
      grant usage on schema auth to authenticated; grant usage on schema extensions to authenticated;
      grant select, insert, update, delete on all tables in schema public to authenticated; grant usage on all sequences in schema public to authenticated;
      create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;`);
    const como = async <T = Record<string, unknown>>(quem: 'a' | 'b', sql: string) => {
      await db.exec(`set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000${quem}';`);
      try { if (sql.includes(';')) { await db.exec(sql); return [] as T[]; } return (await db.query<T>(sql)).rows; } finally { await db.exec('reset role; reset request.jwt.claim.sub;'); }
    };
    // espaço pessoal: cada um só vê o seu
    await como('a', `insert into pessoal_tarefa (texto) values ('ligar ao cliente'); insert into pessoal_nota (texto) values ('nota do Miguel')`);
    await como('b', `insert into pessoal_tarefa (texto) values ('comprar fita')`);
    expect((await como('a', `select texto from pessoal_tarefa`)).map((r) => r.texto)).toEqual(['ligar ao cliente']);
    expect((await como('b', `select texto from pessoal_tarefa`)).map((r) => r.texto)).toEqual(['comprar fita']);
    expect(await como('b', `select * from pessoal_nota`)).toHaveLength(0);
    // parâmetros: a colaboradora lê as horas, não o IRC
    const chaves = (await como<{ chave: string }>('b', `select chave from parametro`)).map((r) => r.chave);
    expect(chaves).toContain('horas_semana'); expect(chaves).not.toContain('pagamentos_por_conta'); expect(chaves).not.toContain('irc_geral');
    // números de produção sem venda
    const proj = 'PROJ-2026-0011-INMUSIC-CENARIO';
    const n = (await como<{ r: Record<string, unknown> }>('b', `select public.producao_numeros('${proj}') r`))[0].r;
    expect(n.fonte).toBe('app');
    expect(Object.keys((n.horas_previstas ?? {}) as object).length).toBeGreaterThan(0);
    expect(JSON.stringify(n)).not.toMatch(/venda|preco|margem/);
    expect((n.linhas as unknown[]).length).toBeGreaterThan(0);
    expect(await como('b', `select * from orcamento_versao limit 1`)).toHaveLength(0);
    // lista de projetos da equipa: horas de todos (não só as dela), sem valores de venda
    const res = await como<{ projeto_id: string; horas: string; horas_previstas: string | null; custos_previstos: string | null }>('b', `select * from public.producao_resumo() where projeto_id = '${proj}'`);
    expect(Number(res[0].horas)).toBeGreaterThan(10); expect(Number(res[0].horas_previstas)).toBeGreaterThan(0); expect(Number(res[0].custos_previstos)).toBeGreaterThan(0);
    // fechar projeto: só sócios ou o gestor
    await expect(como('b', `select public.fechar_projeto('${proj}', null)`)).rejects.toThrow(/gestor/);
    await db.exec(`update projeto set gestor_id = (select id from pessoa where nome = 'Adriana Valente') where id = '${proj}'`);
    await como('b', `select public.fechar_projeto('${proj}', 'tudo lançado')`);
    const p = (await db.query<{ estado: string; fechado_em: string | null }>(`select estado, fechado_em from projeto where id = '${proj}'`)).rows[0];
    expect(p.estado).toBe('concluido'); expect(p.fechado_em).not.toBeNull();
    await como('a', `select public.reabrir_projeto('${proj}')`);
    expect((await db.query<{ estado: string }>(`select estado from projeto where id = '${proj}'`)).rows[0].estado).not.toBe('concluido');

    // a Adriana trata das despesas PAÇO, gerais e de projetos (de qualquer pessoa), mas não vê investimentos nem despesas fixas
    const nB = async (sql: string) => Number(Object.values((await como<Record<string, unknown>>('b', sql))[0])[0]);
    expect(await nB(`select count(*) from despesa where projeto_id is null and tipo <> 'suportado_por_socio' and tratamento = 'corrente'`)).toBeGreaterThan(0);
    expect(await nB(`select count(*) from despesa where tratamento = 'investimento'`)).toBe(0);
    expect(await nB(`select count(*) from despesa where tipo = 'suportado_por_socio'`)).toBeGreaterThan(0);   // vê e lança PAÇO
    expect(await nB(`select count(*) from despesa_fixa`)).toBe(0);
    const geral = String((await db.query<{ id: string }>(`select id from despesa d where projeto_id is null and tipo = 'pago_pela_casota' and tratamento = 'corrente' and not exists (select 1 from ativo a where a.despesa_id = d.id) order by id limit 1`)).rows[0].id);
    const inv = String((await db.query<{ id: string }>(`select id from despesa where tratamento = 'investimento' order by id limit 1`)).rows[0].id);
    await como('b', `update despesa set descricao = 'corrigida pela Adriana' where id = '${geral}'; update despesa set descricao = 'x' where id = '${inv}';`);
    expect((await db.query<{ descricao: string }>(`select descricao from despesa where id in ('${geral}', '${inv}') order by id = '${geral}' desc`)).rows.map((r) => r.descricao)[0]).toBe('corrigida pela Adriana');
    expect((await db.query<{ descricao: string }>(`select descricao from despesa where id = '${inv}'`)).rows[0].descricao).not.toBe('x');
    await como('b', `delete from despesa where id = '${geral}'; delete from despesa where id = '${inv}';`);
    expect(Number((await db.query<{ c: number }>(`select count(*)::int c from despesa where id in ('${geral}', '${inv}')`)).rows[0].c)).toBe(1);
    expect(Number((await db.query<{ c: number }>(`select count(*)::int c from registo_apagado where chave = '${geral}'`)).rows[0].c)).toBe(1);
  });
});
