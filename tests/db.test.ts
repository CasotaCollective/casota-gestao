import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { unaccent } from '@electric-sql/pglite/contrib/unaccent';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { readFileSync, existsSync } from 'node:fs';
import { lerSaft, descodificar } from '../src/lib/saft';

const mig = (f: string) => readFileSync(new URL(`../supabase/migrations/${f}`, import.meta.url), 'utf8');
const SOCIO = '00000000-0000-0000-0000-000000000001', COLAB = '00000000-0000-0000-0000-000000000002';
let db: PGlite;

// Simula o que o Supabase já traz: papéis anon/authenticated e auth.uid()
const SUPABASE_STUB = `
  create role anon; create role authenticated; create schema auth; create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to authenticated; grant usage on schema extensions to authenticated;`;

async function como(uid: string | null, sql: string, params: unknown[] = []) {
  await db.exec(uid ? `set role authenticated; set request.jwt.claim.sub = '${uid}';` : `reset role;`);
  try { return await db.query(sql, params); } finally { await db.exec('reset role;'); }
}

beforeAll(async () => {
  db = await PGlite.create({ extensions: { unaccent, pg_trgm } });
  await db.exec('create schema if not exists extensions;' + SUPABASE_STUB);
  await db.exec(mig('0001_base.sql'));
  await db.exec(mig('0002_acessos.sql'));
  await db.exec(mig('0003_tipo_direitos_casota.sql'));
  await db.exec(mig('0004_contas_equipa.sql'));
  await db.exec(mig('0005_app_horas_despesas.sql'));
  await db.exec(mig('0006_supervisao_categorias.sql'));
  await db.exec(mig('0007_possivel_investimento.sql'));
  await db.exec(mig('0008_orcamentos.sql'));
  await db.exec(mig('0009_direitos_cliente.sql'));
  await db.exec(mig('0010_proposta.sql'));
  await db.exec(mig('0011_importacao_2026.sql'));
  await db.exec(mig('0012_banco_ofertas.sql'));
  await db.exec(mig('0013_banco_privado.sql'));
  await db.exec(mig('0014_fecho_faturacao.sql'));
  await db.exec(mig('0015_agregados.sql'));
  await db.exec(mig('0016_despesas_fixas.sql'));
  await db.exec(mig('0017_pesquisa_sem_acentos.sql'));
  await db.exec(mig('0018_projetos_exercicio.sql'));
  await db.exec(mig('0019_categorias_permutas_ss.sql'));
  await db.exec(mig('0020_ativos_contabilidade.sql'));
  await db.exec(mig('0021_producao.sql'));
  await db.exec(mig('0022_calendario_casting.sql'));
  await db.exec(`
    insert into pessoa (id, nome, perfil, auth_user_id) values
      (gen_random_uuid(), 'Miguel', 'socio', '${SOCIO}'), (gen_random_uuid(), 'Adriana', 'colaboradora', '${COLAB}');
    insert into custo_hora (valor, inicio) values (24, '2027-01-01');
    insert into projeto (id, nome, exercicio_origem) values ('PROJ-2027-0001-MARE-ALTA', 'Videoclipe Maré Alta', 2027);
    insert into ativo (id, descricao, valor, vida_anos, inicio) values ('A1', 'Microfone', 763.41, 4, '2027-02-10');
    insert into despesa (id, data, descricao, total, regime_iva, custo_liquido, categoria, tipo, projeto_id)
      values ('D1', '2027-02-04', 'Atores', 1300, 'Sem IVA / Isento', 1300, 'Subcontratações', 'pago_pela_casota', 'PROJ-2027-0001-MARE-ALTA');
    insert into despesa (id, data, descricao, total, regime_iva, custo_liquido, categoria, tipo, tratamento, anos_amortizacao, pago_por_pessoa)
      values ('D2', '2027-03-08', 'Telemóvel', 899, '23% · deduz 100%', 730.89, 'Equipamento', 'suportado_por_socio', 'investimento', 3, (select id from pessoa where nome='Miguel'));`);
});

