'use client';
import { useState, useTransition } from 'react';
import { EscolherProjeto, type Escolha, type OpcaoAtividade, type OpcaoProjeto } from '@/components/EscolherProjeto';
import { Campo } from '@/components/Campo';
import { EscolherData } from '@/components/EscolherData';
import { registarHoras, criarProjeto, criarAtividade } from './actions';
import { lerHoras, mostrarHoras } from '@/lib/lerHoras';

const FASES = ['Pré-produção', 'Produção', 'Pós-produção'];
const SOMAR: [number, string][] = [[0.25, '+¼ h'], [0.5, '+½ h'], [1, '+1 h'], [2, '+2 h'], [4, '+4 h']];

export function RegistoForm({ dataInicial, projetos, atividades, pessoaId, pessoaNome }: { dataInicial: string; projetos: OpcaoProjeto[]; atividades: OpcaoAtividade[]; pessoaId?: string; pessoaNome?: string }) {
  const [data, setData] = useState(dataInicial);
  const [escolha, setEscolha] = useState<Escolha>(null);
  const [fase, setFase] = useState('Produção');
  const [horas, setHoras] = useState('');
  const [tarefa, setTarefa] = useState('');
  const [msg, setMsg] = useState<{ ok?: string; erro?: string }>({});
  const [pendente, start] = useTransition();
  const valor = lerHoras(horas);
  const somar = (x: number) => { const atual = lerHoras(horas); setHoras(String(Math.round(((Number.isFinite(atual) ? atual : 0) + x) * 100) / 100).replace('.', ',')); };

  function submeter(e: React.FormEvent) {
    e.preventDefault(); setMsg({});
    if (!escolha) { setMsg({ erro: 'Escolhe um projeto ou uma atividade interna.' }); return; }
    if (!(valor > 0)) { setMsg({ erro: 'Não percebi as horas. Escreve, por exemplo, 1,75 ou 1:45.' }); return; }
    start(async () => {
      const r = await registarHoras({
        data, horas: valor, tarefa, pessoaId: pessoaId ?? null, fase: escolha.tipo === 'projeto' ? fase : null,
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
      <Campo rotulo="Horas" id="rh-horas"><input id="rh-horas" inputMode="decimal" placeholder="escreve, ex.: 1,75 ou 1:45" value={horas} onChange={(e) => setHoras(e.target.value)} required /></Campo>
      <div className="chips" style={{ marginTop: -6, alignItems: 'center' }}>
        {SOMAR.map(([x, t]) => <button type="button" key={x} className="chip" onClick={() => somar(x)}>{t}</button>)}
        {horas && <button type="button" className="chip" onClick={() => setHoras('')}>Limpar</button>}
        {horas && <span className={`small ${valor > 0 ? 'muted' : 'erro'}`}>{valor > 0 ? `= ${mostrarHoras(valor)}` : 'não percebi; ex.: 1,75 ou 1:45'}</span>}
      </div>
      <Campo rotulo="O que fizeste" id="rh-tarefa"><textarea id="rh-tarefa" rows={4} placeholder="ex.: montagem da primeira versão, revisão com o cliente…" value={tarefa} onChange={(e) => setTarefa(e.target.value)} /></Campo>
      <button className="btn pri" disabled={pendente}>{pendente ? 'A guardar…' : 'Guardar'}</button>
      {msg.ok && <p className="ok small" style={{ margin: 0 }}>{msg.ok}</p>}
      {msg.erro && <p className="erro small" style={{ margin: 0 }}>{msg.erro}</p>}
      <p className="muted small" style={{ margin: 0 }}>Se já tiveres um bloco desse projeto e fase no mesmo dia, as horas somam-se a esse bloco.</p>
    </form>
  );
}
