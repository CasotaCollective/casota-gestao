-- Importação de 2026 · 5 · Despesas fixas e pessoal (46 linhas, 24 valores reais mensais). Pode correr mais do que uma vez.
-- Nunca apaga nem substitui linhas (ou valores reais) mexidas na app.
begin;
create temp table fix_manter on commit drop as
select f.id from despesa_fixa f where f.origem = 'migracao_2026'
  and (f.editado_na_app is not null or exists (select 1 from despesa_fixa_valor v where v.fixa_id = f.id and v.editado_na_app is not null));
delete from despesa_fixa_valor where fixa_id in (select id from despesa_fixa where origem = 'migracao_2026' and id not in (select id from fix_manter));
delete from despesa_fixa where origem = 'migracao_2026' and id not in (select id from fix_manter);
insert into despesa_fixa (grupo, categoria, descricao, pessoas, n_pessoas, periodicidade, valor, inicio, fim, sujeito_ss, taxa_ss, taxa_ss_fim, observacoes, origem, criado_por)
select grupo, categoria, descricao, pessoas, n::numeric, periodicidade, valor::numeric, inicio::date, fim::date, ss::boolean, taxa::numeric,
  case when taxa::numeric = 0.11875 then '2031-06-30'::date end, obs, 'migracao_2026', null from (values
('estrutura', 'Renda / Espaço de trabalho', 'SERRA', null, 1.0, 'mensal', 87.5, '2026-01-01', null, false, null, null),
('estrutura', 'Subscrições / Software', 'Vimeo', null, 1.0, 'mensal', 7.5, '2026-01-01', null, false, null, null),
('estrutura', 'Subscrições / Software', 'Google Work Casota', null, 1.0, 'mensal', 16.2, '2026-01-01', null, false, null, null),
('estrutura', 'Subscrições / Software', 'Google Work Adriana', null, 1.0, 'mensal', 0.49, '2026-08-20', null, false, null, null),
('estrutura', 'Contabilidade / Administrativo', 'Formeciga', null, 1.0, 'mensal', 150.0, '2026-01-01', null, false, null, null),
('estrutura', 'Contabilidade / Administrativo', 'Toconline', null, 1.0, 'mensal', 11.07, '2026-01-01', null, false, null, null),
('estrutura', 'Subscrições / Software', 'Plugins', null, 1.0, 'mensal', 8.16667, '2026-01-01', null, false, null, null),
('estrutura', 'Contabilidade / Administrativo', 'BPI', null, 1.0, 'mensal', 8.67, '2026-01-01', null, false, null, null),
('estrutura', 'Subscrições / Software', 'ChatGPT', null, 1.0, 'mensal', 20.0, '2026-01-01', null, false, null, null),
('estrutura', 'Contabilidade / Administrativo', 'RCBE', null, 1.0, 'anual', 40.0, '2026-04-01', '2026-04-01', false, null, null),
('estrutura', 'Subscrições / Software', 'Squarespace', null, 1.0, 'anual', 132.0, '2026-01-01', null, false, null, null),
('estrutura', 'Subscrições / Software', 'PTisp', null, 1.0, 'anual', 18.5, '2026-06-10', '2027-06-10', false, null, null),
('estrutura', 'Seguros', 'Seguro Estágio 1', null, 1.0, 'semestral', 76.02, '2026-01-04', '2026-06-12', false, null, null),
('estrutura', 'Seguros', 'Seguro Estágio 2', null, 1.0, 'mensal', 33.63, '2026-06-12', '2026-07-04', false, null, null),
('estrutura', 'Saúde e Segurança no Trabalho', 'Estágio Adriana', null, 1.0, 'semestral', 30.5, '2026-01-04', '2026-06-12', false, null, null),
('estrutura', 'Saúde e Segurança no Trabalho', 'Interprev Sócios', null, 1.0, 'anual', 698.0, '2026-07-04', '2027-07-04', false, null, null),
('estrutura', 'Seguros', 'Seguro Acidentes Trabalho Sócios Álavro', null, 1.0, 'mensal', 101.61, '2026-01-01', '2026-01-31', false, null, null),
('estrutura', 'Seguros', 'Seguro Acidentes Trabalho Sócios Álavro', null, 1.0, 'mensal', 102.04, '2026-02-01', '2026-02-28', false, null, null),
('estrutura', 'Seguros', 'Seguro Acidentes Trabalho Sócios Álavro', null, 1.0, 'mensal', 105.08, '2026-03-01', '2026-07-31', false, null, null),
('estrutura', 'Seguros', 'Seguros (sem nome)', null, 1.0, 'mensal', 46.2, '2026-08-01', '2026-08-31', false, null, null),
('estrutura', 'Seguros', 'Seguro Acidentes Trabalho Todos Novo', null, 1.0, 'mensal', 46.13, '2026-09-01', null, false, null, null),
('estrutura', 'Seguros', 'Seguro Saúde', null, 1.0, 'mensal', 241.56, '2026-07-15', '2026-08-14', false, null, null),
('estrutura', 'Seguros', 'Seguro Saúde', null, 1.0, 'mensal', 241.35, '2026-08-15', '2026-09-14', false, null, null),
('estrutura', 'Seguros', 'Seguro Saúde', null, 1.0, 'mensal', 268.61, '2026-09-15', null, false, null, null),
('estrutura', 'Seguros', 'Seguro Saúde', null, 1.0, 'unico', 48.55, '2026-07-23', '2026-09-14', false, null, null),
('estrutura', 'Subscrições / Software', 'Artlist Max Pro + Gen-AI-9K Credits', null, 1.0, 'anual', 607.88, '2026-10-23', null, false, null, 'Fornecedor: Artlist · Fornecedor: Artlist · Migrado de Investimento para Despesa fixa / estrutura · RECLASS_FIXA_ID=GEST-20261023-160433-7877'),
('estrutura', 'Subscrições / Software', 'Subscrição Anual Claude AI', null, 1.0, 'anual', 432.0, '2026-11-03', null, false, null, 'Fornecedor: Anthropic Ireland, Limited · Fornecedor: Anthropic Ireland, Limited · Migrado de Investimento para Despesa fixa / estrutura · RECLASS_FIXA_ID=GEST-20261103-144633-6695'),
('estrutura', 'Subscrições / Software', 'Serviços Gold AcinGov', null, 1.0, 'unico', 1350.0, '2026-11-06', null, false, null, 'Fornecedor: AcinGov · Documento: FR ACGOV2026/7047 · 12/11/2026 - 11/11/2027'),
('estrutura', 'Subscrições / Software', 'Plug ins Audio', null, 1.0, 'unico', 139.0, '2026-12-03', null, false, null, 'Fornecedor: Universal Audio · Data do documento: 2026-12-03 · Válido por 1 ano'),
('estrutura', 'Seguros', 'Seguro Ipad', null, 1.0, 'unico', 98.99, '2026-11-30', null, false, null, 'Fornecedor: Fnac · Data do documento: 2026-11-30'),
('estrutura', 'Subscrições / Software', 'Toconline 2027', null, 1.0, 'anual', 108.0, '2026-12-05', '2027-12-05', false, null, 'Fornecedor: Toconline · Data do documento: 2026-12-04'),
('estrutura', 'Outros custos fixos', 'Formação interprev Adriana', null, 1.0, 'unico', 35.0, '2026-12-11', null, false, null, 'Fornecedor: Interprev · Data do documento: 2026-12-11'),
('estrutura', 'Subscrições / Software', 'Subscrição Amazon Prime', null, 1.0, 'unico', 49.0, '2026-05-29', null, false, null, 'Fornecedor: Amazon · Data do documento: 2026-05-29'),
('pessoal', 'Sócios', 'Vencimento base', 'Manel, Miguel, Pedro, Rui, Telmo', 5.0, 'mensal', 920.0, '2026-01-01', '2026-04-30', true, null, null),
('pessoal', 'Sócios', 'Vencimento base', 'Manel, Miguel, Pedro, Rui, Telmo', 5.0, 'mensal', 1200.0, '2026-05-01', null, true, null, null),
('pessoal', 'Sócios', 'Subsídio férias', 'Manel, Miguel, Pedro, Rui, Telmo', 5.0, 'mensal', 76.67, '2026-01-01', '2026-04-30', true, null, null),
('pessoal', 'Sócios', 'Subsídio férias', 'Manel, Miguel, Pedro, Rui, Telmo', 5.0, 'mensal', 100.0, '2026-05-01', null, true, null, null),
('pessoal', 'Sócios', 'Subsídio Natal', 'Manel, Miguel, Pedro, Rui, Telmo', 5.0, 'mensal', 76.67, '2026-01-01', '2026-04-30', true, null, null),
('pessoal', 'Sócios', 'Subsídio Natal', 'Manel, Miguel, Pedro, Rui, Telmo', 5.0, 'mensal', 100.0, '2026-05-01', null, true, null, null),
('pessoal', 'Colaboradores', 'Bolsa de estágio', 'Adriana', 1.0, 'mensal', 1181.69, '2026-01-01', '2026-06-30', true, null, null),
('pessoal', 'Colaboradores', 'Bolsa de estágio', 'Adriana', 1.0, 'mensal', 164.07, '2026-07-01', '2026-07-04', true, 0.11875, 'Segurança Social patronal com redução de 50% durante 5 anos (até junho de 2031)'),
('pessoal', 'Colaboradores', 'Vencimento base', 'Adriana', 1.0, 'mensal', 920.0, '2026-07-05', null, true, 0.11875, 'Segurança Social patronal com redução de 50% durante 5 anos (até junho de 2031)'),
('pessoal', 'Colaboradores', 'Subsídio férias', 'Adriana', 1.0, 'mensal', 83.64, '2026-07-05', null, true, 0.11875, 'Segurança Social patronal com redução de 50% durante 5 anos (até junho de 2031)'),
('pessoal', 'Colaboradores', 'Subsídio Natal', 'Adriana', 1.0, 'mensal', 75.62, '2026-07-05', null, true, 0.11875, 'Segurança Social patronal com redução de 50% durante 5 anos (até junho de 2031)'),
('pessoal', 'Sócios', 'Subsídio alimentação', 'Manel, Miguel, Pedro, Rui, Telmo', 1.0, 'mensal', 1046.0, '2026-01-01', null, false, null, 'Valor variável: estimativa mensal do grupo; o valor real de cada mês substitui-a.'),
('pessoal', 'Colaboradores', 'Subsídio alimentação', 'Adriana', 1.0, 'mensal', 209.2, '2026-01-01', null, false, null, 'Valor variável: estimativa mensal do grupo; o valor real de cada mês substitui-a.')
) as v(grupo, categoria, descricao, pessoas, n, periodicidade, valor, inicio, fim, ss, taxa, obs)
where not exists (select 1 from despesa_fixa f where f.id in (select id from fix_manter) and f.grupo = v.grupo and f.categoria = v.categoria
                  and f.descricao = v.descricao and f.inicio = v.inicio::date);