describe('pesquisa sem acentos', () => {
  it('a coluna pesquisa da despesa e das horas fica sem acentos nem maiúsculas, igual à normalização da app', async () => {
    await db.query(`update despesa set fornecedor_texto = 'Galp Leiria', observacoes = 'Gasóleo — João' where id = 'D1'`);
    const r = await db.query<{ pesquisa: string }>(`select pesquisa from despesa where id = 'D1'`);
    expect(r.rows[0].pesquisa).toBe('d1 atores galp leiria gasoleo joao subcontratacoes');
    const { palavras } = await import('../src/lib/pesquisa');
    for (const w of palavras('GASOLEO joão')) expect(r.rows[0].pesquisa).toContain(w);
  });
  it('realça a palavra encontrada mesmo com acentos no texto', async () => {
    const { realces, palavras } = await import('../src/lib/pesquisa');
    expect(realces('Reunião com o João', palavras('joao reuniao')).filter((x) => x.on).map((x) => x.t)).toEqual(['Reunião', 'João']);
  });
});

describe('base de dados: integridade', () => {
  it('não deixa criar «videoclipe maré-alta» se já existe «Videoclipe Maré Alta»', async () => {
    await expect(db.query(`insert into projeto (id, nome, exercicio_origem) values ('P-X', 'videoclipe  MARE-alta', 2027)`)).rejects.toThrow(/projeto_nome_unico/);
  });
  it('horas: ou projeto ou atividade, nunca texto livre; registar de novo o mesmo bloco é recusado (soma-se na app)', async () => {
    const p = (await db.query<{ id: string }>(`select id from pessoa where nome='Adriana'`)).rows[0].id;
    await db.query(`insert into registo_horas (pessoa_id, data, horas, projeto_id, fase) values ($1, '2027-01-05', 2, 'PROJ-2027-0001-MARE-ALTA', 'Produção')`, [p]);
    await expect(db.query(`insert into registo_horas (pessoa_id, data, horas, projeto_id, fase) values ($1, '2027-01-05', 1, 'PROJ-2027-0001-MARE-ALTA', 'Produção')`, [p])).rejects.toThrow(/um_bloco_por_dia/);
    await expect(db.query(`insert into registo_horas (pessoa_id, data, horas) values ($1, '2027-01-05', 1)`, [p])).rejects.toThrow(/check/);
  });
  it('versão fechada é imutável e só uma opção pode ser adjudicada', async () => {
    await db.exec(`
      insert into orcamento (id, projeto_id) values ('ORC-1', 'PROJ-2027-0001-MARE-ALTA');
      insert into orcamento_versao (id, orcamento_id, opcao, versao, custo_hora) values ('ORC-1-A-V01', 'ORC-1', 'A', 1, 24), ('ORC-1-B-V01', 'ORC-1', 'B', 1, 24);
      insert into orcamento_linha (versao_id, ordem, servico, fase, tipo, preco_aplicado) values ('ORC-1-A-V01', 1, 'Edição vídeo', 'Pós-produção', 'Trabalho interno', 35);
      update orcamento_versao set estado = 'adjudicado' where id = 'ORC-1-A-V01';`);
    await expect(db.query(`update orcamento_linha set preco_aplicado = 40 where versao_id = 'ORC-1-A-V01'`)).rejects.toThrow(/está fechada/);
    await expect(db.query(`update orcamento_versao set estado = 'adjudicado' where id = 'ORC-1-B-V01'`)).rejects.toThrow(/uma_opcao_adjudicada/);
  });
  it('pagamentos de sócios não têm projeto', async () => {
    await expect(db.query(`insert into despesa (id, data, descricao, total, regime_iva, custo_liquido, categoria, tipo, projeto_id, pago_por_pessoa)
      values ('D9', '2027-03-01', 'x', 10, 'Sem IVA / Isento', 10, 'Outros', 'suportado_por_socio', 'PROJ-2027-0001-MARE-ALTA', (select id from pessoa limit 1))`)).rejects.toThrow(/check/);
  });
  it('IBAN inválido é recusado', async () => {
    await expect(db.query(`insert into pessoa_externa (nome, iban) values ('Rita', 'PT50 1234')`)).rejects.toThrow(/check/);
    await db.query(`insert into pessoa_externa (nome, iban) values ('Rita', 'PT50 0002 0123 1234 5678 9015 4')`);
  });
});

