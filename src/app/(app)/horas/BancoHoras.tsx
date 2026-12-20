'use client';
import { lerHoras } from '@/lib/lerHoras';
import { useState, useTransition } from 'react';
import { EscolherProjeto, type Escolha, type OpcaoProjeto } from '@/components/EscolherProjeto';
import { EscolherData } from '@/components/EscolherData';
import { Campo } from '@/components/Campo';
import { oferecerHoras, pagarHoras, apagarMovimento } from './actions';

export interface Movimento { tipo: 'oferta' | 'pagamento' | 'acerto'; id: number; data: string; horas: number; texto: string }
const hh = (x: number) => `${String(Math.round(x * 100) / 100).replace('.', ',')} h`;
const dt = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;

export function BancoHoras({ ano, saldo, semanas, nSemanas, movimentos, socio, pessoaId, pessoaNome, projetos, hoje, limite, valorHora }: {
  ano: number; saldo: number; semanas: number; nSemanas: number; movimentos: Movimento[]; socio: boolean; pessoaId: string; pessoaNome: string;
  projetos: OpcaoProjeto[]; hoje: string; limite: number; valorHora: number;
}) {
  const [aberto, setAberto] = useState<'' | 'detalhe' | 'oferta' | 'pagamento'>('');
  const [proj, setProj] = useState<Escolha>(null);
  const [horas, setHoras] = useState('');
  const [texto, setTexto] = useState('');
  const [data, setData] = useState(hoje);
  const [erro, setErro] = useState('');
  const [p, start] = useTransition();
  const pagas = movimentos.filter((m) => m.tipo !== 'oferta').reduce((a, m) => a + m.horas, 0);
  const oferecidas = movimentos.filter((m) => m.tipo === 'oferta').reduce((a, m) => a + m.horas, 0);
  const acima = Math.max(0, saldo - limite);
  const n = (s: string) => lerHoras(s);
  const limpar = () => { setHoras(''); setTexto(''); setProj(null); setErro(''); setAberto('detalhe'); };

  const guardar = () => start(async () => {
    const r = aberto === 'oferta'
      ? await oferecerHoras({ pessoaId, projetoId: proj?.id ?? '', horas: n(horas), motivo: texto, data })
      : await pagarHoras({ pessoaId, horas: n(horas), data, nota: texto, valorHora });
    if (r.erro) setErro(r.erro); else limpar();
  });

  return (
    <div className="card stat">
      <span className="muted small">Banco de horas {ano}</span>
      <b className={`n ${saldo > limite ? 'alerta' : saldo < 0 ? 'erro' : ''}`}>{saldo > 0 ? '+' : ''}{hh(saldo)}</b>
      <span className="small muted">
        {nSemanas} semanas fechadas{socio ? <> ({semanas > 0 ? '+' : ''}{hh(semanas)}){pagas ? ` · pagas −${hh(pagas)}` : ''}{oferecidas ? ` · oferecidas −${hh(oferecidas)}` : ''}</> : null}
        {saldo > limite ? ` · ${hh(acima)} acima das ${limite} h` : ''}
      </span>
      <div style={{ display: 'flex', gap: 10, marginTop: 6, flexWrap: 'wrap' }}>
        {socio && <button className="lnk small" onClick={() => setAberto(aberto === 'detalhe' ? '' : 'detalhe')}>{aberto === 'detalhe' ? 'Esconder movimentos' : `Movimentos (${movimentos.length})`}</button>}
        {socio && <button className="lnk small" onClick={() => { setErro(''); setAberto('oferta'); }}>Oferecer horas a um projeto</button>}
        {socio && <button className="lnk small" onClick={() => { setErro(''); setHoras(acima ? String(acima).replace('.', ',') : ''); setAberto('pagamento'); }}>Pagar horas</button>}
      </div>

      {aberto === 'detalhe' && (
        <div style={{ marginTop: 8 }}>
          {!movimentos.length && <p className="small muted" style={{ margin: 0 }}>Sem pagamentos nem ofertas este ano.</p>}
          {movimentos.map((m) => (
            <div key={`${m.tipo}${m.id}`} className="small" style={{ display: 'flex', gap: 8, padding: '4px 0', borderTop: '1px dashed var(--line)' }}>
              <span className="muted n">{dt(m.data)}</span>
              <span style={{ flex: 1 }}>{m.tipo === 'oferta' ? 'Oferta' : m.tipo === 'acerto' ? 'Acerto' : 'Pagamento'} · {m.texto}</span>
              <span className="n">−{hh(m.horas)}</span>
              {socio && <button className="lnk erro small" title="Apagar" onClick={() => { if (confirm('Apagar este movimento do banco de horas?')) start(async () => { await apagarMovimento(m.tipo === 'oferta' ? 'oferta' : 'banco', m.id); }); }}>×</button>}
            </div>
          ))}
        </div>
      )}

      {(aberto === 'oferta' || aberto === 'pagamento') && (
        <div className="form" style={{ marginTop: 10, borderTop: '1px solid var(--line)', paddingTop: 10 }}>
          <b className="small" style={{ fontSize: 14 }}>{aberto === 'oferta' ? `Oferta de horas de ${pessoaNome.split(' ')[0]}` : `Pagar horas a ${pessoaNome.split(' ')[0]}`}</b>
          {aberto === 'oferta' && <>
            <p className="small muted" style={{ margin: 0 }}>As horas continuam registadas no projeto (contam para o balanço do projeto), mas descontam no banco de horas de quem as oferece.</p>
            <Campo rotulo="Projeto"><EscolherProjeto projetos={projetos} atividades={[]} comAtividades={false} valor={proj} onChange={setProj} /></Campo>
          </>}
          {aberto === 'pagamento' && <p className="small muted" style={{ margin: 0 }}>Acima das {limite} h no banco, cada hora paga vale {valorHora} €. Este valor não entra no resumo financeiro.</p>}
          <div className="lin">
            <Campo rotulo="Horas" id="bh-horas"><input id="bh-horas" inputMode="decimal" value={horas} onChange={(e) => setHoras(e.target.value)} /></Campo>
            <Campo rotulo="Data"><EscolherData valor={data} onChange={setData} /></Campo>
          </div>
          <Campo rotulo={aberto === 'oferta' ? 'Motivo (opcional)' : 'Nota (opcional)'} id="bh-txt"><input id="bh-txt" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={aberto === 'oferta' ? 'ex.: projeto de investimento da Casota' : 'ex.: fecho de janeiro'} /></Campo>
          {aberto === 'pagamento' && n(horas) > 0 && <span className="small">Valor: <b>{(n(horas) * valorHora).toFixed(2).replace('.', ',')} €</b>{n(horas) > acima ? <span className="alerta"> · mais do que as {hh(acima)} acima do limite</span> : null}</span>}
          {erro && <span className="erro small">{erro}</span>}
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn pri sm" disabled={p} onClick={guardar}>{aberto === 'oferta' ? 'Registar oferta' : 'Registar pagamento'}</button>
            <button className="btn sm" onClick={() => setAberto('')}>Cancelar</button>
          </div>
        </div>
      )}
    </div>
  );
}
