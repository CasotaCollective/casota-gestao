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

export const CAMPOS_MARCO: Campo[] = [
  { k: 'nome', rot: 'O quê', span: 2, dica: 'ex.: Rodagem Madeira' }, { k: 'tipo', rot: 'Tipo', tipo: 'opcoes', opcoes: TIPOS_MARCO },
  { k: 'inicio', rot: 'Dia', tipo: 'data' }, { k: 'fim', rot: 'Até (se forem vários dias)', tipo: 'data' }, { k: 'local', rot: 'Local' },
  { k: 'notas', rot: 'Notas', tipo: 'area' },
];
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
  { k: 'mapa_url', rot: 'Link do mapa', tipo: 'url', dica: 'Google Maps' }, { k: 'farmacia_url', rot: 'Farmácia mais próxima (link)', tipo: 'url' }, { k: 'hospital_url', rot: 'Hospital mais próximo (link)', tipo: 'url' },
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
];
export const CAMPOS_CANDIDATO: Campo[] = [
  { k: 'nome', rot: 'Nome', span: 2 }, { k: 'estado', rot: 'Estado', tipo: 'opcoes', opcoes: ESTADOS_CAND },
  { k: 'idade', rot: 'Idade', tipo: 'num' }, { k: 'altura_cm', rot: 'Altura (cm)', tipo: 'num' }, { k: 'cidade', rot: 'Cidade' },
  { k: 'telefone', rot: 'Telefone' }, { k: 'email', rot: 'Email' }, { k: 'instagram', rot: 'Instagram / portefólio' }, { k: 'agencia', rot: 'Agência' },
  { k: 'selftape_url', rot: 'Self-tape (link)', tipo: 'url' }, { k: 'disponibilidade', rot: 'Disponibilidade' }, { k: 'cachet', rot: 'Cachet pedido (€)', tipo: 'num' },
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