describe('base de dados: acessos por perfil', () => {
  it('sócio vê tudo', async () => {
    expect((await como(SOCIO, 'select id from despesa')).rows).toHaveLength(2);
    expect((await como(SOCIO, 'select id from ativo')).rows).toHaveLength(1);
    expect((await como(SOCIO, 'select * from custo_hora')).rows).toHaveLength(1);
  });
  it('colaboradora vê despesas de projetos, mas não pagamentos de sócios, ativos, custos/hora nem orçamentos', async () => {
    expect((await como(COLAB, 'select id from despesa')).rows.map((r: any) => r.id)).toEqual(['D1']);
    expect((await como(COLAB, 'select id from ativo')).rows).toHaveLength(0);
    expect((await como(COLAB, 'select * from custo_hora')).rows).toHaveLength(0);
    expect((await como(COLAB, 'select * from orcamento_versao')).rows).toHaveLength(0);
  });
  it('colaboradora só regista horas em seu nome', async () => {
    const adriana = (await db.query<{ id: string }>(`select id from pessoa where nome='Adriana'`)).rows[0].id;
    const miguel = (await db.query<{ id: string }>(`select id from pessoa where nome='Miguel'`)).rows[0].id;
    await expect(como(COLAB, `insert into registo_horas (pessoa_id, data, horas, projeto_id, fase) values ($1, '2027-01-06', 2, 'PROJ-2027-0001-MARE-ALTA', 'Produção')`, [miguel])).rejects.toThrow(/row-level security/);
    await como(COLAB, `insert into registo_horas (pessoa_id, data, horas, projeto_id, fase) values ($1, '2027-01-06', 2, 'PROJ-2027-0001-MARE-ALTA', 'Produção')`, [adriana]);
  });
  it('colaboradora não lança despesas “suportado por sócio” nem investimentos', async () => {
    const adriana = (await db.query<{ id: string }>(`select id from pessoa where nome='Adriana'`)).rows[0].id;
    await expect(como(COLAB, `insert into despesa (id, data, descricao, total, regime_iva, custo_liquido, categoria, tipo, tratamento, anos_amortizacao, projeto_id, criado_por)
      values ('D7', '2027-03-01', 'x', 10, 'Sem IVA / Isento', 10, 'Outros', 'pago_pela_casota', 'investimento', 3, 'PROJ-2027-0001-MARE-ALTA', $1)`, [adriana])).rejects.toThrow(/row-level security/);
    await como(COLAB, `insert into despesa (id, data, descricao, total, regime_iva, custo_liquido, categoria, tipo, projeto_id, criado_por)
      values ('D8', '2027-03-01', 'Almoço equipa', 12.5, 'Sem IVA / Isento', 12.5, 'Alimentação', 'pago_pela_casota', 'PROJ-2027-0001-MARE-ALTA', $1)`, [adriana]);
  });
  it('sem sessão (anon) não vê nada', async () => {
    await db.exec(`set role anon;`);
    await expect(db.query('select * from despesa')).rejects.toThrow(/permission denied/);
    await db.exec('reset role;');
  });
});

describe('contas da equipa', () => {
  it('uma conta nova do Supabase Auth liga-se à pessoa pelo email (sem distinguir maiúsculas)', async () => {
    await db.exec(`insert into pessoa (nome, perfil, email) values ('Teste Email', 'socio', 'teste@casota.pt')`);
    await db.exec(`insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000aa', 'Teste@Casota.pt')`);
    const r = await db.query<{ auth_user_id: string }>(`select auth_user_id from pessoa where nome = 'Teste Email'`);
    expect(r.rows[0].auth_user_id).toBe('00000000-0000-0000-0000-0000000000aa');
  });
  it('um email que não é da equipa não fica ligado a ninguém', async () => {
    await db.exec(`insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000bb', 'estranho@exemplo.com')`);
    const r = await db.query(`select 1 from pessoa where auth_user_id = '00000000-0000-0000-0000-0000000000bb'`);
    expect(r.rows.length).toBe(0);
  });
});

