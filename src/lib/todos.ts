// O Supabase devolve no máximo 1000 linhas por pedido: vai buscando por páginas até ao fim.
export async function todos<T>(pedido: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = []; const passo = 1000;
  for (let de = 0; ; de += passo) {
    const { data, error } = await pedido(de, de + passo - 1);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if (!data || data.length < passo) return out;
  }
}
