// Garante que nenhuma leitura da app junta duas tabelas de forma ambígua.
// Quando uma tabela tem duas ligações à mesma tabela (ex.: registo_horas.pessoa_id e atualizado_por),
// o Supabase recusa «pessoa(nome)» e a leitura falha; é preciso dizer qual: «pessoa!registo_horas_pessoa_id_fkey(nome)».
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const raiz = new URL('..', import.meta.url).pathname;
const sql = readdirSync(join(raiz, 'supabase/migrations')).sort().map((f) => readFileSync(join(raiz, 'supabase/migrations', f), 'utf8')).join('\n');

// ligações: tabela -> tabela referida -> nº de colunas que a referem
const ligacoes = new Map<string, Map<string, number>>();
const soma = (de: string, para: string) => { const m = ligacoes.get(de) ?? new Map(); m.set(para, (m.get(para) ?? 0) + 1); ligacoes.set(de, m); };
for (const m of sql.matchAll(/create table (?:if not exists )?(?:public\.)?(\w+)\s*\(([\s\S]*?)\n\);/g))
  for (const c of m[2].matchAll(/^\s*\w+\s+[\w()]+[^,\n]*?references (?:public\.)?(\w+)/gm)) soma(m[1], c[1]);
for (const m of sql.matchAll(/alter table (?:public\.)?(\w+) add column (?:if not exists )?\w+ [\w()]+[^;\n]*?references (?:public\.)?(\w+)/g)) soma(m[1], m[2]);

function ficheiros(d: string): string[] {
  return readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? ficheiros(p) : /\.tsx?$/.test(f) ? [p] : []; });
}

describe('leituras com ligações', () => {
  it('registo_horas tem duas ligações a pessoa (confirma que o teste lê as migrações)', () => {
    expect(ligacoes.get('registo_horas')?.get('pessoa')).toBe(2);
  });
  it('nenhuma leitura usa uma ligação ambígua', () => {
    const problemas: string[] = [];
    for (const f of ficheiros(join(raiz, 'src'))) {
      const txt = readFileSync(f, 'utf8');
      for (const m of txt.matchAll(/from\('(\w+)'\)\s*\.select\(\s*[`'"]([^`'"]*)[`'"]/g)) {
        const [, tabela, campos] = m;
        for (const e of campos.matchAll(/(?:^|[\s,])(?:\w+:)?(\w+)(!\w+)?\(/g)) {
          const [, alvo, dica] = e;
          if (!dica && (ligacoes.get(tabela)?.get(alvo) ?? 0) > 1) problemas.push(`${f.replace(raiz, '')}: ${tabela} → ${alvo}`);
        }
      }
    }
    expect(problemas).toEqual([]);
  });
});