describe('funções da app', () => {
  it('criar projeto: igual é recusado, parecido pergunta, forçado cria com ID automático', async () => {
    await expect(como(COLAB, `select public.criar_projeto('VIDEOCLIPE mare-alta')`)).rejects.toThrow(/Já existe um projeto/);
    const p = await como(COLAB, `select public.criar_projeto('Videoclipe Maré Alto') r`);
    expect(JSON.stringify((p.rows[0] as any).r)).toContain('parecidos');
    const ano = new Date().getFullYear();
    const n = await como(COLAB, `select public.criar_projeto('Videoclipe Maré Alto', true) r`);
    expect((n.rows[0] as any).r.id).toBe(`PROJ-${ano}-0001-VIDEOCLIPE-MARE-ALTO`);
    const q = await como(COLAB, `select public.criar_projeto('Documentário Serra da Estrela') r`);
    expect((q.rows[0] as any).r.id).toBe(`PROJ-${ano}-0002-DOCUMENTARIO-SERRA-DA-ESTRELA`);
    const quem = await db.query<{ nome: string }>(`select pe.nome from projeto p join pessoa pe on pe.id = p.criado_por where p.id = $1`, [`PROJ-${ano}-0002-DOCUMENTARIO-SERRA-DA-ESTRELA`]);
    expect(quem.rows[0].nome).toBe('Adriana');
  });
  it('registar horas no mesmo projeto, dia e fase soma ao bloco existente e junta a tarefa', async () => {
    await como(COLAB, `select public.registar_horas('2027-01-06', 2, 'PROJ-2027-0001-MARE-ALTA', null, 'Pós-produção', 'Montagem')`);
    await como(COLAB, `select public.registar_horas('2027-01-06', 1.5, 'PROJ-2027-0001-MARE-ALTA', null, 'Pós-produção', 'Cor')`);
    const r = await como(COLAB, `select horas, tarefa from registo_horas where data = '2027-01-06' and fase = 'Pós-produção'`);
    expect(r.rows.length).toBe(1);
    expect(Number((r.rows[0] as any).horas)).toBe(3.5);
    expect((r.rows[0] as any).tarefa).toBe('Montagem · Cor');
  });
  it('uma conta sem pessoa ligada não regista horas', async () => {
    await expect(como('00000000-0000-0000-0000-0000000000cc', `select public.registar_horas('2027-01-06', 1, 'PROJ-2027-0001-MARE-ALTA', null, 'Produção')`)).rejects.toThrow(/não está ligada/);
  });
  it('despesa nova recebe ID D-ano-número e fica com quem a lançou', async () => {
    await como(COLAB, `insert into despesa (data, descricao, total, regime_iva, custo_liquido, categoria, tipo, projeto_id)
      values ('2027-01-07', 'Catering', 120, '23% · deduz 100%', 97.56, 'Alimentação', 'pago_pela_casota', 'PROJ-2027-0001-MARE-ALTA')`);
    const r = await db.query<{ id: string; nome: string }>(`select d.id, p.nome from despesa d join pessoa p on p.id = d.criado_por where d.descricao = 'Catering'`);
    expect(r.rows[0]).toEqual({ id: 'D-2027-0001', nome: 'Adriana' });
  });
});

