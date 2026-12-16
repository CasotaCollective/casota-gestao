import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { unaccent } from '@electric-sql/pglite/contrib/unaccent';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { readFileSync } from 'node:fs';

const f = (p: string) => readFileSync(new URL(`../supabase/${p}`, import.meta.url), 'utf8');

describe('dados iniciais (a partir dos Excel de 2026)', () => {
  it('carregam sem erros, sem duplicados, e podem correr duas vezes', async () => {
    const db = await PGlite.create({ extensions: { unaccent, pg_trgm } });
    await db.exec(`create schema extensions; create role anon; create role authenticated; create schema auth; create table auth.users (id uuid primary key, email text);
      create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;`);
    await db.exec(f('migrations/0001_base.sql'));
    await db.exec(f('migrations/0002_acessos.sql'));
    await db.exec(f('migrations/0003_tipo_direitos_casota.sql'));
    await db.exec(f('seed/0100_dados_iniciais.sql'));
    await db.exec(f('seed/0100_dados_iniciais.sql'));
    await db.exec(f('migrations/0004_contas_equipa.sql'));
    const n = async (t: string) => Number((await db.query<{ n: number }>(`select count(*)::int n from ${t}`)).rows[0].n);
    expect(await n('pessoa')).toBe(6);
    expect(await n('projeto')).toBe(76);
    expect(await n('servico_catalogo')).toBe(80);
    expect(await n('projeto_alias')).toBe(40);
    expect(await n('custo_hora')).toBe(7);
    expect(Number((await db.query<{ n: number }>(`select count(*)::int n from pessoa where email like '%@casota.pt'`)).rows[0].n)).toBe(6);
    const adriana = await db.query<{ valor: string }>(`select c.valor from custo_hora c join pessoa p on p.id = c.pessoa_id where p.nome = 'Adriana Valente'`);
    expect(Number(adriana.rows[0].valor)).toBe(16);
    // o alias antigo das horas encontra o projeto certo
    const a = await db.query<{ projeto_id: string }>(`select projeto_id from projeto_alias where texto_norm = public.normalizar('Aftermovie Porta')`);
    expect(a.rows[0].projeto_id).toBe('PROJ-LEGACY-2026-0001');
  }, 30000);
});
