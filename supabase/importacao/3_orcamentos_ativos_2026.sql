-- Importação de 2026 · 3/3 · Orçamentos (10 orçamentos, 14 versões, 153 linhas) e cadastro de ativos (70)
-- Gerado por scripts/importacao/gerar_sql.py a partir dos Excel oficiais. Pode correr mais do que uma vez.
begin;
-- reimportação limpa
create temp table imp_ids (id text) on commit drop;
insert into imp_ids values ('ORC-2026-0001-GUIMARAES'), ('ORC-2026-0003-LIVE-MULHERES-SEC-XXI'), ('ORC-2026-0008-DOCUMENTARIO-PARA-TEATRO-STEPHENS'), ('ORC-2026-0009-DOCUMENTARIO-PARA-TEATRO-STEPHENS-RE'), ('ORC-2026-0010-MAPAS-LEIRIA'), ('ORC-2026-0012-INSTALACAO-MAISMENOS'), ('ORC-2026-0013-MAISMENOS'), ('ORC-2026-0014-LAB-DO-BRINCAR'), ('ORC-2026-0015-VOZ-OFF'), ('ORC-2026-0016-INMUSIC-CENARIO');
-- orçamentos mexidos na app (nova versão, linhas, estado) ficam como estão
delete from imp_ids where id in (select orcamento_id from orcamento_versao where atualizado_por is not null);
update orcamento_versao set estado = 'rascunho' where orcamento_id in (select id from imp_ids);
delete from orcamento_linha where versao_id in (select id from orcamento_versao where orcamento_id in (select id from imp_ids));
delete from orcamento_versao where orcamento_id in (select id from imp_ids);
delete from orcamento where id in (select id from imp_ids);

create temp table imp_orc (id text, projeto_id text, projeto text, cliente text, criado date) on commit drop;
insert into imp_orc values
('ORC-2026-0001-GUIMARAES', 'PROJ-2026-0003-GUIMARAES', 'MOSTRA JOVENS CRIADORES', 'RTP', '2026-10-14'),
('ORC-2026-0003-LIVE-MULHERES-SEC-XXI', 'PROJ-2026-0002-LIVE-MULHERES-SEC-XXI', 'Live Mulheres Sec XXI', 'Assoc. Mulher Sec. XXI', '2026-10-27'),
('ORC-2026-0008-DOCUMENTARIO-PARA-TEATRO-STEPHENS', null, 'Documentário para Teatro Stephens', 'Município da Marinha Grande', '2026-11-09'),
('ORC-2026-0009-DOCUMENTARIO-PARA-TEATRO-STEPHENS-RE', null, 'Documentário para Teatro Stephens (reduzido)', 'Município da Marinha Grande', '2026-11-09'),
('ORC-2026-0010-MAPAS-LEIRIA', 'PROJ-2026-0007-MAPAS-LEIRIA', 'MAPAS LEIRIA', 'CCER MAIS', '2026-11-09'),
('ORC-2026-0012-INSTALACAO-MAISMENOS', null, 'Instalação_MAISMENOS', 'CML-MAISMENOS', '2026-11-18'),
('ORC-2026-0013-MAISMENOS', 'PROJ-2026-0009-MAISMENOS', 'MAISMENOS', 'MAISMENOS', '2026-11-19'),
('ORC-2026-0014-LAB-DO-BRINCAR', null, 'Lab do Brincar', 'Colectivo Til', '2026-12-10'),
('ORC-2026-0015-VOZ-OFF', 'PROJ-2026-0010-VOZ-OFF', 'Voz Off', 'S4', '2026-12-10'),
('ORC-2026-0016-INMUSIC-CENARIO', 'PROJ-2026-0011-INMUSIC-CENARIO', 'InMusic - Cenário', 'Mickael Faustino', '2026-12-11');

-- clientes que ainda não existem
insert into cliente (nome) select distinct i.cliente from imp_orc i
where i.cliente is not null and not exists (select 1 from cliente c where c.nome_norm = public.normalizar(i.cliente));

-- projetos dos rascunhos que ainda não existiam (orçamento sem projeto no Excel)
update imp_orc i set projeto_id = coalesce(
  (select p.id from projeto p where p.id = i.projeto_id),
  (select p.id from projeto p where p.nome_norm = public.normalizar(i.projeto) limit 1),
  (select a.projeto_id from projeto_alias a where a.texto_norm = public.normalizar(i.projeto) limit 1));
insert into projeto (nome, exercicio_origem, tipo, estado, cliente_id)
select i.projeto, 2026, 'cliente', 'em_orcamento', (select c.id from cliente c where c.nome_norm = public.normalizar(i.cliente))
from imp_orc i where i.projeto_id is null and i.id in (select id from imp_ids);
update imp_orc i set projeto_id = (select p.id from projeto p where p.nome_norm = public.normalizar(i.projeto) limit 1) where i.projeto_id is null;

insert into orcamento (id, projeto_id, cliente_id, criado_em, criado_por)
select i.id, i.projeto_id, (select c.id from cliente c where c.nome_norm = public.normalizar(i.cliente)), i.criado, null from imp_orc i where i.id in (select id from imp_ids);

create temp table imp_ver (id text, orcamento_id text, versao int, estado text, tipo text, modelo text, taxa_iva numeric, imprevistos numeric,
  desconto numeric, custo_hora numeric, origem text, motivo text, data_adj timestamptz, notas text, atualizado timestamptz) on commit drop;