describe('supervisão e categorias', () => {
  it('um sócio regista horas por outra pessoa e fica registado quem alterou; a colaboradora não pode', async () => {
    const adriana = (await db.query<{ id: string }>(`select id from pessoa where nome='Adriana'`)).rows[0].id;
    const miguel = (await db.query<{ id: string }>(`select id from pessoa where nome='Miguel'`)).rows[0].id;
    await como(SOCIO, `select public.registar_horas('2027-01-08', 2, 'PROJ-2027-0001-MARE-ALTA', null, 'Produção', 'Corrigido pelo Miguel', $1)`, [adriana]);
    const r = await db.query<{ atualizado_por: string }>(`select atualizado_por from registo_horas where pessoa_id = $1 and data = '2027-01-08'`, [adriana]);
    expect(r.rows[0].atualizado_por).toBe(miguel);
    await expect(como(COLAB, `select public.registar_horas('2027-01-08', 2, 'PROJ-2027-0001-MARE-ALTA', null, 'Produção', null, $1)`, [miguel])).rejects.toThrow(/Só os sócios/);
  });
  it('criar categoria interna: recusa nomes repetidos (sem acentos/maiúsculas) e cria com ID legível', async () => {
    const r = await como(COLAB, `select public.criar_atividade('Formação interna') r`);
    expect((r.rows[0] as any).r).toEqual({ id: 'formacao_interna', nome: 'FORMAÇÃO INTERNA' });
    await expect(como(COLAB, `select public.criar_atividade('formacao  INTERNA')`)).rejects.toThrow(/Já existe a categoria/);
  });
  it('categorias de despesa: lista inicial e a colaboradora pode acrescentar', async () => {
    await como(COLAB, `insert into categoria_despesa (nome) values ('Transportes')`);
    const r = await como(COLAB, `select count(*)::int n from categoria_despesa`);
    expect((r.rows[0] as any).n).toBe(15);
    await expect(como(COLAB, `insert into categoria_despesa (nome) values ('transportes')`)).rejects.toThrow(/nome_norm/);
  });
});

describe('possível investimento', () => {
  it('a colaboradora assinala; não consegue lançar como investimento; o sócio converte', async () => {
    await como(COLAB, `insert into despesa (data, descricao, total, regime_iva, custo_liquido, categoria, tipo, projeto_id, possivel_investimento)
      values ('2027-01-09', 'Microfone', 300, '23% · deduz 100%', 243.90, 'Equipamento', 'pago_pela_casota', 'PROJ-2027-0001-MARE-ALTA', true)`);
    await expect(como(COLAB, `insert into despesa (data, descricao, total, regime_iva, custo_liquido, categoria, tipo, projeto_id, tratamento, anos_amortizacao)
      values ('2027-01-09', 'Câmara', 3000, '23% · deduz 100%', 2439.02, 'Equipamento', 'pago_pela_casota', 'PROJ-2027-0001-MARE-ALTA', 'investimento', 4)`)).rejects.toThrow(/row-level security/);
    await como(SOCIO, `update despesa set tratamento = 'investimento', anos_amortizacao = 4, possivel_investimento = false where descricao = 'Microfone'`);
    const r = await db.query<{ tratamento: string }>(`select tratamento from despesa where descricao = 'Microfone'`);
    expect(r.rows[0].tratamento).toBe('investimento');
  });
});

