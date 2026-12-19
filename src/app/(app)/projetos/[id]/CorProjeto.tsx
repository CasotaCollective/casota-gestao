'use client';
import { useState, useTransition } from 'react';
import { mudarCorProjeto } from '../actions';

const CORES = ['#7C8CF8', '#F59E5B', '#4FC3A1', '#E879A6', '#F2C94C', '#5AB0F0', '#B58CF5', '#8BD45E', '#F07167', '#3FC1C9', '#D4A373', '#FF9F1C', '#6EE7B7', '#C084FC', '#FCA5A5', '#9AA8C2'];

/** Bolinha com a cor do projeto (usada no registo de horas); um clique abre a paleta para a mudar. */
export function CorProjeto({ id, cor }: { id: string; cor: string | null }) {
  const [aberto, setAberto] = useState(false);
  const [atual, setAtual] = useState(cor);
  const [p, start] = useTransition();
  return (
    <span className="cor-proj">
      <button type="button" className="ponto grande" style={{ background: atual ?? 'var(--line)' }} title="Cor do projeto no registo de horas · mudar" onClick={() => setAberto(!aberto)} />
      {aberto && (
        <span className="paleta" role="listbox">
          {CORES.map((c) => <button type="button" key={c} disabled={p} className={`ponto grande ${c === atual ? 'on' : ''}`} style={{ background: c }} title={c}
            onClick={() => start(async () => { const r = await mudarCorProjeto(id, c); if (!r.erro) { setAtual(c); setAberto(false); } })} />)}
        </span>
      )}
    </span>
  );
}
