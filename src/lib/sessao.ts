import { cache } from 'react';
import { redirect } from 'next/navigation';
import { supabaseServidor } from './supabase/server';

export type Perfil = 'socio' | 'colaboradora' | 'producao' | 'leitura';
export interface Pessoa { id: string; nome: string; perfil: Perfil; email: string | null }

/** Utilizador ligado + a sua ficha de pessoa (perfil). Redireciona para /entrar se não houver sessão. */
export const sessao = cache(async () => {
  const sb = await supabaseServidor();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/entrar');
  const { data } = await sb.from('pessoa').select('id, nome, perfil, email').eq('auth_user_id', user.id).maybeSingle();
  return { sb, user, pessoa: (data ?? null) as Pessoa | null };
});

export const eSocio = (p: Pessoa | null) => p?.perfil === 'socio';
