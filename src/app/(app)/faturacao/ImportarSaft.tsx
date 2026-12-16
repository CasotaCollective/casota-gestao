'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { lerSaft, descodificar } from '@/lib/saft';
import { importarSaft } from './actions';

export function ImportarSaft({ ultima }: { ultima: string | null }) {
  const router = useRouter();
  const [estado, setEstado] = useState<{ a?: boolean; ok?: string; erro?: string }>({});
  async function ficheiro(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    setEstado({ a: true });
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))).map((b) => b.toString(16).padStart(2, '0')).join('');
      const saft = lerSaft(descodificar(bytes));
      const r = await importarSaft({ ...saft, ficheiro: f.name, sha256: hash });
      if (r.erro) setEstado({ erro: r.erro });
      else { setEstado({ ok: `${r.novas} faturas novas, ${r.atualizadas} já existentes atualizadas, ${r.recebimentos} recebimentos novos. ${r.por_atribuir ? `${r.por_atribuir} faturas por atribuir a projeto.` : 'Todas atribuídas.'}` }); router.refresh(); }
    } catch (err) { setEstado({ erro: (err as Error).message }); }
  }
  return (
    <div className="card" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', marginBottom: 16 }}>
      <div style={{ flex: 1, minWidth: 260 }}>
        <b>Importar SAF-T do TOConline</b>
        <div className="small muted">No TOConline: exportar o SAF-T (PT) de faturação do ano e carregar aqui o ficheiro .xml. As faturas que já existem não se duplicam e os projetos atribuídos mantêm-se.{ultima ? ` Última importação: ${ultima}.` : ''}</div>
      </div>
      <label className="btn pri" style={{ cursor: 'pointer' }}>{estado.a ? 'A importar…' : 'Escolher ficheiro SAF-T'}
        <input type="file" accept=".xml,text/xml" onChange={ficheiro} hidden disabled={estado.a} /></label>
      {estado.ok && <div className="ok small" style={{ flexBasis: '100%' }}>{estado.ok}</div>}
      {estado.erro && <div className="erro small" style={{ flexBasis: '100%' }}>{estado.erro}</div>}
    </div>
  );
}
