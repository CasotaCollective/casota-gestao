// Despesas fixas e pessoal: em que meses cada linha acontece e quanto custa por mês.
export type Periodicidade = 'mensal' | 'trimestral' | 'semestral' | 'anual' | 'unico';
export interface LinhaFixa {
  id?: number; grupo: 'estrutura' | 'pessoal'; categoria: string; descricao: string; periodicidade: Periodicidade;
  valor: number; nPessoas: number; inicio: string; fim: string | null; sujeitoSS: boolean;
  /** Taxa própria de Segurança Social patronal (ex.: redução de 50% no primeiro emprego); vazio = taxa geral. */
  taxaSS?: number | null;
  /** Último dia em que vale a taxa própria (ex.: fim da redução de 5 anos); a partir do mês seguinte aplica-se a taxa geral. */
  taxaSSFim?: string | null;
}

/** Taxa de Segurança Social de uma linha num mês (1–12) do ano. */
export function taxaNoMes(l: Pick<LinhaFixa, 'taxaSS' | 'taxaSSFim'>, ano: number, mes: number, geral: number): number {
  if (l.taxaSS == null) return geral;
  if (l.taxaSSFim && `${ano}-${String(mes).padStart(2, '0')}-01` > l.taxaSSFim) return geral;
  return l.taxaSS;
}

/** Meses (arredondados) que faltam até uma data, a partir de «hoje». */
export function mesesAte(hoje: string, data: string): number {
  const [a, m, d] = hoje.split('-').map(Number), [b, n, e] = data.split('-').map(Number);
  return (b - a) * 12 + (n - m) + (e >= d ? 0 : -1);
}
const PASSO: Record<Periodicidade, number> = { mensal: 1, trimestral: 3, semestral: 6, anual: 12, unico: 0 };

/** Datas em que a linha acontece num ano: a partir do dia de início, de «passo» em «passo» meses, até ao fim (inclusive). */
export function ocorrencias(l: Pick<LinhaFixa, 'periodicidade' | 'inicio' | 'fim'>, ano: number): string[] {
  const [a0, m0, d0] = l.inicio.split('-').map(Number);
  const passo = PASSO[l.periodicidade]; const out: string[] = [];
  for (let k = 0; ; k++) {
    const mesAbs = (a0 * 12 + (m0 - 1)) + k * passo;
    const a = Math.floor(mesAbs / 12), m = mesAbs % 12;
    if (a > ano) break;
    const ultimo = new Date(Date.UTC(a, m + 1, 0)).getUTCDate();
    const data = `${a}-${String(m + 1).padStart(2, '0')}-${String(Math.min(d0, ultimo)).padStart(2, '0')}`;
    if (l.fim && data > l.fim) break;
    if (a === ano) out.push(data);
    if (passo === 0) break;
  }
  return out;
}

/** Custo de uma linha em cada mês do ano (12 valores); «reais» (mês 1–12 → valor) substituem o previsto desse mês. */
export function porMes(l: LinhaFixa, ano: number, reais: Record<number, number> = {}): number[] {
  const v = Array(12).fill(0) as number[];
  for (const d of ocorrencias(l, ano)) v[Number(d.slice(5, 7)) - 1] += l.valor * l.nPessoas;
  for (const [m, x] of Object.entries(reais)) v[Number(m) - 1] = x;
  return v.map((x) => Math.round(x * 100) / 100);
}

/** Resumo do ano por categoria (pessoal com a Segurança Social patronal sobre as rubricas sujeitas). */
export function resumoFixas(linhas: (LinhaFixa & { reais?: Record<number, number> })[], ano: number, taxaSS: number) {
  const cat = new Map<string, number[]>();
  const somar = (k: string, v: number[]) => { const c = cat.get(k) ?? Array(12).fill(0); cat.set(k, c.map((x, i) => x + v[i])); };
  for (const l of linhas) {
    const v = porMes(l, ano, l.reais);
    const chave = l.grupo === 'pessoal' ? `Pessoal - ${l.categoria}` : l.categoria;
    somar(chave, l.grupo === 'pessoal' && l.sujeitoSS ? v.map((x, i) => x * (1 + taxaNoMes(l, ano, i + 1, taxaSS))) : v);
  }
  const r2 = (x: number) => Math.round(x * 100) / 100;
  const categorias = [...cat.entries()].map(([nome, meses]) => ({ nome, meses: meses.map(r2), total: r2(meses.reduce((a, x) => a + x, 0)) }));
  const meses = Array.from({ length: 12 }, (_, i) => r2(categorias.reduce((a, c) => a + c.meses[i], 0)));
  return { categorias, meses, total: r2(meses.reduce((a, x) => a + x, 0)) };
}