insert into despesa_fixa_valor (fixa_id, mes, valor)
select f.id, v.mes::date, v.valor::numeric from (values
('Sócios', 'Subsídio alimentação', '2026-01-01', 630.0),
('Sócios', 'Subsídio alimentação', '2026-02-01', 584.25),
('Sócios', 'Subsídio alimentação', '2026-03-01', 676.5),
('Sócios', 'Subsídio alimentação', '2026-04-01', 645.75),
('Sócios', 'Subsídio alimentação', '2026-05-01', 584.25),
('Sócios', 'Subsídio alimentação', '2026-06-01', 615.0),
('Sócios', 'Subsídio alimentação', '2026-07-01', 1202.9),
('Sócios', 'Subsídio alimentação', '2026-08-01', 836.8),
('Sócios', 'Subsídio alimentação', '2026-09-01', 1150.6),
('Sócios', 'Subsídio alimentação', '2026-10-01', 972.78),
('Sócios', 'Subsídio alimentação', '2026-11-01', 1056.46),
('Sócios', 'Subsídio alimentação', '2026-12-01', 1046.0),
('Colaboradores', 'Subsídio alimentação', '2026-01-01', 120.0),
('Colaboradores', 'Subsídio alimentação', '2026-02-01', 116.85),
('Colaboradores', 'Subsídio alimentação', '2026-03-01', 135.3),
('Colaboradores', 'Subsídio alimentação', '2026-04-01', 129.15),
('Colaboradores', 'Subsídio alimentação', '2026-05-01', 116.85),
('Colaboradores', 'Subsídio alimentação', '2026-06-01', 123.0),
('Colaboradores', 'Subsídio alimentação', '2026-07-01', 209.2),
('Colaboradores', 'Subsídio alimentação', '2026-08-01', 167.36),
('Colaboradores', 'Subsídio alimentação', '2026-09-01', 230.12),
('Colaboradores', 'Subsídio alimentação', '2026-10-01', 219.66),
('Colaboradores', 'Subsídio alimentação', '2026-11-01', 177.87),
('Colaboradores', 'Subsídio alimentação', '2026-12-01', 209.2)
) as v(categoria, descricao, mes, valor)
join despesa_fixa f on f.origem = 'migracao_2026' and f.categoria = v.categoria and f.descricao = v.descricao and f.periodicidade = 'mensal' and f.sujeito_ss = false and f.grupo = 'pessoal'
  and f.id not in (select id from fix_manter);
select 'linhas de despesas fixas e pessoal' as o_que, count(*)::text as quantos from despesa_fixa where origem = 'migracao_2026'
union all select 'valores reais mensais', count(*)::text from despesa_fixa_valor where fixa_id in (select id from despesa_fixa where origem = 'migracao_2026');
commit;
