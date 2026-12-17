import Link from 'next/link';
import { sessao } from '@/lib/sessao';
import { hojeLisboa } from '@/lib/datas';
import { ESTADOS_CAND, corDe, pesquisaMapa } from '@/lib/producao';
import { curta } from '@/lib/datas';
import { VerPDF } from './VerPDF';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const porExtenso = (iso: string) => `${Number(iso.slice(8, 10))} de ${MESES[Number(iso.slice(5, 7)) - 1]} de ${iso.slice(0, 4)}`;
const mesAno = (iso: string) => `${MESES[Number(iso.slice(5, 7)) - 1]} de ${iso.slice(0, 4)}`;
const eur = (x: number) => new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(x);
const curtoNome = (n: string) => n.replace(/^PROJ-[\w-]+$/, n).split(' - ')[0];

export default async function DocProducao({ params }: { params: Promise<{ id: string; doc: string }> }) {
  const { id: idEnc, doc } = await params;
  const id = decodeURIComponent(idEnc);
  const { sb, pessoa } = await sessao();
  if (!pessoa || !['socio', 'colaboradora', 'producao'].includes(pessoa.perfil)) return <div className="card"><p className="muted">Sem acesso à produção.</p></div>;
  const { data: p } = await sb.from('projeto').select('id, nome').eq('id', id).maybeSingle();
  if (!p) return <div className="card">Projeto não encontrado.</div>;
  const voltar = (sec: string) => <div className="small" style={{ marginBottom: 8 }}><Link href={`/producao/${encodeURIComponent(id)}?sec=${sec}`}>← {p.nome}</Link></div>;
  const assinar = async (caminhos: string[]) => {
    if (!caminhos.length) return {} as Record<string, string>;
    const { data } = await sb.storage.from('producao').createSignedUrls(caminhos, 3600);
    return Object.fromEntries((data ?? []).filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl])) as Record<string, string>;
  };
  const nomeCurto = curtoNome(p.nome);

  if (doc === 'callsheet') {
    const [{ data: locais }, { data: equipa }, { data: dias }, { data: linhas }] = await Promise.all([
      sb.from('local_producao').select('*').eq('projeto_id', id).order('ordem').order('id'),
      sb.from('projeto_equipa').select('*').eq('projeto_id', id).order('ordem').order('id'),
      sb.from('callsheet').select('*').eq('projeto_id', id).order('data'),
      sb.from('callsheet_linha').select('*, callsheet!inner(projeto_id)').eq('callsheet.projeto_id', id).order('ordem').order('id'),
    ]);
    const nomeLocal = new Map((locais ?? []).map((l) => [Number(l.id), l.nome as string]));
    const ds = dias ?? [];
    const meses = [...new Set(ds.map((x) => mesAno(x.data)))];
    const dados = {
      projeto: nomeCurto, periodo: meses.length ? meses.join(' · ') : mesAno(hojeLisboa()),
      locais: (locais ?? []).map((l) => { const onde = l.morada || `${l.nome}${l.regiao ? `, ${l.regiao}` : ''}`; return { nome: l.nome, tipo: l.tipo, regiao: l.regiao, morada: l.morada, mapa_url: l.mapa_url || pesquisaMapa(onde), farmacia_url: l.farmacia_url || pesquisaMapa(`farmácia perto de ${onde}`), hospital_url: l.hospital_url || pesquisaMapa(`hospital perto de ${onde}`) }; }),
      equipa: (equipa ?? []).map((e) => ({ nome: e.nome, funcao: e.funcao, telefone: e.telefone })),
      dias: ds.map((x) => ({
        data: porExtenso(x.data), titulo: x.titulo, objetivo: x.objetivo, cenas: String(x.cenas ?? '').split('\n').map((c) => c.trim()).filter(Boolean),
        locais: ((x.local_ids ?? []) as number[]).map((i) => nomeLocal.get(Number(i))).filter(Boolean) as string[], horario: x.horario_rodagem, wrap: x.wrap, scripts: x.scripts_url, notas: x.notas,
        linhas: (linhas ?? []).filter((l) => l.callsheet_id === x.id).map((l) => ({ horas: l.horas, tarefa: l.tarefa, equipa: l.equipa })),
      })),
    };
    return <>{voltar('callsheets')}<h1>Call sheet · {p.nome}</h1><VerPDF tipo="callsheet" dados={dados} ficheiro={`Call sheet ${nomeCurto}.pdf`} /></>;
  }

  if (doc === 'shotlist') {
    const [{ data: shots }, { data: equipa }] = await Promise.all([
      sb.from('shot').select('*').eq('projeto_id', id).order('ordem').order('numero'),
      sb.from('projeto_equipa').select('nome, funcao').eq('projeto_id', id),
    ]);
    const urls = await assinar((shots ?? []).map((s) => s.referencia).filter(Boolean) as string[]);
    const funcao = (re: RegExp) => (equipa ?? []).filter((e) => re.test(e.funcao ?? '')).map((e) => e.nome).join(', ');
    const cab = ([['Realizador', funcao(/realiz/i)], ['Diretor de fotografia', funcao(/fotografia|dop/i)], ['Produtor', funcao(/produ[çc][aã]o|produtor/i)]] as [string, string][]).filter(([, v]) => v);
    const cenas: { nome: string; shots: NonNullable<typeof shots> }[] = [];
    for (const s of shots ?? []) { const c = cenas.find((x) => x.nome === (s.cena ?? '')); if (c) c.shots.push(s); else cenas.push({ nome: s.cena ?? '', shots: [s] }); }
    const dados = { projeto: nomeCurto, cabecalho: cab, cenas: cenas.map((c) => ({ nome: c.nome, shots: c.shots.map((s) => ({ numero: s.numero, int_ext: s.int_ext, local: s.local, altura_dia: s.altura_dia, tipo_plano: s.tipo_plano, angulo: s.angulo, movimento: s.movimento, audio: s.audio, personagens: s.personagens, descricao: s.descricao, notas: s.notas, imagem: s.referencia ? urls[s.referencia] ?? null : null })) })) };
    return <>{voltar('shotlist')}<h1>Shotlist · {p.nome}</h1><VerPDF tipo="shotlist" dados={dados} ficheiro={`Shotlist ${nomeCurto}.pdf`} /></>;
  }

  if (doc === 'casting') {
    const [{ data: papeis }, { data: cands }] = await Promise.all([
      sb.from('casting_papel').select('*').eq('projeto_id', id).order('ordem').order('id'),
      sb.from('casting_candidato').select('*, casting_papel!inner(projeto_id)').eq('casting_papel.projeto_id', id).order('id'),
    ]);
    const urls = await assinar([...(cands ?? []).flatMap((c) => c.fotos ?? []), ...(papeis ?? []).flatMap((x) => x.referencias ?? [])] as string[]);
    const ordemEstado = ['escolhido', 'callback', 'selftape', 'contactado', 'proposto', 'recusado'];
    const dados = {
      projeto: nomeCurto, data: porExtenso(hojeLisboa()),
      papeis: (papeis ?? []).map((pp) => ({
        nome: pp.nome, perfil: pp.perfil, dias: pp.dias, cachet: pp.cachet_previsto != null ? eur(Number(pp.cachet_previsto)) : null, video: pp.video_url ?? null, referencias: ((pp.referencias ?? []) as string[]).map((f) => urls[f]).filter(Boolean),
        candidatos: (cands ?? []).filter((c) => c.papel_id === pp.id).sort((a, b) => ordemEstado.indexOf(a.estado) - ordemEstado.indexOf(b.estado)).map((c) => ({
          nome: c.nome, estado: ESTADOS_CAND.find((e) => e.v === c.estado)?.t ?? c.estado,
          detalhes: [[c.idade && `${c.idade} anos`, c.altura_cm && `${c.altura_cm} cm`, c.cidade].filter(Boolean).join(' · '), c.agencia && `Agência: ${c.agencia}`,
            [c.telefone, c.email].filter(Boolean).join(' · '), c.instagram && `Instagram: ${c.instagram}`, c.disponibilidade && `Disponibilidade: ${c.disponibilidade}`,
            c.cachet != null && `Cachet pedido: ${eur(Number(c.cachet))}`, c.avaliacao && `Avaliação: ${c.avaliacao}/5`, c.autorizacao_imagem && 'Autorização de imagem assinada'].filter(Boolean) as string[],
          notas: [c.notas, c.video_url ? `Vídeo: ${c.video_url}` : null].filter(Boolean).join('\n') || null, selftape: c.selftape_url, fotos: ((c.fotos ?? []) as string[]).map((f) => urls[f]).filter(Boolean),
        })),
      })),
    };
    return <>{voltar('casting')}<h1>Casting · {p.nome}</h1><VerPDF tipo="casting" dados={dados} ficheiro={`Casting ${nomeCurto}.pdf`} /></>;
  }
  if (doc === 'calendario') {
    const [{ data: marcos }, { data: tarefas }, { data: pessoas }] = await Promise.all([
      sb.from('marco').select('*').eq('projeto_id', id).order('inicio'),
      sb.from('tarefa').select('*').eq('projeto_id', id).order('prazo', { nullsFirst: false }),
      sb.from('pessoa').select('id, nome'),
    ]);
    const nomeP = new Map((pessoas ?? []).map((x) => [x.id, x.nome as string]));
    const d10 = (x: unknown) => String(x).slice(0, 10);
    const itens = [
      ...(marcos ?? []).map((m) => ({ nome: m.nome, sub: [m.tipo, ((m.pessoas ?? []) as string[]).map((x) => nomeP.get(x)?.split(' ')[0]).filter(Boolean).join(', ')].filter(Boolean).join(' · '), inicio: d10(m.inicio), fim: m.fim ? d10(m.fim) : d10(m.inicio), cor: corDe(m.cor, m.tipo), ponto: false })),
      ...(tarefas ?? []).filter((t) => t.prazo).map((t) => ({ nome: t.titulo, sub: `Prazo${t.responsavel ? ` · ${nomeP.get(t.responsavel)?.split(' ')[0]}` : ''}`, inicio: t.prazo, fim: t.prazo, cor: '#9a9db0', ponto: true })),
    ].sort((a, b) => a.inicio.localeCompare(b.inicio));
    const hoje = hojeLisboa();
    const de = [hoje, ...itens.map((i) => i.inicio)].sort()[0], ate = [hoje, ...itens.map((i) => i.fim)].sort().at(-1)!;
    const dados = { projeto: nomeCurto, data: porExtenso(hoje), de, ate, itens,
      datas: (marcos ?? []).map((m) => ({ quando: `${curta(d10(m.inicio))}${m.fim && d10(m.fim) !== d10(m.inicio) ? ` – ${curta(d10(m.fim))}` : ''}${m.hora_inicio ? ` · ${String(m.hora_inicio).slice(0, 5)}${m.hora_fim ? `–${String(m.hora_fim).slice(0, 5)}` : ''}` : ''}`, nome: m.nome,
        detalhe: [m.tipo, m.local, ((m.pessoas ?? []) as string[]).map((x) => nomeP.get(x)).filter(Boolean).join(', '), m.notas].filter(Boolean).join(' · ') })),
      tarefas: (tarefas ?? []).map((t) => ({ fase: t.seccao ?? '', titulo: t.titulo, detalhe: [t.responsavel ? nomeP.get(t.responsavel) : null, t.prazo ? curta(t.prazo) : null].filter(Boolean).join(' · '), feita: !!t.feita })),
    };
    return <>{voltar('calendario')}<h1>Calendário · {p.nome}</h1><VerPDF tipo="calendario" dados={dados} ficheiro={`Calendario ${nomeCurto}.pdf`} /></>;
  }

  if (doc === 'contactos') {
    const [{ data: equipa }, { data: locais }] = await Promise.all([
      sb.from('projeto_equipa').select('*').eq('projeto_id', id).order('ordem').order('id'),
      sb.from('local_producao').select('*').eq('projeto_id', id).order('ordem').order('id'),
    ]);
    const TIPO: Record<string, string> = { rodagem: 'Rodagem', encontro: 'Ponto de encontro', alojamento: 'Alojamento', outro: 'Outro' };
    const dados = { projeto: nomeCurto, data: porExtenso(hojeLisboa()), equipa: (equipa ?? []).map((e) => ({ nome: e.nome, funcao: e.funcao, telefone: e.telefone, email: e.email })),
      locais: (locais ?? []).map((l) => { const onde = l.morada || `${l.nome}${l.regiao ? `, ${l.regiao}` : ''}`; return { nome: l.nome, tipo: TIPO[l.tipo] ?? l.tipo, morada: l.morada, contacto: l.contacto, notas: l.notas,
        mapa: l.mapa_url || pesquisaMapa(onde), farmacia: l.farmacia_url || pesquisaMapa(`farmácia perto de ${onde}`), hospital: l.hospital_url || pesquisaMapa(`hospital perto de ${onde}`) }; }) };
    return <>{voltar('equipa')}<h1>Equipa e locais · {p.nome}</h1><VerPDF tipo="contactos" dados={dados} ficheiro={`Equipa e locais ${nomeCurto}.pdf`} /></>;
  }
  return <div className="card">Documento desconhecido.</div>;
}
