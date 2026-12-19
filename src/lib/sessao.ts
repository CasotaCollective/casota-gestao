import { cache } from 'react';
import { redirect } from 'next/navigation';
import { cookies, headers } from 'next/headers';
import { supabaseServidor } from './supabase/server';

export type Perfil = 'socio' | 'colaboradora' | 'producao' | 'leitura';
export interface Pessoa { id: string; nome: string; perfil: Perfil; email: string | null }
export const COOKIE_VER_COMO = 'ver_como';

/** Utilizador ligado + a sua ficha de pessoa (perfil). Redireciona para /entrar se não houver sessão.
 *  «Ver como»: um sócio pode ver a app como outra pessoa (cookie ver_como). Só ver: nada se pode alterar nesse modo. */
export const sessao = cache(async () => {
  const sb = await supabaseServidor();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/entrar');
  const { data } = await sb.from('pessoa').select('id, nome, perfil, email').eq('auth_user_id', user.id).maybeSingle();
  const real = (data ?? null) as Pessoa | null;
  const alvoId = (await cookies()).get(COOKIE_VER_COMO)?.value;
  if (real?.perfil === 'socio' && alvoId && alvoId !== real.id) {
    const { data: alvo } = await sb.from('pessoa').select('id, nome, perfil, email').eq('id', alvoId).maybeSingle();
    if (alvo) {
      if ((await headers()).get('next-action')) throw new Error(`Estás a ver a app como ${alvo.nome}: neste modo só se alteram as horas. Volta à tua conta no aviso do topo.`);
      return { sb, user, pessoa: alvo as Pessoa, real, verComo: true as const };
    }
  }
  return { sb, user, pessoa: real, real, verComo: false as const };
});

/** A sessão da própria conta, ignorando o «ver como». Só para as ações das horas: no modo «ver como» um sócio pode corrigir as horas da pessoa que está a ver. */
export const sessaoReal = cache(async () => {
  const sb = await supabaseServidor();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/entrar');
  const { data } = await sb.from('pessoa').select('id, nome, perfil, email').eq('auth_user_id', user.id).maybeSingle();
  return { sb, user, pessoa: (data ?? null) as Pessoa | null };
});

export const eSocio = (p: Pessoa | null) => p?.perfil === 'socio';