describe('orçamentos', () => {
  const L = (servico: string, preco: number, extra: Record<string, unknown> = {}) => ({ ordem: 1, servico, categoria: 'X', fase: 'Produção', tipo: 'Trabalho interno', unidade: 'Hora', equipa: 1, quantidade: 2, preco_aplicado: preco, horas_pessoa: 2, ...extra });
  it('criar, guardar, finalizar, revisão substitui a anterior, opção B, adjudicar uma só', async () => {
    const ano = new Date().getFullYear();
    await expect(como(COLAB, `select public.criar_orcamento('PROJ-2027-0001-MARE-ALTA')`)).rejects.toThrow(/Só os sócios/);
    const v1 = ((await como(SOCIO, `select public.criar_orcamento('PROJ-2027-0001-MARE-ALTA', null, 0.05, 0) v`)).rows[0] as any).v;
    expect(v1).toBe(`ORC-${ano}-0001-VIDEOCLIPE-MARE-ALTA-V01`);
    await como(SOCIO, `select public.guardar_versao($1, $2, $3)`, [v1, JSON.stringify({ imprevistos_pct: 0.1, nome_opcao: 'Completa' }), JSON.stringify([L('Edição vídeo', 35), L('Realização', 40)])]);
    const n = await db.query<{ n: number }>(`select count(*)::int n from orcamento_linha where versao_id = $1`, [v1]);
    expect(n.rows[0].n).toBe(2);
    await como(SOCIO, `select public.mudar_estado_versao($1, 'finalizado')`, [v1]);
    await expect(como(SOCIO, `select public.guardar_versao($1, '{}', '[]')`, [v1])).rejects.toThrow(/fechada/);
    await como(SOCIO, `select public.mudar_estado_versao($1, 'enviado')`, [v1]);
    const v2 = ((await como(SOCIO, `select public.nova_versao($1, false, 'Cliente pediu menos dias') v`, [v1])).rows[0] as any).v;
    expect(v2).toBe(`ORC-${ano}-0001-VIDEOCLIPE-MARE-ALTA-V02`);
    await como(SOCIO, `select public.mudar_estado_versao($1, 'finalizado')`, [v2]);
    const e1 = await db.query<{ estado: string }>(`select estado from orcamento_versao where id = $1`, [v1]);
    expect(e1.rows[0].estado).toBe('substituido');
    const b = ((await como(SOCIO, `select public.nova_versao($1, true) v`, [v2])).rows[0] as any).v;
    expect(b).toBe(`ORC-${ano}-0001-VIDEOCLIPE-MARE-ALTA-B-V01`);
    await como(SOCIO, `select public.mudar_estado_versao($1, 'finalizado')`, [b]);
    await como(SOCIO, `select public.mudar_estado_versao($1, 'adjudicado')`, [v2]);
    const eb = await db.query<{ estado: string }>(`select estado from orcamento_versao where id = $1`, [b]);
    expect(eb.rows[0].estado).toBe('perdido');
    const pj = await db.query<{ estado: string }>(`select estado from projeto where id = 'PROJ-2027-0001-MARE-ALTA'`);
    expect(pj.rows[0].estado).toBe('adjudicado');
    await expect(como(SOCIO, `select public.mudar_estado_versao($1, 'rascunho')`, [v2])).rejects.toThrow(/Não é possível/);
  });
  it('mudar o nome do projeto mantém o ID e guarda o nome antigo', async () => {
    await como(SOCIO, `select public.renomear_projeto('PROJ-2027-0001-MARE-ALTA', 'Videoclipe Maré Alta (Rui Lima)')`);
    const r = await db.query<{ nome: string }>(`select nome from projeto where id = 'PROJ-2027-0001-MARE-ALTA'`);
    expect(r.rows[0].nome).toBe('Videoclipe Maré Alta (Rui Lima)');
    const a = await db.query(`select 1 from projeto_alias where texto = 'Videoclipe Maré Alta' and projeto_id = 'PROJ-2027-0001-MARE-ALTA'`);
    expect(a.rows.length).toBe(1);
    await expect(como(SOCIO, `select public.renomear_projeto('PROJ-2027-0001-MARE-ALTA', 'Videoclipe Maré Alto')`)).rejects.toThrow(/Já existe/);
  });
});

describe('direitos e cliente', () => {
  it('guarda direitos com titular/duração/território, copia-os na revisão e liga o cliente', async () => {
    const v = ((await como(SOCIO, `select public.criar_orcamento('PROJ-2027-0001-MARE-ALTA') v`)).rows[0] as any).v;
    const orc = (await db.query<{ orcamento_id: string }>(`select orcamento_id from orcamento_versao where id = $1`, [v])).rows[0].orcamento_id;
    await como(SOCIO, `select public.guardar_versao($1, $2, $3)`, [v, JSON.stringify({ descricao: 'Videoclipe de 3 minutos' }), JSON.stringify([
      { ordem: 1, servico: 'Direitos TV', fase: 'Direitos / licenciamento', tipo: 'Direitos Casota', unidade: 'Licença', preco_aplicado: 1500, direitos_titular: 'Casota', direitos_meses: 24, direitos_territorio: 'Portugal' },
      { ordem: 2, servico: 'Direitos TV', fase: 'Direitos / licenciamento', tipo: 'Direitos terceiros', unidade: 'Licença', preco_aplicado: 400, direitos_titular: 'Ana Silva', direitos_meses: 24, direitos_territorio: 'Portugal' },
    ])]);
    await como(SOCIO, `select public.mudar_estado_versao($1, 'finalizado')`, [v]);
    const v2 = ((await como(SOCIO, `select public.nova_versao($1) v`, [v])).rows[0] as any).v;
    const r = await db.query<{ direitos_titular: string; direitos_meses: number }>(`select direitos_titular, direitos_meses from orcamento_linha where versao_id = $1 order by ordem`, [v2]);
    expect(r.rows.map((x) => x.direitos_titular)).toEqual(['Casota', 'Ana Silva']);
    const d = await db.query<{ descricao: string }>(`select descricao from orcamento_versao where id = $1`, [v2]);
    expect(d.rows[0].descricao).toBe('Videoclipe de 3 minutos');
    await como(SOCIO, `select public.guardar_cliente_orcamento($1, $2)`, [orc, JSON.stringify({ nome: 'Rui Lima', nif: '123456789', email: 'rui@exemplo.pt' })]);
    const c = await db.query<{ nome: string; email: string }>(`select c.nome, c.email from orcamento o join cliente c on c.id = o.cliente_id where o.id = $1`, [orc]);
    expect(c.rows[0]).toEqual({ nome: 'Rui Lima', email: 'rui@exemplo.pt' });
  });
});

