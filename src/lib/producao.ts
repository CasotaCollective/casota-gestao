import type { Campo } from '@/app/(app)/producao/Lista';

// Listas de opções iguais às das shotlists da Casota
export const OP = {
  intExt: ['INT', 'EXT', 'INT/EXT'],
  alturaDia: ['MANHÃ', 'MEIO DIA', 'TARDE', 'PÔR DO SOL', 'NOITE'],
  tipoPlano: ['PLANO GERAL', 'PLANO INTEIRO', 'PLANO AMERICANO', 'PLANO MÉDIO', 'GRANDE PLANO', 'MUITO GRANDE PLANO', 'PLANO DETALHE', 'OVER THE SHOULDER', 'PLANO SUBJETIVO', 'PLANO AÉREO'],
  angulo: ['ALTURA DO OLHAR', 'PICADO', 'CONTRAPICADO', 'ZENITAL', 'HOLANDÊS'],
  movimento: ['FIXO', 'HAND HELD', 'GIMBAL', 'PAN', 'TILT', 'TRAVELLING', 'DOLLY', 'SLIDER', 'ZOOM', 'DRONE'],
  audio: ['SOM AMBIENTE', 'DIÁLOGO', 'VOZ OFF', 'MÚSICA', 'SEM SOM'],
};
export const TIPOS_MARCO = ['Pré-produção', 'Reunião', 'Casting', 'Reperagem', 'Rodagem', 'Montagem', 'Entrega ao cliente', 'Outro'];
export const SECCOES_TAREFA = ['Pré-produção', 'Produção', 'Pós-produção', 'Entregas ao cliente'];
export const ESTADOS_CAND: { v: string; t: string }[] = [
  { v: 'proposto', t: 'Proposto' }, { v: 'contactado', t: 'Contactado' }, { v: 'selftape', t: 'Self-tape recebida' },
  { v: 'callback', t: 'Callback' }, { v: 'escolhido', t: 'Escolhido' }, { v: 'recusado', t: 'Não segue' },
];

// cores do Google Calendar (o número é o da Google), também usadas no cronograma
export const CORES: { v: string; t: string; hex: string }[] = [
  { v: '9', t: 'Mirtilo', hex: '#3f51b5' }, { v: '1', t: 'Lavanda', hex: '#7986cb' }, { v: '7', t: 'Pavão', hex: '#039be5' }, { v: '2', t: 'Sálvia', hex: '#33b679' },
  { v: '10', t: 'Manjericão', hex: '#0b8043' }, { v: '5', t: 'Banana', hex: '#f6bf26' }, { v: '6', t: 'Tangerina', hex: '#f4511e' }, { v: '4', t: 'Flamingo', hex: '#e67c73' },
  { v: '11', t: 'Tomate', hex: '#d50000' }, { v: '3', t: 'Uva', hex: '#8e24aa' }, { v: '8', t: 'Grafite', hex: '#616161' },
];
const COR_TIPO: Record<string, string> = { 'Pré-produção': '1', 'Reunião': '8', 'Casting': '3', 'Reperagem': '2', 'Rodagem': '6', 'Montagem': '7', 'Entrega ao cliente': '11', 'Outro': '9' };
export const corDe = (cor: string | null | undefined, tipo?: string | null) => (CORES.find((c) => c.v === (cor || COR_TIPO[tipo ?? ''] || '9')) ?? CORES[0]).hex;

export const CAMPOS_MARCO = (pessoas: { id: string; nome: string }[]): Campo[] => [
  { k: 'nome', rot: 'O quê', span: 2, dica: 'ex.: Rodagem Madeira' }, { k: 'tipo', rot: 'Tipo', tipo: 'opcoes', opcoes: TIPOS_MARCO },
  { k: 'inicio', rot: 'Dia', tipo: 'data' }, { k: 'fim', rot: 'Até (se forem vários dias)', tipo: 'data' },
  { k: 'hora_inicio', rot: 'Hora de início (vazio = dia inteiro)', tipo: 'hora' }, { k: 'hora_fim', rot: 'Hora de fim', tipo: 'hora' },
  { k: 'local', rot: 'Local', span: 2 }, { k: 'cor', rot: 'Cor', tipo: 'opcoes', opcoes: CORES.map((c) => ({ v: c.v, t: c.t })) },
  { k: 'pessoas', rot: 'Quem da equipa', tipo: 'multi', opcoes: pessoas.map((p) => ({ v: p.id, t: p.nome })) },
  { k: 'convidados', rot: 'Convidados de fora (emails, separados por vírgulas)', span: 3 },
  { k: 'links', rot: 'Links (um por linha: scripts, call sheet, reunião online…)', tipo: 'area' }, { k: 'notas', rot: 'Notas', tipo: 'area' },
];

