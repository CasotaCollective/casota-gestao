import { NextResponse, type NextRequest } from 'next/server';
import { supabaseServidor } from '@/lib/supabase/server';
import { COOKIE_VER_COMO } from '@/lib/sessao';

/** Liga ou desliga o modo «ver como» (só sócios). /ver-como?pessoa=<id> · /ver-como?sair=1 */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const sb = await supabaseServidor();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) { const e = req.nextUrl.clone(); e.pathname = '/entrar'; e.search = ''; return NextResponse.redirect(e); }
  const { data: eu } = await sb.from('pessoa').select('id, perfil').eq('auth_user_id', user.id).maybeSingle();
  const destino = req.nextUrl.clone(); destino.pathname = url.searchParams.get('sair') ? '/configuracao' : '/'; destino.search = '';
  const res = NextResponse.redirect(destino);
  if (url.searchParams.get('sair') || eu?.perfil !== 'socio') { res.cookies.delete(COOKIE_VER_COMO); return res; }
  const alvo = url.searchParams.get('pessoa');
  if (alvo) res.cookies.set(COOKIE_VER_COMO, alvo, { path: '/', sameSite: 'lax', maxAge: 60 * 60 * 4 });
  return res;
}