insert into imp_ver values
('ORC-2026-0001-GUIMARAES-V01', 'ORC-2026-0001-GUIMARAES', 1, 'substituido', 'inicial', 'LEGADO', 0.23, 0.03, 0, 24, null, null, null, null, '2026-10-19T10:33:43'),
('ORC-2026-0001-GUIMARAES-V02', 'ORC-2026-0001-GUIMARAES', 2, 'substituido', 'baseline', 'LEGADO', 0.23, 0.03, 0, 24, 'ORC-2026-0001-GUIMARAES-V01', 'O cliente definiu um tecto máximo para o projeto.', '2026-10-28T08:35:28', null, '2026-11-09T05:49:17'),
('ORC-2026-0001-GUIMARAES-V03', 'ORC-2026-0001-GUIMARAES', 3, 'substituido', 'aditamento', 'TOTAL_PROJETO_V211', 0.23, 0.03, 0, 24.0, 'ORC-2026-0001-GUIMARAES-V02', 'mais 1 pessoa a trabalhar', '2026-11-18T09:23:16', null, '2026-11-18T09:23:26'),
('ORC-2026-0001-GUIMARAES-V04', 'ORC-2026-0001-GUIMARAES', 4, 'adjudicado', 'aditamento', 'TOTAL_PROJETO_V211', 0.23, 0, 0, 24.0, 'ORC-2026-0001-GUIMARAES-V03', 'Corrigir o total para os 13.500,00 € sem IVA acordados com o cliente', '2026-11-18T09:58:15', null, '2026-11-18T09:58:26'),
('ORC-2026-0003-LIVE-MULHERES-SEC-XXI-V01', 'ORC-2026-0003-LIVE-MULHERES-SEC-XXI', 1, 'adjudicado', 'baseline', 'LEGADO', 0.23, 0, 0, 24, null, null, '2026-10-28T08:20:32', 'Produção, Stage Manager', '2026-10-28T08:20:46'),
('ORC-2026-0003-LIVE-MULHERES-SEC-XXI-V02', 'ORC-2026-0003-LIVE-MULHERES-SEC-XXI', 2, 'substituido', 'aditamento', 'TOTAL_PROJETO_V211', 0.23, 0, 0, 24, 'ORC-2026-0003-LIVE-MULHERES-SEC-XXI-V01', 'mais pessoas a trabalhar', '2026-11-04T09:31:41', 'Produção, Stage Manager', '2026-11-04T09:31:57'),
('ORC-2026-0008-DOCUMENTARIO-PARA-TEATRO-STEPHENS-V01', 'ORC-2026-0008-DOCUMENTARIO-PARA-TEATRO-STEPHENS', 1, 'rascunho', 'inicial', 'TOTAL_PROJETO_V211', 0.23, 0.03, 0, 24.0, null, null, null, null, '2026-11-09T03:47:56'),
('ORC-2026-0009-DOCUMENTARIO-PARA-TEATRO-STEPHENS-RE-V01', 'ORC-2026-0009-DOCUMENTARIO-PARA-TEATRO-STEPHENS-RE', 1, 'rascunho', 'inicial', 'TOTAL_PROJETO_V211', 0.23, 0.03, 0, 24.0, null, null, null, null, '2026-11-09T03:27:47'),
('ORC-2026-0010-MAPAS-LEIRIA-V01', 'ORC-2026-0010-MAPAS-LEIRIA', 1, 'adjudicado', 'baseline', 'TOTAL_PROJETO_V211', 0.23, 0, 0, 24.0, null, null, '2026-11-09T09:22:44', null, '2026-11-09T09:22:55'),
('ORC-2026-0012-INSTALACAO-MAISMENOS-V01', 'ORC-2026-0012-INSTALACAO-MAISMENOS', 1, 'rascunho', 'inicial', 'TOTAL_PROJETO_V211', 0.23, 0, 0, 24.0, null, null, null, null, '2026-11-18T01:47:57'),
('ORC-2026-0013-MAISMENOS-V01', 'ORC-2026-0013-MAISMENOS', 1, 'adjudicacao_anulada', 'baseline', 'TOTAL_PROJETO_V211', 0.23, 0, 0, 24.0, null, null, '2026-11-19T08:23:29', null, '2026-12-10T09:25:18'),
('ORC-2026-0014-LAB-DO-BRINCAR-V01', 'ORC-2026-0014-LAB-DO-BRINCAR', 1, 'rascunho', 'inicial', 'TOTAL_PROJETO_V211', 0.23, 0.03, 0, 24.0, null, null, null, null, '2026-12-11T07:08:34'),
('ORC-2026-0015-VOZ-OFF-V01', 'ORC-2026-0015-VOZ-OFF', 1, 'adjudicado', 'baseline', 'TOTAL_PROJETO_V211', 0.23, 0, 0, 24.0, null, null, '2026-12-10T09:01:32', null, '2026-12-10T09:01:40'),
('ORC-2026-0016-INMUSIC-CENARIO-V01', 'ORC-2026-0016-INMUSIC-CENARIO', 1, 'adjudicado', 'baseline', 'TOTAL_PROJETO_V211', 0.23, 0, 0, 24.0, null, null, '2026-12-11T08:42:32', null, '2026-12-11T08:42:42');
delete from imp_ver where orcamento_id not in (select id from imp_ids);
-- primeiro em rascunho (para poder pôr as linhas), depois o estado verdadeiro
insert into orcamento_versao (id, orcamento_id, opcao, versao, estado, tipo, modelo, taxa_iva, imprevistos_pct, desconto_pct, custo_hora, motivo, notas, atualizado_em, atualizado_por)
select id, orcamento_id, 'A', versao, 'rascunho', tipo, modelo::modelo_financeiro, taxa_iva, imprevistos, desconto, custo_hora, motivo, notas, atualizado, null from imp_ver order by orcamento_id, versao;
update orcamento_versao v set versao_origem = i.origem from imp_ver i where v.id = i.id and i.origem in (select id from imp_ver);

insert into orcamento_linha (versao_id, ordem, servico_id, servico, papel, categoria, fase, tipo, unidade, equipa, quantidade, preco_tabela, preco_aplicado,
                             custo_ext_unit, horas_pessoa, incluir, direitos_titular, direitos_meses, direitos_territorio)
select v.versao, v.ordem::int, (select s.id from servico_catalogo s where s.servico = v.servico and s.fase = v.fase), v.servico, v.papel::text, v.categoria, v.fase, v.tipo,
       v.unidade, v.equipa::numeric, v.quantidade::numeric, v.preco_tabela::numeric, v.preco::numeric, v.custo_ext::numeric, v.horas::numeric, true,
       v.titular::text, v.meses::int, v.territorio::text
