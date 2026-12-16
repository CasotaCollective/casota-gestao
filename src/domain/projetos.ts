/** Normaliza nomes: sem acentos, maiúsculas, travessões ou espaços a mais. «Maré-Alta» = «mare alta». */
export const normalizar = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function levenshtein(a: string, b: string) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur.push(Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
    prev = cur;
  }
  return prev[b.length];
}

export type Semelhanca = 'igual' | 'parecido';
/** Devolve projetos existentes iguais (bloqueia) ou parecidos (pergunta) a um nome novo. */
export function projetosSemelhantes<T extends { nome: string; aliases?: string[] }>(nome: string, existentes: T[]): { projeto: T; tipo: Semelhanca }[] {
  const n = normalizar(nome);
  const out: { projeto: T; tipo: Semelhanca }[] = [];
  for (const p of existentes) {
    const nomes = [p.nome, ...(p.aliases ?? [])].map(normalizar);
    if (nomes.includes(n)) { out.push({ projeto: p, tipo: 'igual' }); continue; }
    const parecido = nomes.some(m => (n.length > 3 && (m.includes(n) || n.includes(m))) || 1 - levenshtein(m, n) / Math.max(m.length, n.length, 1) >= 0.8);
    if (parecido) out.push({ projeto: p, tipo: 'parecido' });
  }
  return out.sort((a, b) => (a.tipo === b.tipo ? 0 : a.tipo === 'igual' ? -1 : 1));
}