describe('proposta', () => {
  it('guarda o título do serviço e o texto dos direitos e copia-os na revisão', async () => {
    const v = ((await como(SOCIO, `select public.criar_orcamento('PROJ-2027-0001-MARE-ALTA') v`)).rows[0] as any).v;
    await como(SOCIO, `select public.guardar_versao($1, $2, $3)`, [v, JSON.stringify({ servico_proposta: 'Campanha para TV', texto_direitos: 'Com direitos TV por 1 ano' }),
      JSON.stringify([{ ordem: 1, servico: 'Edição vídeo', fase: 'Pós-produção', tipo: 'Trabalho interno', preco_aplicado: 35 }])]);
    await como(SOCIO, `select public.mudar_estado_versao($1, 'finalizado')`, [v]);
    const v2 = ((await como(SOCIO, `select public.nova_versao($1) v`, [v])).rows[0] as any).v;
    const r = await db.query<{ servico_proposta: string; texto_direitos: string }>(`select servico_proposta, texto_direitos from orcamento_versao where id = $1`, [v2]);
    expect(r.rows[0]).toEqual({ servico_proposta: 'Campanha para TV', texto_direitos: 'Com direitos TV por 1 ano' });
  });
});

describe('banco de horas privado', () => {
  it('a colaboradora não vê pagamentos nem ofertas, mas sabe quanto desconta no banco', async () => {
    const adriana = (await db.query<{ id: string }>(`select id from pessoa where nome='Adriana'`)).rows[0].id;
    await db.exec(`insert into movimento_banco (pessoa_id, data, horas, tipo, valor_hora) values ('${adriana}', '2027-02-28', 6, 'pagamento', 5);
      insert into horas_oferecidas (pessoa_id, projeto_id, horas, data) values ('${adriana}', 'PROJ-2027-0001-MARE-ALTA', 2, '2027-03-01');`);
    expect((await como(COLAB, `select * from movimento_banco`)).rows.length).toBe(0);
    expect((await como(COLAB, `select * from horas_oferecidas`)).rows.length).toBe(0);
    expect(Number(((await como(COLAB, `select public.banco_descontos($1, 2027) d`, [adriana])).rows[0] as any).d)).toBe(8);
    const miguel = (await db.query<{ id: string }>(`select id from pessoa where nome='Miguel'`)).rows[0].id;
    expect(((await como(COLAB, `select public.banco_descontos($1, 2027) d`, [miguel])).rows[0] as any).d).toBeNull();
  });
});

