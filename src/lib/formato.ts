export const eur = (x: number) => new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(x);
export const h = (x: number) => `${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 2 }).format(x)} h`;
export const num = (x: unknown) => Number(x ?? 0);
