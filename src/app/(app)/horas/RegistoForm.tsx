'use client';
import { useState, useTransition } from 'react';
import { EscolherProjeto, type Escolha, type OpcaoAtividade, type OpcaoProjeto } from '@/components/EscolherProjeto';
import { Campo } from '@/components/Campo';
import { EscolherData } from '@/components/EscolherData';
import { registarHoras, criarProjeto, criarAtividade } from './actions';

const FASES = ['Pré-produção', 'Produção', 'Pós-produção'];
const RAPIDAS = [0.25, 0.5, 1, 2, 4, 7];

export function RegistoForm({ dataInicial, projetos, atividades, pessoaId, pessoaNome }: { dataInicial: string; projetos: OpcaoProjeto[]; atividades: OpcaoAtividade[]; pessoaId?: string; pessoaNome?: string }) {
  const [data, setData] = useState(dataInicial);
  const [escolha, setEscolha] = useState<Escolha>(null);
  const [fase, setFase] = useState('Produção');
  const [horas, setHoras] = useState('');
  const [tarefa, setTarefa] = useState('');
  const [msg, setMsg] = useState<{ ok?: string; erro?: string }>({});
  const [pendente, start] = useTransition();

  function submeter(e: React.FormEvent) {
    e.preventDefault(); setMsg({});
    if (!escolha) { setMsg({ erro: 'Escolhe um projeto ou uma atividade interna.' }); return; }
    start(async () => {
      const r = await registarHoras({
        data, horas: Number(String(horas).replace(',', '.')), tarefa, pessoaId: pessoaId ?? null, fase: escolha.tipo === 'projeto' ? fase : null,
        projetoId: escolha.tipo === 'projeto' ? escolha.id : null, atividadeId: escolha.tipo === 'atividade' ? escolha.id : null,
      });
      setMsg(r);
      if (r.ok) { setHoras(''); setTarefa(''); }
    });
  }

  return (
    <form className="form" onSubmit={submeter}>
      <h2>{pessoaNome ? `Registar horas de ${pessoaNome.split(' ')[0]}` : 'Registar horas'}</h2>
      {pessoaNome && <p className="small alerta" style={{ margin: 0 }}>Estás a registar em nome de {pessoaNome}. Fica guardado que foste tu.</p>}
      <Campo rotulo="Dia" id="rh-dia"><EscolherData id="rh-dia" valor={data} onChange={setData} /></Campo>
      <Campo rotulo="Projeto ou atividade">
        <EscolherProjeto projetos={projetos} atividades={atividades} valor={escolha} onChange={setEscolha} criar={criarProjeto} criarInterno={criarAtividade} />
      </Campo>
      {escolha?.tipo === 'projeto' && (
        <div><div className="small muted" style={{ marginBottom: 4 }}>Fase</div>
          <div className="chips">{FASES.map((f) => <button type="button" key={f} className={`chip ${fase === f ? 'on' : ''}`} onClick={() => setFase(f)}>{f}</button>)}</div>
        </div>
      )}
      <Campo rotulo="Horas" id="rh-horas"><input id="rh-horas" inputMode="decimal" placeholder="ex.: 2,5" value={horas} onChange={(e) => setHoras(e.target.value)} required /></Campo>
      <div className="chips" style={{ marginTop: -6 }}>{RAPIDAS.map((x) => <button type="button" key={x} className="chip" onClick={() => setHoras(String(x).replace('.', ','))}>{String(x).replace('.', ',')} h</button>)}</div>
      <Campo rotulo="O que fizeste" id="rh-tarefa"><textarea id="rh-tarefa" rows={4} placeholder="ex.: montagem da primeira versão, revisão com o cliente…" value={tarefa} onChange={(e) => setTarefa(e.target.value)} /></Campo>
      <button className="btn pri" disabled={pendente}>{pendente ? 'A guardar…' : 'Guardar'}</button>
      {msg.ok && <p className="ok small" style={{ margin: 0 }}>{msg.ok}</p>}
      {msg.erro && <p className="erro small" style={{ margin: 0 }}>{msg.erro}</p>}
      <p className="muted small" style={{ margin: 0 }}>Se já tiveres um bloco desse projeto e fase no mesmo dia, as horas somam-se a esse bloco.</p>
    </form>
  );
}