describe('fecho do mês', () => {
  it('grava o fecho e o pagamento; não deixa fechar duas vezes; reabrir apaga ambos', async () => {
    const adriana = (await db.query<{ id: string }>(`select id from pessoa where nome='Adriana'`)).rows[0].id;
    const p = { extra_semanal: 3, horas_fim_semana: 8, banco_antes: 30, horas_pagas: 9, valor_hora_pago: 5, valor_hora_fds: 10, valor_horas: 45, suplemento_fds: 80, total_a_pagar: 125 };
    await expect(como(COLAB, `select public.registar_fecho($1, '2027-01-01', $2)`, [adriana, JSON.stringify(p)])).rejects.toThrow(/Só os sócios/);
    const id = ((await como(SOCIO, `select public.registar_fecho($1, '2027-01-01', $2) id`, [adriana, JSON.stringify(p)])).rows[0] as any).id;
    const m = await db.query<{ horas: string; data: string }>(`select horas, data::text from movimento_banco where fecho_id = $1`, [id]);
    expect(m.rows[0]).toEqual({ horas: '9.00', data: '2027-01-31' });
    await expect(como(SOCIO, `select public.registar_fecho($1, '2027-01-01', $2)`, [adriana, JSON.stringify(p)])).rejects.toThrow(/já está fechado/);
    await como(SOCIO, `select public.reabrir_fecho($1)`, [id]);
    expect((await db.query(`select 1 from movimento_banco where fecho_id = $1`, [id])).rows.length).toBe(0);
  });
});

const saft = new URL('./fixtures/saft_2026.xml', import.meta.url);
describe.runIf(existsSync(saft))('faturação: importar SAF-T', () => {
  it('importa, volta a importar sem duplicar, mantém o projeto atribuído e sugere projetos', async () => {
    const s = lerSaft(descodificar(new Uint8Array(readFileSync(saft))));
    const dados = JSON.stringify({ ...s, ficheiro: 'teste.xml', sha256: 'x' });
    await expect(como(COLAB, `select public.importar_saft($1)`, [dados])).rejects.toThrow(/Só os sócios/);
    const r1 = ((await como(SOCIO, `select public.importar_saft($1) r`, [dados])).rows[0] as any).r;
    expect(r1).toMatchObject({ novas: 75, atualizadas: 0 });
    await como(SOCIO, `insert into fatura_projeto values ('FT 2026/2', 'PROJ-2027-0001-MARE-ALTA', 350)`);
    const r2 = ((await como(SOCIO, `select public.importar_saft($1) r`, [dados])).rows[0] as any).r;
    expect(r2).toMatchObject({ novas: 0, atualizadas: 75, recebimentos: 0 });
    expect((await db.query(`select 1 from fatura_projeto where fatura_id = 'FT 2026/2'`)).rows.length).toBe(1);
    expect(Number(Object.values((await db.query(`select sum(base) from fatura where not anulada`)).rows[0] as object)[0])).toBeCloseTo(407849.08, 2);
    expect(Number(Object.values((await db.query(`select count(*) from cliente where saft_id is not null`)).rows[0] as object)[0])).toBe(30);
    await como(SOCIO, `select * from public.sugestoes_faturas()`);   // corre sem erros
  });
});

describe('somas na base de dados', () => {
  it('horas por dia e agrupadas respeitam o perfil', async () => {
    const adriana = (await db.query<{ id: string }>(`select id from pessoa where nome='Adriana'`)).rows[0].id;
    const d = await como(COLAB, `select * from public.horas_por_dia($1, '2027-01-01', '2027-12-31')`, [adriana]);
    expect(d.rows.length).toBeGreaterThan(0);
    const g = await como(COLAB, `select * from public.horas_agrupadas('2027-01-01', '2027-12-31')`);
    const s = await como(SOCIO, `select * from public.horas_agrupadas('2027-01-01', '2027-12-31')`);
    expect(s.rows.length).toBeGreaterThanOrEqual(g.rows.length);
  });
});

describe('despesas fixas', () => {
  it('só os sócios veem e mexem', async () => {
    await como(SOCIO, `insert into despesa_fixa (grupo, categoria, descricao, periodicidade, valor, inicio) values ('estrutura', 'Seguros', 'Seguro teste', 'anual', 100, '2027-03-01')`);
    expect((await como(COLAB, `select * from despesa_fixa`)).rows.length).toBe(0);
    expect((await como(SOCIO, `select * from despesa_fixa`)).rows.length).toBe(1);
  });
});
