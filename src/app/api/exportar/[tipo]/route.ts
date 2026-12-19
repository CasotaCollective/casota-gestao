import { sessao, eSocio } from '@/lib/sessao';
import { todos } from '@/lib/todos';
import { num } from '@/lib/formato';
import { palavras } from '@/lib/pesquisa';
import { hojeLisboa } from '@/lib/datas';
import { respostaXlsx, type Folha } from '@/lib/xlsx';
import { carregarExercicio, previsaoFimDoAno } from '@/lib/exercicio';
import { orcados, numeros, resultado, ESTADO_PROJ } from '@/lib/projetos';

const TIPOS: Record<string, string> = { pago_pela_casota: 'Pago pela Casota', por_pagar: 'Por pagar', adiantamento: 'Adiantamento', suportado_por_socio: 'Pagamento de sócio' };
const nomeDe = (x: unknown) => { const v = Array.isArray(x) ? x[0] : x; return (v as { nome?: string } | null)?.nome ?? ''; };

export async function GET(req: Request, { params }: { params: Promise<{ tipo: string }> }) {
  const { tipo } = await params;
  const { sb, pessoa, verComo } = await sessao();
  if (!pessoa) return new Response('Sem acesso', { status: 403 });
  const socio = eSocio(pessoa);
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const ano = Number(sp.ano) || Number(hojeLisboa().slice(0, 4));
  const hoje = hojeLisboa();

  if (tipo === 'despesas') {
    const busca = palavras(sp.q ?? '');
    const linhas = await todos<Record<string, unknown>>((de, ate) => {
      let q = sb.from('despesa').select('id, data, descricao, fornecedor_texto, categoria, subcategoria, tipo, tratamento, total, custo_liquido, tipo_documento, meio_pagamento, scan_bizdocs, por_rever, compensa_projeto_id, reembolsado_em, pago_em, observacoes, projeto:projeto!despesa_projeto_id_fkey(nome), pago:pessoa!despesa_pago_por_pessoa_fkey(nome), externo:pessoa_externa(nome)')
        .gte('data', `${ano}-01-01`).lte('data', `${ano}-12-31`);
      if (sp.projeto === 'geral') q = q.is('projeto_id', null).neq('tipo', 'suportado_por_socio'); else if (sp.projeto) q = q.eq('projeto_id', sp.projeto);
      if (verComo && !socio) q = q.not('projeto_id', 'is', null).neq('tipo', 'suportado_por_socio').eq('tratamento', 'corrente');
      if (sp.tipo && TIPOS[sp.tipo]) q = q.eq('tipo', sp.tipo);
      for (const w of busca) q = q.ilike('pesquisa', `%${w}%`);
      if (sp.categoria) q = q.eq('categoria', sp.categoria);
      if (sp.sub) q = q.eq('subcategoria', sp.sub);
      if (sp.scan === 'pendente') q = q.eq('scan_bizdocs', false);
      if (sp.scan === 'investimento') q = q.eq('possivel_investimento', true);
      if (sp.mes && /^\d{2}$/.test(sp.mes)) q = q.gte('data', `${ano}-${sp.mes}-01`).lt('data', Number(sp.mes) === 12 ? `${ano + 1}-01-01` : `${ano}-${String(Number(sp.mes) + 1).padStart(2, '0')}-01`);
      return q.order('data').order('id').range(de, ate);
    });
    const folha: Folha = { nome: `Despesas ${ano}`, colunas: [
      { titulo: 'N.º', largura: 16 }, { titulo: 'Data', tipo: 'data' }, { titulo: 'Descrição', largura: 34 }, { titulo: 'Fornecedor', largura: 26 },
      { titulo: 'Categoria' }, { titulo: 'Subcategoria' }, { titulo: 'Projeto', largura: 30 }, { titulo: 'Tipo' }, { titulo: 'Tratamento' },
      { titulo: 'Total c/ IVA', tipo: 'euro' }, { titulo: 'Custo líquido', tipo: 'euro' }, { titulo: 'Documento' }, { titulo: 'Meio de pagamento' },
      { titulo: 'Pago por' }, { titulo: 'Scan BizDocs' }, { titulo: 'Estado' }, { titulo: 'Observações', largura: 40 }],
      linhas: linhas.map((d) => [d.id as string, d.data as string, d.descricao as string, d.fornecedor_texto as string, d.categoria as string, d.subcategoria as string,
        nomeDe(d.projeto) || 'Despesas gerais', TIPOS[d.tipo as string] ?? (d.tipo as string), d.tratamento === 'investimento' ? 'Investimento' : 'Corrente',
        num(d.total), num(d.custo_liquido), d.tipo_documento === 'nota_credito' ? 'Nota de crédito' : 'Fatura', d.meio_pagamento as string,
        nomeDe(d.pago) || nomeDe(d.externo), d.scan_bizdocs ? 'Sim' : 'Não',
        d.por_rever ? 'Por rever (não conta)' : d.compensa_projeto_id ? 'Não paga · ficou para outro projeto' : d.tipo === 'adiantamento' ? (d.reembolsado_em ? `Reembolsado ${d.reembolsado_em}` : 'Por reembolsar') : d.tipo === 'por_pagar' ? (d.pago_em ? `Pago ${d.pago_em}` : 'Por pagar') : '',
        d.observacoes as string]) };
    return respostaXlsx(`Casota - Despesas ${ano}.xlsx`, [folha]);
  }

  if (tipo === 'horas') {
    const linhas = await todos<Record<string, unknown>>((de, ate) => {
      let q = sb.from('registo_horas').select('data, horas, fase, tarefa, pessoa:pessoa!registo_horas_pessoa_id_fkey(nome), projeto(id, nome), atividade_interna(nome)').gte('data', `${ano}-01-01`).lte('data', `${ano}-12-31`);
      if (sp.pessoa) q = q.eq('pessoa_id', sp.pessoa);
      if (sp.projeto) q = q.eq('projeto_id', sp.projeto);
      return q.order('data').order('id').range(de, ate);
    });
    return respostaXlsx(`Casota - Horas ${ano}.xlsx`, [{ nome: `Horas ${ano}`, colunas: [
      { titulo: 'Data', tipo: 'data' }, { titulo: 'Pessoa' }, { titulo: 'Projeto ou atividade', largura: 34 }, { titulo: 'ID do projeto', largura: 26 },
      { titulo: 'Fase' }, { titulo: 'Horas', tipo: 'horas' }, { titulo: 'O que foi feito', largura: 50 }],
      linhas: linhas.map((r) => [r.data as string, nomeDe(r.pessoa), nomeDe(r.projeto) || nomeDe(r.atividade_interna), ((Array.isArray(r.projeto) ? r.projeto[0] : r.projeto) as { id?: string } | null)?.id ?? '',
        r.fase as string, num(r.horas), r.tarefa as string]) }]);
  }

  if (tipo === 'shotlist') {
    if (!['socio', 'colaboradora', 'producao'].includes(pessoa.perfil)) return new Response('Sem acesso à produção.', { status: 403 });
    const [{ data: shots }, { data: p }] = await Promise.all([
      sb.from('shot').select('*').eq('projeto_id', sp.projeto ?? '').order('ordem').order('numero'),
      sb.from('projeto').select('nome').eq('id', sp.projeto ?? '').maybeSingle(),
    ]);
    return respostaXlsx(`Shotlist ${p?.nome ?? ''}.xlsx`, [{ nome: 'Shotlist', colunas: [
      { titulo: 'Cena', largura: 30 }, { titulo: 'Shot n.º', tipo: 'numero', largura: 9 }, { titulo: 'INT/EXT', largura: 9 }, { titulo: 'Localização' }, { titulo: 'Altura do dia' }, { titulo: 'Tipo de plano' },
      { titulo: 'Ângulo de câmara' }, { titulo: 'Movimento de câmara' }, { titulo: 'Áudio' }, { titulo: 'Personagens' }, { titulo: 'Descrição', largura: 50 }, { titulo: 'Notas', largura: 30 }, { titulo: 'Filmado', largura: 9 }],
      linhas: (shots ?? []).map((x) => [x.cena, x.numero, x.int_ext, x.local, x.altura_dia, x.tipo_plano, x.angulo, x.movimento, x.audio, x.personagens, x.descricao, x.notas, x.filmado ? 'Sim' : '']) }]);
  }

  if (!socio) return new Response('Só os sócios podem exportar isto.', { status: 403 });

  if (tipo === 'faturacao') {
    const [faturas, { data: recs }] = await Promise.all([
      todos<Record<string, unknown>>((de, ate) => sb.from('fatura').select('id, tipo, data, cliente_nome, cliente_nif, descricao, base, iva, total, anulada, classificacao, fatura_projeto(valor, projeto(nome))').gte('data', `${ano}-01-01`).lte('data', `${ano}-12-31`).order('data').order('id').range(de, ate)),
      sb.from('recebimento').select('fatura_id, base, data').eq('anulado', false),
    ]);
    const rec = new Map<string, { v: number; ultima: string }>();
    for (const r of recs ?? []) if (r.fatura_id) { const a = rec.get(r.fatura_id) ?? { v: 0, ultima: '' }; a.v += num(r.base); if (r.data > a.ultima) a.ultima = r.data; rec.set(r.fatura_id, a); }
    return respostaXlsx(`Casota - Faturação ${ano}.xlsx`, [{ nome: `Faturação ${ano}`, colunas: [
      { titulo: 'Fatura', largura: 16 }, { titulo: 'Data', tipo: 'data' }, { titulo: 'Cliente', largura: 30 }, { titulo: 'NIF' }, { titulo: 'Descrição', largura: 40 },
      { titulo: 'Valor s/ IVA', tipo: 'euro' }, { titulo: 'IVA', tipo: 'euro' }, { titulo: 'Total', tipo: 'euro' }, { titulo: 'Recebido s/ IVA', tipo: 'euro' }, { titulo: 'Por receber', tipo: 'euro' },
      { titulo: 'Último recebimento', tipo: 'data' }, { titulo: 'Projeto(s)', largura: 40 }, { titulo: 'Estado' }],
      linhas: faturas.map((f) => { const r = rec.get(f.id as string); const base = num(f.base);
        const projs = ((f.fatura_projeto ?? []) as { valor: number; projeto: unknown }[]).map((x) => `${nomeDe(x.projeto)}${Math.abs(num(x.valor) - base) > 0.01 ? ` (${String(num(x.valor)).replace('.', ',')} €)` : ''}`).join('; ');
        return [f.id as string, f.data as string, f.cliente_nome as string, f.cliente_nif as string, f.descricao as string, base, num(f.iva), num(f.total), f.anulada ? 0 : r?.v ?? 0,
          f.anulada ? 0 : Math.max(base - (r?.v ?? 0), 0), r?.ultima ?? '', f.classificacao === 'outro_proveito' ? 'Outro proveito' : projs || 'Por atribuir', f.anulada ? 'Anulada' : ''];
      }) }]);
  }

  if (tipo === 'projetos') {
    const [{ data: projs }, orc, nums] = await Promise.all([sb.from('projeto').select('id, nome, estado, exercicio_origem').order('nome'), orcados(sb), numeros(sb)]);
    const lista = (projs ?? []).filter((p) => sp.ano === 'todos' || p.exercicio_origem === ano || (nums.get(p.id)?.ultima ?? '').startsWith(String(ano)));
    return respostaXlsx(`Casota - Projetos ${sp.ano === 'todos' ? 'todos' : ano}.xlsx`, [{ nome: 'Projetos', colunas: [
      { titulo: 'ID', largura: 30 }, { titulo: 'Projeto', largura: 34 }, { titulo: 'Estado' }, { titulo: 'Ano' }, { titulo: 'Adjudicado', tipo: 'euro' }, { titulo: 'Faturado', tipo: 'euro' },
      { titulo: 'Recebido', tipo: 'euro' }, { titulo: 'Receita em espécie', tipo: 'euro' }, { titulo: 'Horas previstas', tipo: 'horas' }, { titulo: 'Horas', tipo: 'horas' }, { titulo: 'Custo das horas', tipo: 'euro' },
      { titulo: 'Despesas', tipo: 'euro' }, { titulo: 'Resultado após horas', tipo: 'euro' }, { titulo: 'Margem', tipo: 'numero' }],
      linhas: lista.map((p) => { const o = orc.get(p.id), n = nums.get(p.id), r = resultado(o, n);
        return [p.id, p.nome, ESTADO_PROJ[p.estado]?.nome ?? p.estado, p.exercicio_origem, o?.venda ?? null, n?.faturado ?? 0, n?.recebido ?? 0, n?.em_especie ?? 0, o?.horas ?? null,
          n?.horas ?? 0, n?.custo_horas ?? 0, n?.despesas ?? 0, Math.round(r.resultado * 100) / 100, r.margem === null ? null : Math.round(r.margem * 1000) / 10];
      }) }]);
  }

  if (tipo === 'exercicio') {
    const anoAtual = Number(hoje.slice(0, 4));
    const ateMes = ano === anoAtual && sp.periodo !== 'ano' ? Number(hoje.slice(5, 7)) : 12;
    const [r, prev] = await Promise.all([carregarExercicio(sb, ano, ateMes), ano >= anoAtual ? previsaoFimDoAno(sb, ano) : Promise.resolve(null)]);
    const resumo: Folha = { nome: 'Resultado', colunas: [{ titulo: 'Linha', largura: 52 }, { titulo: ateMes < 12 ? `Até ao mês ${ateMes}` : 'Ano completo', tipo: 'euro', largura: 18 }, { titulo: 'Previsão fim do ano', tipo: 'euro', largura: 20 }],
      linhas: [
        ['Faturado', r.faturado, prev?.base.faturado], ['Outros proveitos', r.outrosProveitos, prev?.base.outrosProveitos], ['Falta faturar (adjudicado)', null, prev?.porFaturar],
        ['Despesas fixas e pessoal', -r.fixas, prev ? -prev.base.fixas : null], ['Despesas gerais', -r.gerais, prev ? -prev.base.gerais : null],
        ['Despesas de projetos', -r.projetos, prev ? -(prev.base.projetos + prev.despesasPorFazer) : null], [`${r.nomeSocios} · despesas pagas pelos sócios`, -r.socios, prev ? -prev.base.socios : null],
        ['Amortizações', -r.amortizacoes, prev ? -prev.base.amortizacoes : null], ['Resultado antes de IRC', r.resultado, prev?.resultado],
        ['IRC (taxa PME)', -r.irc.pme, prev ? -prev.irc.pme : null], ['IRC (taxa geral)', -r.irc.excedente, prev ? -prev.irc.excedente : null], ['Derrama', -r.irc.derrama, prev ? -prev.irc.derrama : null],
        ['Resultado líquido', r.liquido, prev?.liquido], ['Pagamentos por conta já feitos', r.taxas.pagamentosPorConta ?? 0, prev ? r.taxas.pagamentosPorConta ?? 0 : null],
        ['Investimento pago pela Casota', r.investimento.casota, null], ['Investimento suportado pelos sócios', r.investimento.socios, null],
      ] };
    const cats: Folha = { nome: 'Despesas por categoria', colunas: [{ titulo: 'Categoria', largura: 26 }, { titulo: 'Subcategoria', largura: 26 }, { titulo: 'Despesas', tipo: 'numero' }, { titulo: 'Valor', tipo: 'euro' }],
      linhas: r.porCategoria.flatMap((c) => [[c.nome, '', c.n, c.total], ...(c.subs.length > 1 || (c.subs[0] && c.subs[0].nome !== '—') ? c.subs.map((x) => [c.nome, x.nome === '—' ? 'sem subcategoria' : x.nome, x.n, x.total]) : [])]) };
    const outros: Folha = { nome: 'Outros proveitos', colunas: [{ titulo: 'Data', tipo: 'data' }, { titulo: 'Entidade' }, { titulo: 'Descrição', largura: 40 }, { titulo: 'Valor', tipo: 'euro' }, { titulo: 'Projeto associado', largura: 30 }, { titulo: 'Observações', largura: 40 }],
      linhas: r.outros.map((o) => [o.data, o.entidade, o.descricao, o.valor, o.projeto?.nome ?? '', o.observacoes]) };
    const bens: Folha = { nome: 'Amortizações', colunas: [{ titulo: 'Bem', largura: 40 }, { titulo: 'Início', tipo: 'data' }, { titulo: 'Valor', tipo: 'euro' }, { titulo: 'Vida (anos)', tipo: 'numero' }, { titulo: 'Pago por' }, { titulo: 'Estado' }, { titulo: `Amortização ${ano}`, tipo: 'euro' }],
      linhas: r.bens.map((b) => [b.descricao, b.inicio, b.valor, b.vida, b.socio ? 'Sócios' : 'Casota', b.provisorio ? 'Provisório' : 'Inventário', b.amortizacao]) };
    return respostaXlsx(`Casota - Exercício ${ano}.xlsx`, [resumo, cats, outros, bens]);
  }

  return new Response('Exportação desconhecida', { status: 404 });
}
