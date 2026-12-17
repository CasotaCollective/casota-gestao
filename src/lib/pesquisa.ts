// Pesquisa sem acentos nem maiúsculas (igual à função normalizar da base de dados).
export function normalizar(t: string): string {
  return t.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
export const palavras = (t: string) => normalizar(t).split(' ').filter(Boolean).slice(0, 8);

// Partes do texto original onde aparece cada palavra (para realçar), ignorando acentos.
export function realces(texto: string, ps: string[]): { t: string; on: boolean }[] {
  if (!texto || !ps.length) return [{ t: texto, on: false }];
  const norm = [...texto].map((c) => { const n = c.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return n.length === 1 && /[a-z0-9]/.test(n) ? n : n.length > 1 && /^[a-z0-9]/.test(n) ? n[0] : ' '; });
  const chars = [...texto]; const s = norm.join(''); const on = new Array(chars.length).fill(false);
  for (const p of ps) { let i = s.indexOf(p); while (i >= 0) { for (let k = i; k < i + p.length; k++) on[k] = true; i = s.indexOf(p, i + p.length); } }
  const out: { t: string; on: boolean }[] = [];
  chars.forEach((c, i) => { const u = out[out.length - 1]; if (u && u.on === on[i]) u.t += c; else out.push({ t: c, on: on[i] }); });
  return out;
}
