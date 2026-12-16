'use client';
import { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { DOMINIO_EQUIPA } from '@/lib/config';

function traduzir(msg: string) {
  if (/not authorized/i.test(msg)) return 'O Supabase ainda não pode enviar emails para este endereço: falta configurar o envio de emails (SMTP) no Supabase.';
  if (/rate limit/i.test(msg)) return 'Foram pedidos demasiados emails numa hora. Espera um pouco e tenta outra vez.';
  return msg;
}

export default function Entrar() {
  const [email, setEmail] = useState('');
  const [estado, setEstado] = useState<'pronto' | 'a_enviar' | 'enviado'>('pronto');
  const [erro, setErro] = useState('');
  const [erroUrl, setErroUrl] = useState<string | null>(null);
  useEffect(() => { setErroUrl(new URLSearchParams(window.location.search).get('erro')); }, []);

  async function enviar(e: React.FormEvent) {
    e.preventDefault(); setErro('');
    const limpo = email.trim().toLowerCase();
    if (!limpo.endsWith(DOMINIO_EQUIPA)) { setErro(`Usa o teu email ${DOMINIO_EQUIPA}.`); return; }
    setEstado('a_enviar');
    const { error } = await supabaseBrowser().auth.signInWithOtp({
      email: limpo, options: { emailRedirectTo: `${window.location.origin}/auth/callback`, shouldCreateUser: true },
    });
    if (error) { setErro(traduzir(error.message)); setEstado('pronto'); } else setEstado('enviado');
  }

  return (
    <div className="entrar"><div className="card">
      <h1>Casota · Gestão</h1>
      {estado === 'enviado' ? (
        <>
          <p>Enviámos um link de entrada para <b>{email.trim().toLowerCase()}</b>.</p>
          <p className="muted small">Abre o email <b>neste mesmo browser</b> e carrega no link. Se não chegar em 1 minuto, vê o spam.</p>
          <button className="lnk" onClick={() => setEstado('pronto')}>Usar outro email</button>
        </>
      ) : (
        <form className="form" onSubmit={enviar} style={{ marginTop: 12 }}>
          <label>O teu email da Casota
            <input type="email" required autoFocus placeholder={`nome${DOMINIO_EQUIPA}`} value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <button className="btn pri" disabled={estado === 'a_enviar'}>{estado === 'a_enviar' ? 'A enviar…' : 'Enviar link de entrada'}</button>
          {(erro || erroUrl) && <p className="erro small">{erro || 'O link expirou ou já foi usado. Pede um novo.'}</p>}
          <p className="muted small">Sem palavras-passe: recebes um link por email sempre que precisares de entrar.</p>
        </form>
      )}
    </div></div>
  );
}