from (values
('ORC-2026-0001-GUIMARAES-V01', 1, 'Orçamentação e calendarização', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 8.0, 30.0, 30.0, null, 8.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V01', 2, 'Reuniões com cliente', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 2.0, 35.0, 35.0, null, 2.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V01', 3, 'Reuniões de produção', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 2.0, 2.0, 30.0, 30.0, null, 4.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V01', 4, 'Referências e brainstorm', null, 'Criatividade / realização', 'Pré-produção', 'Trabalho interno', 'Hora', 2.0, 6.0, 30.0, 30.0, null, 12.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V01', 5, 'Guião', null, 'Criatividade / realização', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 6.0, 40.0, 40.0, null, 6.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V01', 6, 'Reuniões de realização', null, 'Criatividade / realização', 'Pré-produção', 'Trabalho interno', 'Hora', 2.0, 2.0, 40.0, 40.0, null, 4.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V01', 7, 'Repérage', null, 'Casting / locations / preparação técnica', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 8.0, 30.0, 30.0, null, 8.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V01', 8, 'Preparação de material', null, 'Casting / locations / preparação técnica', 'Pré-produção', 'Trabalho interno', 'Hora', 2.0, 2.0, 30.0, 30.0, null, 4.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V01', 9, 'Realização · rodagem', '24h pré, 27h durante, 8h pós', 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 59.0, 45.0, 45.0, null, 59.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V01', 10, 'Direção de fotografia · rodagem', '3 dias pré, 3 durante e 1 pós', 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 59.0, 40.0, 40.0, null, 59.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V01', 11, 'Produção · rodagem', '3 dias pré, 3 durante e 1 pós', 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 59.0, 35.0, 35.0, null, 59.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V01', 12, 'Refeições', null, 'Alimentação / catering', 'Produção', 'Custo direto', 'Unidade', 1.0, 24.0, null, 20.0, 20.0, 0, null, null, null),
('ORC-2026-0001-GUIMARAES-V01', 13, 'Combustível', null, 'Deslocações / alojamento', 'Produção', 'Custo direto', 'Unidade', 1.0, 3.0, null, 80.0, 80.0, 0, null, null, null),
('ORC-2026-0001-GUIMARAES-V01', 14, 'Portagens', null, 'Deslocações / alojamento', 'Produção', 'Custo direto', 'Unidade', 1.0, 3.0, null, 40.0, 40.0, 0, null, null, null),
('ORC-2026-0001-GUIMARAES-V01', 15, 'Alojamento', null, 'Deslocações / alojamento', 'Produção', 'Custo direto', 'Noite', 1.0, 5.0, null, 120.0, 120.0, 0, null, null, null),
('ORC-2026-0001-GUIMARAES-V01', 16, 'Edição vídeo', null, 'Edição / imagem', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 100.0, 35.0, 35.0, null, 100.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V01', 17, 'Edição de som', null, 'Som / música', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 20.0, 35.0, 35.0, null, 20.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V01', 18, 'Pagamentos e fecho administrativo', null, 'Entregas / fecho', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 2.0, 25.0, 25.0, null, 2.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V01', 19, 'Limpezas e arrumações', null, 'Entregas / fecho', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 2.0, 25.0, 25.0, null, 2.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V01', 20, 'Fecho de despesas', null, 'Entregas / fecho', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 2.0, 25.0, 25.0, null, 2.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V02', 1, 'Orçamentação e calendarização', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 8.0, 30.0, 30.0, null, 8.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V02', 2, 'Reuniões com cliente', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 2.0, 35.0, 35.0, null, 2.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V02', 3, 'Reuniões de produção', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 2.0, 2.0, 30.0, 30.0, null, 4.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V02', 4, 'Referências e brainstorm', null, 'Criatividade / realização', 'Pré-produção', 'Trabalho interno', 'Hora', 2.0, 6.0, 30.0, 30.0, null, 12.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V02', 5, 'Guião', null, 'Criatividade / realização', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 6.0, 40.0, 40.0, null, 6.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V02', 6, 'Reuniões de realização', null, 'Criatividade / realização', 'Pré-produção', 'Trabalho interno', 'Hora', 2.0, 2.0, 40.0, 40.0, null, 4.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V02', 7, 'Repérage', null, 'Casting / locations / preparação técnica', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 8.0, 30.0, 30.0, null, 8.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V02', 8, 'Preparação de material', null, 'Casting / locations / preparação técnica', 'Pré-produção', 'Trabalho interno', 'Hora', 2.0, 2.0, 30.0, 30.0, null, 4.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V02', 9, 'Realização · rodagem', '24h pré, 27h durante, 8h pós', 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 59.0, 45.0, 45.0, null, 59.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V02', 10, 'Direção de fotografia · rodagem', '3 dias pré, 3 durante e 1 pós', 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 59.0, 40.0, 40.0, null, 59.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V02', 11, 'Produção · rodagem', '3 dias pré, 3 durante e 1 pós', 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 59.0, 35.0, 35.0, null, 59.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V02', 12, 'Refeições', null, 'Alimentação / catering', 'Produção', 'Custo direto', 'Unidade', 1.0, 24.0, null, 15.0, 15.0, 0, null, null, null),
('ORC-2026-0001-GUIMARAES-V02', 13, 'Combustível', null, 'Deslocações / alojamento', 'Produção', 'Custo direto', 'Unidade', 1.0, 3.0, null, 80.0, 80.0, 0, null, null, null),
('ORC-2026-0001-GUIMARAES-V02', 14, 'Portagens', null, 'Deslocações / alojamento', 'Produção', 'Custo direto', 'Unidade', 1.0, 3.0, null, 40.0, 40.0, 0, null, null, null),
('ORC-2026-0001-GUIMARAES-V02', 15, 'Alojamento', null, 'Deslocações / alojamento', 'Produção', 'Custo direto', 'Noite', 1.0, 5.0, null, 120.0, 120.0, 0, null, null, null),
('ORC-2026-0001-GUIMARAES-V02', 16, 'Edição vídeo', null, 'Edição / imagem', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 85.0, 35.0, 35.0, null, 85.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V02', 17, 'Edição de som', null, 'Som / música', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 15.0, 35.0, 35.0, null, 15.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V02', 18, 'Pagamentos e fecho administrativo', null, 'Entregas / fecho', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 1.0, 25.0, 25.0, null, 1.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V02', 19, 'Limpezas e arrumações', null, 'Entregas / fecho', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 1.0, 25.0, 25.0, null, 1.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V03', 1, 'Orçamentação e calendarização', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 8.0, 30.0, 30.0, null, 8.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V03', 2, 'Reuniões com cliente', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 2.0, 35.0, 35.0, null, 2.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V03', 3, 'Reuniões de produção', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 2.0, 2.0, 30.0, 30.0, null, 4.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V03', 4, 'Referências e brainstorm', null, 'Criatividade / realização', 'Pré-produção', 'Trabalho interno', 'Hora', 2.0, 6.0, 30.0, 30.0, null, 12.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V03', 5, 'Guião', null, 'Criatividade / realização', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 6.0, 40.0, 40.0, null, 6.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V03', 6, 'Reuniões de realização', null, 'Criatividade / realização', 'Pré-produção', 'Trabalho interno', 'Hora', 2.0, 2.0, 40.0, 40.0, null, 4.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V03', 7, 'Repérage', null, 'Casting / locations / preparação técnica', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 8.0, 30.0, 30.0, null, 8.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V03', 8, 'Preparação de material', null, 'Casting / locations / preparação técnica', 'Pré-produção', 'Trabalho interno', 'Hora', 2.0, 2.0, 30.0, 30.0, null, 4.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V03', 9, 'Realização · rodagem', '24h pré, 27h durante, 8h pós', 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 59.0, 45.0, 45.0, null, 59.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V03', 10, 'Direção de fotografia · rodagem', '3 dias pré, 3 durante e 1 pós', 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 59.0, 40.0, 40.0, null, 59.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V03', 11, 'Produção · rodagem', '3 dias pré, 3 durante e 1 pós', 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 59.0, 35.0, 35.0, null, 59.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V03', 12, 'Refeições', null, 'Alimentação / catering', 'Produção', 'Custo direto', 'Unidade', 1.0, 24.0, null, 15.0, 15.0, 0, null, null, null),
('ORC-2026-0001-GUIMARAES-V03', 13, 'Combustível', null, 'Deslocações / alojamento', 'Produção', 'Custo direto', 'Unidade', 1.0, 3.0, null, 80.0, 80.0, 0, null, null, null),
('ORC-2026-0001-GUIMARAES-V03', 14, 'Portagens', null, 'Deslocações / alojamento', 'Produção', 'Custo direto', 'Unidade', 1.0, 3.0, null, 40.0, 40.0, 0, null, null, null),
('ORC-2026-0001-GUIMARAES-V03', 15, 'Alojamento', null, 'Deslocações / alojamento', 'Produção', 'Custo direto', 'Noite', 1.0, 5.0, null, 120.0, 120.0, 0, null, null, null),
('ORC-2026-0001-GUIMARAES-V03', 16, 'Edição vídeo', null, 'Edição / imagem', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 85.0, 35.0, 35.0, null, 85.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V03', 17, 'Edição de som', null, 'Som / música', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 15.0, 35.0, 35.0, null, 15.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V03', 18, 'Pagamentos e fecho administrativo', null, 'Entregas / fecho', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 1.0, 25.0, 25.0, null, 1.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V03', 19, 'Limpezas e arrumações', null, 'Entregas / fecho', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 1.0, 25.0, 25.0, null, 1.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V04', 1, 'Orçamentação e calendarização', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 8.0, 30.0, 30.0, null, 8.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V04', 2, 'Reuniões com cliente', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 2.0, 35.0, 35.0, null, 2.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V04', 3, 'Reuniões de produção', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 2.0, 2.0, 30.0, 30.0, null, 4.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V04', 4, 'Referências e brainstorm', null, 'Criatividade / realização', 'Pré-produção', 'Trabalho interno', 'Hora', 2.0, 6.0, 30.0, 30.0, null, 12.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V04', 5, 'Guião', null, 'Criatividade / realização', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 6.0, 40.0, 40.0, null, 6.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V04', 6, 'Reuniões de realização', null, 'Criatividade / realização', 'Pré-produção', 'Trabalho interno', 'Hora', 2.0, 2.0, 40.0, 40.0, null, 4.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V04', 7, 'Repérage', null, 'Casting / locations / preparação técnica', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 8.0, 30.0, 30.0, null, 8.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V04', 8, 'Preparação de material', null, 'Casting / locations / preparação técnica', 'Pré-produção', 'Trabalho interno', 'Hora', 2.0, 2.0, 30.0, 30.0, null, 4.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V04', 9, 'Realização · rodagem', '24h pré, 27h durante, 8h pós', 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 59.0, 45.0, 45.0, null, 59.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V04', 10, 'Direção de fotografia · rodagem', '3 dias pré, 3 durante e 1 pós', 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 59.0, 40.0, 40.0, null, 59.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V04', 11, 'Produção · rodagem', '3 dias pré, 3 durante e 1 pós', 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 59.0, 35.0, 35.0, null, 59.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V04', 12, 'Refeições', null, 'Alimentação / catering', 'Produção', 'Custo direto', 'Unidade', 1.0, 24.0, null, 15.0, 15.0, 0, null, null, null),
('ORC-2026-0001-GUIMARAES-V04', 13, 'Combustível', null, 'Deslocações / alojamento', 'Produção', 'Custo direto', 'Unidade', 1.0, 3.0, null, 80.0, 80.0, 0, null, null, null),
('ORC-2026-0001-GUIMARAES-V04', 14, 'Portagens', null, 'Deslocações / alojamento', 'Produção', 'Custo direto', 'Unidade', 1.0, 3.0, null, 40.0, 40.0, 0, null, null, null),
('ORC-2026-0001-GUIMARAES-V04', 15, 'Alojamento', null, 'Deslocações / alojamento', 'Produção', 'Custo direto', 'Noite', 1.0, 5.0, null, 120.0, 120.0, 0, null, null, null),
('ORC-2026-0001-GUIMARAES-V04', 16, 'Edição vídeo', null, 'Edição / imagem', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 85.0, 35.0, 35.0, null, 85.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V04', 17, 'Edição de som', null, 'Som / música', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 15.0, 35.0, 35.0, null, 15.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V04', 18, 'Pagamentos e fecho administrativo', null, 'Entregas / fecho', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 1.0, 25.0, 25.0, null, 1.0, null, null, null),
('ORC-2026-0001-GUIMARAES-V04', 19, 'Limpezas e arrumações', null, 'Entregas / fecho', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 1.0, 25.0, 25.0, null, 1.0, null, null, null),
('ORC-2026-0003-LIVE-MULHERES-SEC-XXI-V01', 1, 'Reuniões com cliente', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 2.0, 35.0, 30.0, null, 2.0, null, null, null),
('ORC-2026-0003-LIVE-MULHERES-SEC-XXI-V01', 2, 'Pré-produção / coordenação', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 8.0, 30.0, 30.0, null, 8.0, null, null, null),
('ORC-2026-0003-LIVE-MULHERES-SEC-XXI-V01', 3, 'Produção · rodagem', null, 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 15.0, 35.0, 30.0, null, 15.0, null, null, null),
('ORC-2026-0003-LIVE-MULHERES-SEC-XXI-V01', 4, 'Refeições', null, 'Alimentação / catering', 'Produção', 'Custo direto', 'Unidade', 1.0, 2.0, null, 20.0, 20.0, 0, null, null, null),
('ORC-2026-0003-LIVE-MULHERES-SEC-XXI-V02', 1, 'Reuniões com cliente', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 2.0, 35.0, 30.0, null, 2.0, null, null, null),
('ORC-2026-0003-LIVE-MULHERES-SEC-XXI-V02', 2, 'Pré-produção / coordenação', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 4.0, 8.0, 30.0, 30.0, null, 32.0, null, null, null),
('ORC-2026-0003-LIVE-MULHERES-SEC-XXI-V02', 3, 'Produção · rodagem', null, 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 15.0, 35.0, 30.0, null, 15.0, null, null, null),
('ORC-2026-0003-LIVE-MULHERES-SEC-XXI-V02', 4, 'Refeições', null, 'Alimentação / catering', 'Produção', 'Custo direto', 'Unidade', 1.0, 2.0, null, 20.0, 20.0, 0, null, null, null),
('ORC-2026-0008-DOCUMENTARIO-PARA-TEATRO-STEPHENS-V01', 1, 'Orçamentação e calendarização', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 2.0, 30.0, 30.0, null, 2.0, null, null, null),
('ORC-2026-0008-DOCUMENTARIO-PARA-TEATRO-STEPHENS-V01', 2, 'Reuniões com cliente', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 2.0, 3.0, 35.0, 35.0, null, 6.0, null, null, null),
('ORC-2026-0008-DOCUMENTARIO-PARA-TEATRO-STEPHENS-V01', 3, 'Pré-produção / coordenação', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 15.0, 30.0, 30.0, null, 15.0, null, null, null),
('ORC-2026-0008-DOCUMENTARIO-PARA-TEATRO-STEPHENS-V01', 4, 'Referências e brainstorm', null, 'Criatividade / realização', 'Pré-produção', 'Trabalho interno', 'Hora', 2.0, 6.0, 30.0, 30.0, null, 12.0, null, null, null),
('ORC-2026-0008-DOCUMENTARIO-PARA-TEATRO-STEPHENS-V01', 5, 'Conceito criativo / moodboard', null, 'Criatividade / realização', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 4.0, 35.0, 35.0, null, 4.0, null, null, null),
('ORC-2026-0008-DOCUMENTARIO-PARA-TEATRO-STEPHENS-V01', 6, 'Guião', null, 'Criatividade / realização', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 12.0, 40.0, 40.0, null, 12.0, null, null, null),
('ORC-2026-0008-DOCUMENTARIO-PARA-TEATRO-STEPHENS-V01', 7, 'Repérage', null, 'Casting / locations / preparação técnica', 'Pré-produção', 'Trabalho interno', 'Hora', 2.0, 4.0, 30.0, 30.0, null, 8.0, null, null, null),
('ORC-2026-0008-DOCUMENTARIO-PARA-TEATRO-STEPHENS-V01', 8, 'Preparação de material', null, 'Casting / locations / preparação técnica', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 8.0, 30.0, 30.0, null, 8.0, null, null, null),
('ORC-2026-0008-DOCUMENTARIO-PARA-TEATRO-STEPHENS-V01', 9, 'Realização · rodagem', '7 dias de 8 horas', 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 56.0, 45.0, 40.0, null, 56.0, null, null, null),
('ORC-2026-0008-DOCUMENTARIO-PARA-TEATRO-STEPHENS-V01', 10, 'Direção de fotografia · rodagem', '7 dias de 8 horas', 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 56.0, 40.0, 35.0, null, 56.0, null, null, null),
('ORC-2026-0008-DOCUMENTARIO-PARA-TEATRO-STEPHENS-V01', 11, 'Som direto · rodagem', '5 dias de 8 horas', 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 40.0, 35.0, 30.0, null, 40.0, null, null, null),
('ORC-2026-0008-DOCUMENTARIO-PARA-TEATRO-STEPHENS-V01', 12, 'Edição vídeo', null, 'Edição / imagem', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 100.0, 35.0, 35.0, null, 100.0, null, null, null),
('ORC-2026-0008-DOCUMENTARIO-PARA-TEATRO-STEPHENS-V01', 13, 'Edição de som', null, 'Som / música', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 10.0, 35.0, 35.0, null, 10.0, null, null, null),
('ORC-2026-0008-DOCUMENTARIO-PARA-TEATRO-STEPHENS-V01', 14, 'Pagamentos e fecho administrativo', null, 'Entregas / fecho', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 2.0, 25.0, 25.0, null, 2.0, null, null, null),
('ORC-2026-0009-DOCUMENTARIO-PARA-TEATRO-STEPHENS-RE-V01', 1, 'Orçamentação e calendarização', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 2.0, 30.0, 30.0, null, 2.0, null, null, null),
('ORC-2026-0009-DOCUMENTARIO-PARA-TEATRO-STEPHENS-RE-V01', 2, 'Reuniões com cliente', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 3.0, 35.0, 35.0, null, 3.0, null, null, null),
('ORC-2026-0009-DOCUMENTARIO-PARA-TEATRO-STEPHENS-RE-V01', 3, 'Pré-produção / coordenação', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 15.0, 30.0, 30.0, null, 15.0, null, null, null),
('ORC-2026-0009-DOCUMENTARIO-PARA-TEATRO-STEPHENS-RE-V01', 4, 'Referências e brainstorm', null, 'Criatividade / realização', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 6.0, 30.0, 30.0, null, 6.0, null, null, null),
('ORC-2026-0009-DOCUMENTARIO-PARA-TEATRO-STEPHENS-RE-V01', 5, 'Conceito criativo / moodboard', null, 'Criatividade / realização', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 4.0, 35.0, 35.0, null, 4.0, null, null, null),
('ORC-2026-0009-DOCUMENTARIO-PARA-TEATRO-STEPHENS-RE-V01', 6, 'Guião', null, 'Criatividade / realização', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 12.0, 40.0, 40.0, null, 12.0, null, null, null),
('ORC-2026-0009-DOCUMENTARIO-PARA-TEATRO-STEPHENS-RE-V01', 7, 'Repérage', null, 'Casting / locations / preparação técnica', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 4.0, 30.0, 30.0, null, 4.0, null, null, null),
('ORC-2026-0009-DOCUMENTARIO-PARA-TEATRO-STEPHENS-RE-V01', 8, 'Preparação de material', null, 'Casting / locations / preparação técnica', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 8.0, 30.0, 30.0, null, 8.0, null, null, null),
('ORC-2026-0009-DOCUMENTARIO-PARA-TEATRO-STEPHENS-RE-V01', 9, 'Realização · rodagem', '5 dias de 8 horas', 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 40.0, 45.0, 40.0, null, 40.0, null, null, null),
('ORC-2026-0009-DOCUMENTARIO-PARA-TEATRO-STEPHENS-RE-V01', 10, 'Direção de fotografia · rodagem', '5 dias de 8 horas', 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 40.0, 40.0, 35.0, null, 40.0, null, null, null),
('ORC-2026-0009-DOCUMENTARIO-PARA-TEATRO-STEPHENS-RE-V01', 11, 'Som direto · rodagem', '2 dias de 8 horas', 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 16.0, 35.0, 30.0, null, 16.0, null, null, null),
('ORC-2026-0009-DOCUMENTARIO-PARA-TEATRO-STEPHENS-RE-V01', 12, 'Edição vídeo', null, 'Edição / imagem', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 75.0, 35.0, 35.0, null, 75.0, null, null, null),
('ORC-2026-0009-DOCUMENTARIO-PARA-TEATRO-STEPHENS-RE-V01', 13, 'Edição de som', null, 'Som / música', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 7.0, 35.0, 35.0, null, 7.0, null, null, null),
('ORC-2026-0009-DOCUMENTARIO-PARA-TEATRO-STEPHENS-RE-V01', 14, 'Pagamentos e fecho administrativo', null, 'Entregas / fecho', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 2.0, 25.0, 25.0, null, 2.0, null, null, null),
('ORC-2026-0010-MAPAS-LEIRIA-V01', 1, 'Reuniões com cliente', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 1.0, 35.0, 25.0, null, 1.0, null, null, null),
('ORC-2026-0010-MAPAS-LEIRIA-V01', 2, 'Referências e brainstorm', null, 'Criatividade / realização', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 2.0, 30.0, 30.0, null, 2.0, null, null, null),
('ORC-2026-0010-MAPAS-LEIRIA-V01', 3, 'Conceito criativo / moodboard', null, 'Criatividade / realização', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 1.0, 35.0, 30.0, null, 1.0, null, null, null),
('ORC-2026-0010-MAPAS-LEIRIA-V01', 4, 'Preparação de material', null, 'Casting / locations / preparação técnica', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 1.0, 30.0, 25.0, null, 1.0, null, null, null),
('ORC-2026-0010-MAPAS-LEIRIA-V01', 5, 'Realização · rodagem', 'Report (3 dias - Resi)', 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 12.0, 45.0, 40.0, null, 12.0, null, null, null),
('ORC-2026-0010-MAPAS-LEIRIA-V01', 6, 'Realização · rodagem', 'Pessoas Mapas', 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 8.0, 45.0, 40.0, null, 8.0, null, null, null),
('ORC-2026-0010-MAPAS-LEIRIA-V01', 7, 'Som direto · rodagem', 'Pessoas Mapas', 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 8.0, 35.0, 40.0, null, 8.0, null, null, null),
('ORC-2026-0010-MAPAS-LEIRIA-V01', 8, 'Câmara · rodagem', 'Report (fds)', 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 20.0, 40.0, 40.0, null, 20.0, null, null, null),
('ORC-2026-0010-MAPAS-LEIRIA-V01', 9, 'Refeições', 'Almoço report', 'Alimentação / catering', 'Produção', 'Custo direto', 'Unidade', 1.0, 1.0, null, 20.0, 20.0, 0, null, null, null),
('ORC-2026-0010-MAPAS-LEIRIA-V01', 10, 'Combustível', 'Viagens', 'Deslocações / alojamento', 'Produção', 'Custo direto', 'Unidade', 1.0, 2.0, null, 25.0, 25.0, 0, null, null, null),
('ORC-2026-0010-MAPAS-LEIRIA-V01', 11, 'Edição vídeo', 'Pessoas Mapas', 'Edição / imagem', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 10.0, 35.0, 35.0, null, 10.0, null, null, null),
('ORC-2026-0010-MAPAS-LEIRIA-V01', 12, 'Edição vídeo', 'Report', 'Edição / imagem', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 16.0, 35.0, 35.0, null, 16.0, null, null, null),
('ORC-2026-0012-INSTALACAO-MAISMENOS-V01', 1, 'Orçamentação e calendarização', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 0.5, 30.0, 30.0, null, 0.5, null, null, null),
('ORC-2026-0012-INSTALACAO-MAISMENOS-V01', 2, 'Reuniões com cliente', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 1.0, 35.0, 25.0, null, 1.0, null, null, null),
('ORC-2026-0012-INSTALACAO-MAISMENOS-V01', 3, 'Reuniões de produção', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 3.0, 30.0, 30.0, null, 3.0, null, null, null),
('ORC-2026-0012-INSTALACAO-MAISMENOS-V01', 4, 'Pré-produção / coordenação', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 4.0, 30.0, 30.0, null, 4.0, null, null, null),
('ORC-2026-0012-INSTALACAO-MAISMENOS-V01', 5, 'Preparação de material', null, 'Casting / locations / preparação técnica', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 1.0, 30.0, 25.0, null, 1.0, null, null, null),
('ORC-2026-0012-INSTALACAO-MAISMENOS-V01', 6, 'Montagens / cenários pré-rodagem', null, 'Arte / styling', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 16.0, 30.0, 30.0, null, 16.0, null, null, null),
('ORC-2026-0013-MAISMENOS-V01', 1, 'Pré-produção / coordenação', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 16.0, 30.0, 30.0, null, 16.0, null, null, null),
('ORC-2026-0013-MAISMENOS-V01', 2, 'Produção · rodagem', null, 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 8.0, 35.0, 30.0, null, 8.0, null, null, null),
('ORC-2026-0014-LAB-DO-BRINCAR-V01', 1, 'Orçamentação e calendarização', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 1.5, 30.0, 30.0, null, 1.5, null, null, null),
('ORC-2026-0014-LAB-DO-BRINCAR-V01', 2, 'Reuniões com cliente', null, 'Planeamento / coordenação', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 2.0, 35.0, 30.0, null, 2.0, null, null, null),
('ORC-2026-0014-LAB-DO-BRINCAR-V01', 3, 'Referências e brainstorm', null, 'Criatividade / realização', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 2.0, 30.0, 30.0, null, 2.0, null, null, null),
('ORC-2026-0014-LAB-DO-BRINCAR-V01', 4, 'Realização · rodagem', 'Residência Til', 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 3.0, 45.0, 40.0, null, 3.0, null, null, null),
('ORC-2026-0014-LAB-DO-BRINCAR-V01', 5, 'Som direto · rodagem', 'Montagens + entrevistas', 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 4.0, 35.0, 40.0, null, 4.0, null, null, null),
('ORC-2026-0014-LAB-DO-BRINCAR-V01', 6, 'Realização · rodagem', 'Apresentação pública', 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 3.0, 45.0, 40.0, null, 3.0, null, null, null),
('ORC-2026-0014-LAB-DO-BRINCAR-V01', 7, 'Edição vídeo', null, 'Edição / imagem', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 40.0, 35.0, 35.0, null, 40.0, null, null, null),
('ORC-2026-0014-LAB-DO-BRINCAR-V01', 8, 'Edição de som', null, 'Som / música', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 4.0, 35.0, 35.0, null, 4.0, null, null, null),
('ORC-2026-0015-VOZ-OFF-V01', 1, 'Edição de som', null, 'Som / música', 'Pós-produção', 'Trabalho interno', 'Hora', 1.0, 2.0, 35.0, 40.0, null, 2.0, null, null, null),
('ORC-2026-0016-INMUSIC-CENARIO-V01', 1, 'Referências e brainstorm', null, 'Criatividade / realização', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 1.0, 30.0, 40.0, null, 1.0, null, null, null),
('ORC-2026-0016-INMUSIC-CENARIO-V01', 2, 'Conceito criativo / moodboard', null, 'Criatividade / realização', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 5.0, 35.0, 35.0, null, 5.0, null, null, null),
('ORC-2026-0016-INMUSIC-CENARIO-V01', 3, 'Design', 'Design do fundo', 'Criatividade / realização', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 2.0, 35.0, 40.0, null, 2.0, null, null, null),
('ORC-2026-0016-INMUSIC-CENARIO-V01', 4, 'Preparação de material', null, 'Casting / locations / preparação técnica', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 1.0, 30.0, 30.0, null, 1.0, null, null, null),
('ORC-2026-0016-INMUSIC-CENARIO-V01', 5, 'Adereços', null, 'Arte / styling', 'Pré-produção', 'Custo direto', 'Unidade', 1.0, 1.0, null, 500.0, 500.0, 0, null, null, null),
('ORC-2026-0016-INMUSIC-CENARIO-V01', 6, 'Construção', null, 'Arte / styling', 'Pré-produção', 'Trabalho interno', 'Hora', 1.0, 18.0, 35.0, 35.0, null, 18.0, null, null, null),
('ORC-2026-0016-INMUSIC-CENARIO-V01', 7, 'Montagens', null, 'Equipa Casota · Rodagem', 'Produção', 'Trabalho interno', 'Hora', 1.0, 4.0, 35.0, 35.0, null, 4.0, null, null, null),
('ORC-2026-0016-INMUSIC-CENARIO-V01', 8, 'Subcontratação · Produção', null, 'Subcontratações técnicas', 'Produção', 'Subcontratação', 'Dia', 1.0, 2.5, null, 150.0, 150.0, 0, null, null, null),
('ORC-2026-0016-INMUSIC-CENARIO-V01', 9, 'Combustível', null, 'Deslocações / alojamento', 'Produção', 'Custo direto', 'Unidade', 1.0, 1.0, null, 30.0, 30.0, 0, null, null, null),
('ORC-2026-0016-INMUSIC-CENARIO-V01', 10, 'Materiais', 'Impressões Pop Up', 'Materiais produção', 'Produção', 'Custo direto', 'Unidade', 1.0, 1.0, null, 1000.0, 1000.0, 0, null, null, null),
('ORC-2026-0016-INMUSIC-CENARIO-V01', 11, 'Materiais', 'Máquina do Tempo', 'Materiais produção', 'Produção', 'Custo direto', 'Unidade', 1.0, 1.0, null, 400.0, 400.0, 0, null, null, null)
) as v(versao, ordem, servico, papel, categoria, fase, tipo, unidade, equipa, quantidade, preco_tabela, preco, custo_ext, horas, titular, meses, territorio)
where v.versao in (select id from imp_ver);

update orcamento_versao v set estado = i.estado::estado_versao, data_adjudicacao = i.data_adj from imp_ver i where v.id = i.id;
update projeto p set estado = 'adjudicado' where estado in ('sem_orcamento', 'em_orcamento')
  and exists (select 1 from orcamento o join orcamento_versao v on v.orcamento_id = o.id where o.projeto_id = p.id and v.estado = 'adjudicado');
update projeto p set estado = 'em_orcamento' where estado = 'sem_orcamento' and exists (select 1 from orcamento o where o.projeto_id = p.id);

-- cadastro de ativos (amortizações de 2026); os ativos criados ou mexidos na app (confirmados, vendidos, corrigidos) ficam como estão
create temp table at_manter on commit drop as
select id from ativo where id in ('2026.00027', '2026.00028', '2026.00029', '2026.00019', '2026.00018', '2026.00026', '2026.00012', '2026.00013', '2026.00014', '2026.00015', '2026.00016', '2026.00017', '2026.00020', '2026.00021', '2026.00022', '2026.00023', '2026.00024', '2026.00025', '2026.00030', '2024.00001', '2025.00002', '2025.00003', '2025.00004', '2025.00005', '2025.00006', '2025.00007', '2025.00008', '2025.00009', '2025.00010', '2025.00011', 'GEST-PYXIS-12K', 'GEST-PYXIS-12K-ACESSORIOS', 'GEST-VILTROX-EF-L', 'GEST-TILTA-PYXIS-CAGE', 'GEST-TENDA-PRO-3X3', 'GEST-MAQUINA-CAFE', 'GEST-PACO-MIG-0061', 'GEST-PACO-MIG-0064', 'GEST-PACO-MIG-0068', 'GEST-PACO-MIG-0144', 'GEST-PACO-MIG-0095', 'GEST-PACO-MIG-0134', 'GEST-PACO-MIG-0155', 'GEST-EQUIPAMENTO-MIG-0055', 'GEST-EQUIPAMENTO-MIG-0056', 'GEST-EQUIPAMENTO-MIG-0058', 'GEST-PACO-DESP-965871D7', 'GEST-PACO-DESP-CD67C596', 'GEST-LEG-019-2026', 'GEST-LEG-013-2026', 'GEST-LEG-014-2026', 'GEST-LEG-011-2026', 'GEST-20261210-113110-9E95DEB8', 'GEST-20261210-114131-C21F7A55', 'GEST-20261210-114708-A6E1CB98', 'GEST-20261210-160902-688F5386', 'GEST-20261216-155319-02708AE7', 'GEST-20261217-143530-E5FFAC15', 'GEST-20261217-143824-7F61C0A5', 'GEST-20261217-144003-DD3867B8', 'GEST-20261217-153056-C4822E0E', 'GEST-20261217-153410-7E4B7D9A', 'GEST-20261217-153556-3C909F34', 'GEST-20261217-153711-DE01710F', 'GEST-20261217-153900-403D8277', 'GEST-20261217-154015-F46B0578', 'GEST-20261217-154130-AB0DB336', 'GEST-20261217-154339-1B719301', 'GEST-20261218-150505-1FC1738E', 'GEST-20261218-181528-D84ACDED') and (criado_por is not null or editado_na_app is not null
  or exists (select 1 from amortizacao_confirmada c where c.ativo_id = ativo.id and c.editado_na_app is not null));
delete from amortizacao_confirmada where ativo_id in ('2026.00027', '2026.00028', '2026.00029', '2026.00019', '2026.00018', '2026.00026', '2026.00012', '2026.00013', '2026.00014', '2026.00015', '2026.00016', '2026.00017', '2026.00020', '2026.00021', '2026.00022', '2026.00023', '2026.00024', '2026.00025', '2026.00030', '2024.00001', '2025.00002', '2025.00003', '2025.00004', '2025.00005', '2025.00006', '2025.00007', '2025.00008', '2025.00009', '2025.00010', '2025.00011', 'GEST-PYXIS-12K', 'GEST-PYXIS-12K-ACESSORIOS', 'GEST-VILTROX-EF-L', 'GEST-TILTA-PYXIS-CAGE', 'GEST-TENDA-PRO-3X3', 'GEST-MAQUINA-CAFE', 'GEST-PACO-MIG-0061', 'GEST-PACO-MIG-0064', 'GEST-PACO-MIG-0068', 'GEST-PACO-MIG-0144', 'GEST-PACO-MIG-0095', 'GEST-PACO-MIG-0134', 'GEST-PACO-MIG-0155', 'GEST-EQUIPAMENTO-MIG-0055', 'GEST-EQUIPAMENTO-MIG-0056', 'GEST-EQUIPAMENTO-MIG-0058', 'GEST-PACO-DESP-965871D7', 'GEST-PACO-DESP-CD67C596', 'GEST-LEG-019-2026', 'GEST-LEG-013-2026', 'GEST-LEG-014-2026', 'GEST-LEG-011-2026', 'GEST-20261210-113110-9E95DEB8', 'GEST-20261210-114131-C21F7A55', 'GEST-20261210-114708-A6E1CB98', 'GEST-20261210-160902-688F5386', 'GEST-20261216-155319-02708AE7', 'GEST-20261217-143530-E5FFAC15', 'GEST-20261217-143824-7F61C0A5', 'GEST-20261217-144003-DD3867B8', 'GEST-20261217-153056-C4822E0E', 'GEST-20261217-153410-7E4B7D9A', 'GEST-20261217-153556-3C909F34', 'GEST-20261217-153711-DE01710F', 'GEST-20261217-153900-403D8277', 'GEST-20261217-154015-F46B0578', 'GEST-20261217-154130-AB0DB336', 'GEST-20261217-154339-1B719301', 'GEST-20261218-150505-1FC1738E', 'GEST-20261218-181528-D84ACDED') and ativo_id not in (select id from at_manter);
delete from ativo where id in ('2026.00027', '2026.00028', '2026.00029', '2026.00019', '2026.00018', '2026.00026', '2026.00012', '2026.00013', '2026.00014', '2026.00015', '2026.00016', '2026.00017', '2026.00020', '2026.00021', '2026.00022', '2026.00023', '2026.00024', '2026.00025', '2026.00030', '2024.00001', '2025.00002', '2025.00003', '2025.00004', '2025.00005', '2025.00006', '2025.00007', '2025.00008', '2025.00009', '2025.00010', '2025.00011', 'GEST-PYXIS-12K', 'GEST-PYXIS-12K-ACESSORIOS', 'GEST-VILTROX-EF-L', 'GEST-TILTA-PYXIS-CAGE', 'GEST-TENDA-PRO-3X3', 'GEST-MAQUINA-CAFE', 'GEST-PACO-MIG-0061', 'GEST-PACO-MIG-0064', 'GEST-PACO-MIG-0068', 'GEST-PACO-MIG-0144', 'GEST-PACO-MIG-0095', 'GEST-PACO-MIG-0134', 'GEST-PACO-MIG-0155', 'GEST-EQUIPAMENTO-MIG-0055', 'GEST-EQUIPAMENTO-MIG-0056', 'GEST-EQUIPAMENTO-MIG-0058', 'GEST-PACO-DESP-965871D7', 'GEST-PACO-DESP-CD67C596', 'GEST-LEG-019-2026', 'GEST-LEG-013-2026', 'GEST-LEG-014-2026', 'GEST-LEG-011-2026', 'GEST-20261210-113110-9E95DEB8', 'GEST-20261210-114131-C21F7A55', 'GEST-20261210-114708-A6E1CB98', 'GEST-20261210-160902-688F5386', 'GEST-20261216-155319-02708AE7', 'GEST-20261217-143530-E5FFAC15', 'GEST-20261217-143824-7F61C0A5', 'GEST-20261217-144003-DD3867B8', 'GEST-20261217-153056-C4822E0E', 'GEST-20261217-153410-7E4B7D9A', 'GEST-20261217-153556-3C909F34', 'GEST-20261217-153711-DE01710F', 'GEST-20261217-153900-403D8277', 'GEST-20261217-154015-F46B0578', 'GEST-20261217-154130-AB0DB336', 'GEST-20261217-154339-1B719301', 'GEST-20261218-150505-1FC1738E', 'GEST-20261218-181528-D84ACDED') and id not in (select id from at_manter);
insert into ativo (id, descricao, valor, vida_anos, inicio, acumulada_toc_inicial, suportado_por_socio, provisorio)
select id, descricao, valor::numeric, vida::numeric, inicio::date, acum::numeric, socio::boolean, prov::boolean from (values
('2026.00027', 'RAD-2 Shockmount', 194.43, 1.0, '2026-03-13', null, false, false),
('2026.00028', '2017 Shotgun Microphone', 763.41, 4.0, '2026-03-14', null, false, false),
('2026.00029', 'Sanken COS-11D-BK EW', 616.26, 4.0, '2026-03-14', null, false, false),
('2026.00019', 'Macbook pro Apple Preto', 1275.61, 3.0, '2026-03-19', null, true, false),
('2026.00018', 'Apple MBA 15M410C', 974.8, 3.0, '2026-03-25', null, true, false),
('2026.00026', 'AMBITFIL AS-300', 93.71, 1.0, '2026-04-23', null, false, false),
('2026.00012', 'Camera/Camcorder Action Stabilizing', 47.92, 1.0, '2026-04-24', null, false, false),
('2026.00013', 'Multifunctional Cold Shoe Mount Plate', 11.78, 1.0, '2026-04-24', null, false, false),
('2026.00014', '12 Avalon Boom Pole', 424.86, 4.0, '2026-04-24', null, false, false),
('2026.00015', '12cm Nimbus Windshield', 71.1, 1.0, '2026-04-24', null, false, false),
('2026.00016', 'Field Monitor 15.4 inch', 916.92, 4.0, '2026-04-24', null, false, false),
('2026.00017', 'Acrylic Clapperboard', 10.28, 1.0, '2026-04-24', null, false, false),
('2026.00020', 'Storm 1200x', 2555.52, 4.0, '2026-04-24', null, false, false),
('2026.00021', 'Pro Scrim All In One', 762.11, 4.0, '2026-04-24', null, false, false),
('2026.00022', 'CF12 Compact Fresnel', 696.51, 4.0, '2026-04-24', null, false, false),
('2026.00023', 'CF12 Barn doors', 141.9, 1.0, '2026-04-24', null, false, false),
('2026.00024', 'MD-756140 40IN (2 unidades)', 585.69, 4.0, '2026-04-24', null, false, false),
('2026.00025', 'Elite R MINI CF MS', 528.58, 4.0, '2026-04-24', null, false, false),
('2026.00030', 'Power Station 3000W 2048Wh expansível c/ bateria', 934.15, 3.0, '2026-06-12', null, false, false),
('2024.00001', 'Apple Mac Studio', 1692.4, 3.0, '2024-12-10', null, false, false),
('2025.00002', 'TV LG', 447.15, 7.0, '2025-03-17', null, false, false),
('2025.00003', 'Canon CSC', 1124.08, 4.0, '2025-07-22', 281.02, false, false),
('2025.00004', 'Blackmagic Pocket Cinema', 2500.0, 4.0, '2025-10-20', 625.0, false, false),
('2025.00005', 'Mac Book Apple 13', 813.0, 3.0, '2025-11-06', null, false, false),
('2025.00006', 'EF-EOS R - Adaptador Canon', 90.4, 1.0, '2025-07-17', 90.4, false, false),
('2025.00007', 'HP Envy Inspire 7920e', 85.49, 1.0, '2025-06-13', 85.49, false, false),
('2025.00008', 'Theos Digital Wireless 2ch Kit', 872.09, 3.0, '2025-08-12', 121.1, false, false),
('2025.00009', 'Discos rígidos e de armazenamento', 4450.86, 4.0, '2025-10-14', null, false, false),
('2025.00010', 'Soundcore Boom 2', 70.24, 1.0, '2025-10-07', 70.24, false, false),
('2025.00011', 'Optical Snoot GOBO Projector', 129.98, 1.0, '2025-03-25', 129.98, false, false),
('GEST-PYXIS-12K', 'Blackmagic PYXIS 12K · corpo', 3685.0, 4.0, '2026-10-29', null, false, false),
('GEST-PYXIS-12K-ACESSORIOS', 'Acessórios da Blackmagic PYXIS 12K', 1762.0, 1.0, '2026-10-29', null, false, false),
('GEST-VILTROX-EF-L', 'Adaptador Viltrox EF-L Pro', 235.29, 1.0, '2026-10-24', null, false, false),
('GEST-TILTA-PYXIS-CAGE', 'Cage Tilta para Blackmagic PYXIS', 338.74, 1.0, '2026-10-27', null, false, false),
('GEST-TENDA-PRO-3X3', 'Tenda Pro 3 × 3 m', 535.61, 4.0, '2026-09-20', null, false, false),
('GEST-MAQUINA-CAFE', 'Máquina de café Darty', 41.45, 1.0, '2026-09-25', null, false, false),
('GEST-PACO-MIG-0061', 'iPhone 17 · Patrícia Ferreira', 1341.38, 3.0, '2026-01-22', null, true, false),
('GEST-PACO-MIG-0064', 'iPhone 17 · Rita', 1007.32, 3.0, '2026-02-12', null, true, false),
('GEST-PACO-MIG-0068', 'iPhone · Manel', 475.05, 3.0, '2026-02-27', null, true, false),
('GEST-PACO-MIG-0144', 'iPhone 15 · Telmo', 472.81, 3.0, '2026-04-29', null, true, false),
('GEST-PACO-MIG-0095', 'Apple Watch', 205.79, 3.0, '2026-05-08', null, true, false),
('GEST-PACO-MIG-0134', 'Xiaomi TV Box', 68.27, 3.0, '2026-07-11', null, true, false),
('GEST-PACO-MIG-0155', 'Aspirador/soprador Lidl', 24.38, 1.0, '2026-09-12', null, true, false),
('GEST-EQUIPAMENTO-MIG-0055', 'SmallRig · cabo em espiral', 17.59, 1.0, '2026-09-19', null, false, false),
('GEST-EQUIPAMENTO-MIG-0056', 'Brother PTH110 · rotuladora', 27.49, 1.0, '2026-09-19', null, false, false),
('GEST-EQUIPAMENTO-MIG-0058', 'UGREEN FineTrack · localizador', 19.62, 1.0, '2026-09-19', null, false, false),
('GEST-PACO-DESP-965871D7', 'iPhone 17 Pro – Manel', 974.7967, 3.0, '2026-12-10', null, true, false),
('GEST-PACO-DESP-CD67C596', 'MacBook Air 13"', 1056.0976, 3.0, '2026-12-01', null, true, false),
('GEST-LEG-019-2026', 'Luz Aputure Storm 400x', 1150.0, 3.0, '2026-07-14', null, false, true),
('GEST-LEG-013-2026', 'Accsoon CineView Pro', 871.51, 2.0, '2026-10-07', null, false, true),
('GEST-LEG-014-2026', 'Walkie-talkies', 549.75, 3.0, '2026-08-26', null, false, true),
('GEST-LEG-011-2026', 'Projetor Panasonic PT-VMZ51S', 1281.38, 3.0, '2026-05-21', null, false, true),
('GEST-20261210-113110-9E95DEB8', '2x walkie talkies', 285.04, 3.0, '2026-11-27', null, false, true),
('GEST-20261210-114131-C21F7A55', 'Iphone 15 pro Adriana', 641.56, 2.0, '2026-12-04', null, false, true),
('GEST-20261210-114708-A6E1CB98', 'Ipad 11', 469.0, 2.0, '2026-11-30', null, false, true),
('GEST-20261210-160902-688F5386', 'Router Estúdio de som', 45.5, 1.0, '2026-12-10', null, false, true),
('GEST-20261216-155319-02708AE7', 'Sigma Mount Converter', 96.75, 1.0, '2026-12-04', null, false, true),
('GEST-20261217-143530-E5FFAC15', 'Kit Filtro True Color ND Variable', 235.69, 1.0, '2026-12-15', null, false, true),
('GEST-20261217-143824-7F61C0A5', 'Cyber Power (UPS)', 406.61, 3.0, '2026-12-16', null, false, true),
('GEST-20261217-144003-DD3867B8', 'ASUS ProArt 6K - Monitor Edição', 990.91, 3.0, '2026-12-17', null, false, true),
('GEST-20261217-153056-C4822E0E', 'Samsung T7 SSD', 215.16, 3.0, '2026-07-18', null, false, true),
('GEST-20261217-153410-7E4B7D9A', 'Bateria 2X Blumax Sony', 38.51, 1.0, '2026-07-14', null, false, true),
('GEST-20261217-153556-3C909F34', 'K&F CONCEPT NANO-CELL Filtro ND', 129.26, 2.0, '2026-09-04', null, false, true),
('GEST-20261217-153711-DE01710F', 'Alvins Cabo Ultra HD 8K', 15.38, 1.0, '2026-09-04', null, false, true),
('GEST-20261217-153900-403D8277', 'K&F CONCEPT NANO-CELL Filtro ND', 52.36, 2.0, '2026-09-03', null, false, true),
('GEST-20261217-154015-F46B0578', 'Leitor de cartões CFexpress', 92.98, 2.0, '2026-10-28', null, false, true),
('GEST-20261217-154130-AB0DB336', 'Carregador USB C Anker', 49.58, 3, '2026-11-19', null, false, true),
('GEST-20261217-154339-1B719301', 'Desumidificador Pro Breeze', 161.98, 3.0, '2026-12-01', null, false, true),
('GEST-20261218-150505-1FC1738E', 'Discos Seagate NAS', 2663.82, 4.0, '2026-12-18', null, false, true),
('GEST-20261218-181528-D84ACDED', 'Baterias Hawk-woods e blackmagic', 459.0, 3.0, '2026-12-17', null, false, true)
) as v(id, descricao, valor, vida, inicio, acum, socio, prov) where v.id not in (select id from at_manter)
  and v.id not in (select chave from registo_apagado where tabela = 'ativo');   -- apagados ou passados a custo na app não voltam
insert into amortizacao_confirmada (ativo_id, exercicio, valor)
select v.id, 2026, v.valor::numeric from (values (null::text, null::numeric)) as v(id, valor)
where v.id is not null and v.id not in (select id from at_manter) and exists (select 1 from ativo x where x.id = v.id) on conflict do nothing;
update ativo a set despesa_id = v.despesa from (values ('2026.00026', 'MIG-0017'), ('GEST-MAQUINA-CAFE', 'MIG-0060'), ('GEST-PACO-MIG-0061', 'MIG-0061'), ('GEST-PACO-MIG-0064', 'MIG-0064'), ('GEST-PACO-MIG-0068', 'MIG-0068'), ('2026.00019', 'MIG-0069'), ('2026.00018', 'MIG-0071'), ('GEST-PACO-MIG-0095', 'MIG-0095'), ('GEST-PACO-MIG-0134', 'MIG-0134'), ('GEST-PACO-MIG-0144', 'MIG-0144'), ('GEST-PACO-MIG-0155', 'MIG-0155'), ('GEST-EQUIPAMENTO-MIG-0055', 'MIG-0055'), ('GEST-EQUIPAMENTO-MIG-0056', 'MIG-0056'), ('GEST-EQUIPAMENTO-MIG-0058', 'MIG-0058'), ('GEST-PACO-DESP-965871D7', 'DESP-965871D7'), ('GEST-PACO-DESP-CD67C596', 'DESP-CD67C596')) as v(ativo, despesa)
where a.id = v.ativo and a.id not in (select id from at_manter) and exists (select 1 from despesa d where d.id = v.despesa) and not exists (select 1 from ativo x where x.despesa_id = v.despesa);


select 'orçamentos' as o_que, count(*)::text as quantos from orcamento where id in (select id from imp_ids)
union all select 'versões', count(*)::text from orcamento_versao where orcamento_id in (select id from imp_ids)
union all select 'linhas', count(*)::text from orcamento_linha where versao_id in (select v.id from orcamento_versao v where v.orcamento_id in (select id from imp_ids))
union all select 'ativos', count(*)::text from ativo where id in ('2026.00027', '2026.00028', '2026.00029', '2026.00019', '2026.00018', '2026.00026', '2026.00012', '2026.00013', '2026.00014', '2026.00015', '2026.00016', '2026.00017', '2026.00020', '2026.00021', '2026.00022', '2026.00023', '2026.00024', '2026.00025', '2026.00030', '2024.00001', '2025.00002', '2025.00003', '2025.00004', '2025.00005', '2025.00006', '2025.00007', '2025.00008', '2025.00009', '2025.00010', '2025.00011', 'GEST-PYXIS-12K', 'GEST-PYXIS-12K-ACESSORIOS', 'GEST-VILTROX-EF-L', 'GEST-TILTA-PYXIS-CAGE', 'GEST-TENDA-PRO-3X3', 'GEST-MAQUINA-CAFE', 'GEST-PACO-MIG-0061', 'GEST-PACO-MIG-0064', 'GEST-PACO-MIG-0068', 'GEST-PACO-MIG-0144', 'GEST-PACO-MIG-0095', 'GEST-PACO-MIG-0134', 'GEST-PACO-MIG-0155', 'GEST-EQUIPAMENTO-MIG-0055', 'GEST-EQUIPAMENTO-MIG-0056', 'GEST-EQUIPAMENTO-MIG-0058', 'GEST-PACO-DESP-965871D7', 'GEST-PACO-DESP-CD67C596', 'GEST-LEG-019-2026', 'GEST-LEG-013-2026', 'GEST-LEG-014-2026', 'GEST-LEG-011-2026', 'GEST-20261210-113110-9E95DEB8', 'GEST-20261210-114131-C21F7A55', 'GEST-20261210-114708-A6E1CB98', 'GEST-20261210-160902-688F5386', 'GEST-20261216-155319-02708AE7', 'GEST-20261217-143530-E5FFAC15', 'GEST-20261217-143824-7F61C0A5', 'GEST-20261217-144003-DD3867B8', 'GEST-20261217-153056-C4822E0E', 'GEST-20261217-153410-7E4B7D9A', 'GEST-20261217-153556-3C909F34', 'GEST-20261217-153711-DE01710F', 'GEST-20261217-153900-403D8277', 'GEST-20261217-154015-F46B0578', 'GEST-20261217-154130-AB0DB336', 'GEST-20261217-154339-1B719301', 'GEST-20261218-150505-1FC1738E', 'GEST-20261218-181528-D84ACDED');
commit;