/** Link que abre o Google Calendar com o evento já preenchido (datas, horas, local, notas, links e convidados). */
export function linkGoogleCalendar(m: { nome: string; inicio: string; fim?: string | null; hora_inicio?: string | null; hora_fim?: string | null; local?: string | null; notas?: string | null; links?: string | null; convidados?: string | null }, emails: string[], projeto: string) {
  const d = (x: string) => x.slice(0, 10).replace(/-/g, '');
  const mais1 = (x: string) => { const t = new Date(`${x.slice(0, 10)}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10).replace(/-/g, ''); };
  const h = (x: string) => x.slice(0, 5).replace(':', '') + '00';
  const fimDia = (m.fim || m.inicio).slice(0, 10);
  const datas = m.hora_inicio ? `${d(m.inicio)}T${h(m.hora_inicio)}/${d(fimDia)}T${h(m.hora_fim || m.hora_inicio)}` : `${d(m.inicio)}/${mais1(fimDia)}`;
  const detalhes = [`Projeto: ${projeto}`, m.notas, m.links].filter(Boolean).join('\n\n');
  const todos = [...emails, ...String(m.convidados ?? '').split(/[,;\s]+/).filter((x) => x.includes('@'))];
  const q = new URLSearchParams({ action: 'TEMPLATE', text: m.nome, dates: datas, ctz: 'Europe/Lisbon', details: detalhes, ...(m.local ? { location: m.local } : {}), ...(todos.length ? { add: todos.join(',') } : {}) });
  return `https://calendar.google.com/calendar/render?${q}`;
}

/** Links de pesquisa no Google Maps quando o local não tem o link certo. */
export const pesquisaMapa = (q: string) => `https://www.google.com/maps/search/${encodeURIComponent(q)}`;
export const CAMPOS_TAREFA = (pessoas: { id: string; nome: string }[]): Campo[] => [
  { k: 'titulo', rot: 'Tarefa', span: 2 }, { k: 'seccao', rot: 'Fase', tipo: 'opcoes', opcoes: SECCOES_TAREFA },
  { k: 'responsavel', rot: 'Responsável', tipo: 'opcoes', opcoes: pessoas.map((p) => ({ v: p.id, t: p.nome })) }, { k: 'prazo', rot: 'Prazo', tipo: 'data' },
  { k: 'notas', rot: 'Notas', tipo: 'area' },
];
export const CAMPOS_EQUIPA: Campo[] = [
  { k: 'nome', rot: 'Nome' }, { k: 'funcao', rot: 'Função', dica: 'ex.: Diretor de fotografia' }, { k: 'telefone', rot: 'Contacto' }, { k: 'email', rot: 'Email' },
];
export const CAMPOS_LOCAL: Campo[] = [
  { k: 'nome', rot: 'Local', span: 2, dica: 'ex.: Pestana Carlton Madeira' },
  { k: 'tipo', rot: 'Tipo', tipo: 'opcoes', opcoes: [{ v: 'rodagem', t: 'Rodagem' }, { v: 'encontro', t: 'Ponto de encontro' }, { v: 'alojamento', t: 'Alojamento' }, { v: 'outro', t: 'Outro' }] },
  { k: 'regiao', rot: 'Zona', dica: 'ex.: Madeira' }, { k: 'morada', rot: 'Morada', span: 2 }, { k: 'contacto', rot: 'Contacto no local' },
  { k: 'mapa_url', rot: 'Link do mapa (vazio = pesquisa pela morada)', tipo: 'url', dica: 'Google Maps → Partilhar → Copiar link' },
  { k: 'farmacia_url', rot: 'Farmácia mais próxima (vazio = pesquisa automática)', tipo: 'url' }, { k: 'hospital_url', rot: 'Hospital mais próximo (vazio = pesquisa automática)', tipo: 'url' },
  { k: 'notas', rot: 'Notas', tipo: 'area', dica: 'estacionamento, acessos, horários, autorizações' }, { k: 'fotos', rot: 'Fotos da reperagem', tipo: 'fotos' },
];
export const CAMPOS_SHOT: Campo[] = [
  { k: 'numero', rot: 'Shot n.º', tipo: 'num' }, { k: 'int_ext', rot: 'INT/EXT', tipo: 'opcoes', opcoes: OP.intExt }, { k: 'local', rot: 'Localização' },
  { k: 'altura_dia', rot: 'Altura do dia', tipo: 'opcoes', opcoes: OP.alturaDia }, { k: 'tipo_plano', rot: 'Tipo de plano', tipo: 'opcoes', opcoes: OP.tipoPlano },
  { k: 'angulo', rot: 'Ângulo de câmara', tipo: 'opcoes', opcoes: OP.angulo }, { k: 'movimento', rot: 'Movimento de câmara', tipo: 'opcoes', opcoes: OP.movimento },
  { k: 'audio', rot: 'Áudio', tipo: 'opcoes', opcoes: OP.audio }, { k: 'personagens', rot: 'Personagens' },
  { k: 'descricao', rot: 'Descrição', tipo: 'area' }, { k: 'notas', rot: 'Notas', tipo: 'area', dica: 'ex.: chroma key, espaço para texto on screen' },
  { k: 'referencia', rot: 'Imagem de referência', tipo: 'foto' }, { k: 'cena', rot: 'Cena / filme', span: 2 },
];
export const CAMPOS_PAPEL: Campo[] = [
  { k: 'nome', rot: 'Personagem', span: 2, dica: 'ex.: Mãe' }, { k: 'dias', rot: 'Dias de rodagem' }, { k: 'cachet_previsto', rot: 'Cachet previsto (€)', tipo: 'num' },
  { k: 'perfil', rot: 'Perfil procurado', tipo: 'area', dica: 'idade, aspeto, características, competências (ex.: conduzir, nadar)' },
  { k: 'video_url', rot: 'Vídeo de referência (link)', tipo: 'url', span: 3 }, { k: 'referencias', rot: 'Fotos de referência do perfil', tipo: 'fotos' },
];
export const CAMPOS_CANDIDATO: Campo[] = [
  { k: 'nome', rot: 'Nome', span: 2 }, { k: 'estado', rot: 'Estado', tipo: 'opcoes', opcoes: ESTADOS_CAND },
  { k: 'idade', rot: 'Idade', tipo: 'num' }, { k: 'altura_cm', rot: 'Altura (cm)', tipo: 'num' }, { k: 'cidade', rot: 'Cidade' },
  { k: 'telefone', rot: 'Telefone' }, { k: 'email', rot: 'Email' }, { k: 'instagram', rot: 'Instagram / portefólio' }, { k: 'agencia', rot: 'Agência' },
  { k: 'selftape_url', rot: 'Self-tape (link)', tipo: 'url' }, { k: 'video_url', rot: 'Showreel / outro vídeo (link)', tipo: 'url' }, { k: 'disponibilidade', rot: 'Disponibilidade' }, { k: 'cachet', rot: 'Cachet pedido (€)', tipo: 'num' },
  { k: 'avaliacao', rot: 'Avaliação (1 a 5)', tipo: 'opcoes', opcoes: ['1', '2', '3', '4', '5'] }, { k: 'autorizacao_imagem', rot: 'Autorização de imagem', tipo: 'bool', dica: 'Assinada' },
  { k: 'notas', rot: 'Notas da equipa', tipo: 'area' }, { k: 'fotos', rot: 'Fotos', tipo: 'fotos' },
];
export const CAMPOS_CALLSHEET = (locais: { id: number; nome: string }[]): Campo[] => [
  { k: 'data', rot: 'Dia', tipo: 'data' }, { k: 'titulo', rot: 'Título do dia', dica: 'ex.: MADEIRA' }, { k: 'objetivo', rot: 'Objetivo do dia', span: 2, dica: 'ex.: filmar M1, M2, MT1' },
  { k: 'horario_rodagem', rot: 'Horário previsto de rodagem', span: 2, dica: '09h15–11h30; 14h00–16h00' }, { k: 'wrap', rot: 'Wrap previsto', dica: '20h00' },
  { k: 'scripts_url', rot: 'Link dos scripts', tipo: 'url' }, { k: 'local_ids', rot: 'Locais do dia', tipo: 'multi', opcoes: locais.map((l) => ({ v: String(l.id), t: l.nome })), dica: 'Acrescenta os locais em «Equipa e locais».' },
  { k: 'cenas', rot: 'Cenas do dia (uma por linha)', tipo: 'area', dica: 'M1: casal / pequeno-almoço' },
  { k: 'notas', rot: 'Notas', tipo: 'area' },
];
export const CAMPOS_LINHA_CS: Campo[] = [
  { k: 'horas', rot: 'Horas', dica: '08h00 – 09h15' }, { k: 'tarefa', rot: 'Tarefa', span: 2, dica: 'Montagens e testes M1' }, { k: 'equipa', rot: 'Equipa', span: 2, dica: 'Todos' },
];
