/** Arredonda a 2 casas como o Google Sheets (ROUND, meio para cima). */
export const r2 = (x: number): number => Math.round((x + Math.sign(x) * Number.EPSILON) * 100) / 100;
export const soma = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);
