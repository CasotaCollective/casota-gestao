-- Importação de 2026 · 4/4 · Faturação: atribuir as faturas de 2026 aos projetos (74 atribuições)
-- Corre DEPOIS de importar o SAF-T de 2026 na app (Faturação → Importar SAF-T). Não mexe em faturas já atribuídas na app.
begin;
create temp table imp_fat (fatura text, projeto_id text, projeto text, valor numeric) on commit drop;
insert into imp_fat values
('FT 2025/97', null, 'FBAC & SS', 25126.42),
('FT 2025/99', null, 'FBAC & SS', 29025.69),
('FT 2026/2', null, 'RACQUET (AVENÇA)', 350.0),
('FT 2026/3', null, 'TEASER CONCORDA', 290.0),
('FT 2026/5', null, 'FBAC x SOUND PARTICLES', 3000.0),
('FT 2026/6', null, 'SLIDESHOW - BRUTOS', 360.0),
('FT 2026/7', null, 'FUEL - PONTO VERDE', 8950.0),
('FT 2026/8', null, 'SFE', 2000.0),
('FT 2026/9', null, 'LEIRENA LOULÉ', 450.0),
('FT 2026/10', null, 'CCER - ALUGUER LUZES', 120.0),
('FT 2026/11', null, 'RACQUET (AVENÇA)', 350.0),
('FT 2026/12', null, 'FUEL - IBERDROLA', 10000.0),
('FT 2026/13', null, 'CCER - FONTES SONORAS 1', 750.0),
('FT 2026/15', null, 'FUEL - PONTO VERDE', 9966.97),
('FT 2026/16', null, 'RACQUET (AVENÇA)', 350.0),
('FT 2026/17', null, 'POST POST POST', 2500.0),
('FT 2026/18', null, 'FUEL - PESTANA', 29750.0),
('FT 2026/19', null, 'CCER - FONTES SONORAS 2', 750.0),
('FT 2026/20', null, 'ALBATROZ - VIDEOCLIPE', 2000.0),
('FT 2026/21', null, 'CASA VARELA - CABO DO MUNDO', 3750.0),
('FT 2026/22', null, 'RACQUET (AVENÇA)', 350.0),
('FT 2026/23', null, 'FUEL - IBERDROLA', 11750.0),
('FT 2026/25', null, 'BONS SONS - SPOT', 2000.0),
('FT 2026/26', null, 'MILHANAS - DESERTO', 3000.0),
('FT 2026/27', null, 'FUEL - CHATBOT PONTO VERDE', 15250.0),
('FT 2026/28', null, 'RACQUET (AVENÇA)', 350.0),
('FT 2026/29', null, 'CCER - OMNILAB 1', 1300.0),
('FT 2026/30', null, 'SLIDESHOW - PORTO DE MÓS', 180.0),
('FT 2026/31', null, 'FUEL - PESTANA', 29750.0),
('FT 2026/33', null, 'RACQUET (AVENÇA)', 350.0),
('FT 2026/34', null, 'JORNAL LEIRIA - JINGLE', 150.0),
('FT 2026/35', null, 'FUEL - CHATBOT PONTO VERDE', 15250.0),
('FT 2026/37', null, 'CCER - NASCENTES', 5200.0),
('FT 2026/38', null, 'CCER - CAPÍTULO 1', 150.0),
('FT 2026/39', null, 'FILARMONIA - MÚSICA PARA TODOS', 6300.0),
('FT 2026/40', null, 'IDiPD - SER INCLUSAO', 9000.0),
('FT 2026/41', null, 'RACQUET (AVENÇA)', 350.0),
('FT 2026/42', null, 'FBAC + SS (GIJÓN + COURA)', 20000.0),
('FT 2026/43', null, 'CURTA BAIÃO', 2000.0),
('FT 2026/44', null, 'FBAC + SS (GIJÓN + COURA)', 26000.0),
('FT 2026/45', null, 'RACQUET (AVENÇA)', 350.0),
('FT 2026/46', null, 'CURTA BAIÃO', 1000.0),
('FT 2026/48', null, 'RACQUET (AVENÇA)', 350.0),
('FT 2026/49', null, 'CURTA BAIÃO', 3000.0),
('FT 2026/53', null, 'FESTIVAL A PORTA', 6650.0),
('FT 2026/54', null, 'CCER - FONTES SONORAS 3', 750.0),
('FT 2026/55', null, 'CCER - OMNILAB 2', 1300.0),
('FT 2026/56', null, 'RACQUET (AVENÇA)', 350.0),
('FT 2026/57', null, 'CASA VARELA - TACITURNA', 3750.0),
('FT 2026/58', null, 'CCER - MDT PROMO', 2000.0),
('FT 2026/59', null, 'MAPAS LEIRIA', 3500.0),
('FT 2026/62', null, 'CCER - OMNILAB +', 1100.0),
('FT 2026/63', null, 'YASMINNA - VIDEOCLIPE', 1200.0),
('FT 2026/65', null, 'Live Mulheres Sec XXI', 790.0),
('FT 2026/66', null, 'RACQUET (AVENÇA)', 350.0),
('FT 2026/67', null, 'Voz Off', 80.0),
('FT 2026/68', null, 'SLIDESHOW - VOZ OFF REERGUER LEIRIA', 180.0),
('FT 2026/69', null, 'MOSTRA JOVENS CRIADORES', 13500.0),
('FT 2026/70', null, 'InMusic - Cenário', 2500.0),
('FT 2026/24', 'PROJ-2026-MANUAL-COMERCIAL-ENTER-THE-VOID', null, 200.0),
('FT 2026/60', 'PROJ-LEGACY-2026-0045', 'IDiPD- CAMPANHA VÍDEO', 45000.0),
('FT 2026/60', 'PROJ-LEGACY-2026-0044', 'IDiPD - SUPER SITE', 4000.0),
('FT 2026/60', 'PROJ-LEGACY-2026-0043', 'IDiPD - SER INCLUSAO', 25550.0),
('FT 2026/32', 'PROJ-LEGACY-2026-0020', null, 700.0),
('FT 2026/32', 'PROJ-LEGACY-2026-0021', null, 300.0),
('FT 2026/47', 'PROJ-LEGACY-2026-0009', null, 1350.0),
('FT 2026/47', 'PROJ-LEGACY-2026-0010', null, 250.0),
('FT 2025/100', 'PROJ-LEGACY-2026-0060', null, 180.0),
('FT 2026/51', 'PROJ-LEGACY-2026-0070', null, 150.0),
('FT 2026/36', 'PROJ-2026-MANUAL-CASA-VARELA-NAPOLEAO', null, 3750.0),
('FT 2026/52', 'PROJ-LEGACY-2026-0001', null, 1500.0),
('FT 2026/52', 'PROJ-LEGACY-2026-0002', null, 1000.0),
('FT 2026/52', 'PROJ-LEGACY-2026-0033', null, 500.0),
('FT 2026/61', 'PROJ-LEGACY-2026-0025', null, 900.0);
update imp_fat i set projeto_id = coalesce(
  (select p.id from projeto p where p.id = i.projeto_id),
  (select p.id from projeto p where p.nome_norm = public.normalizar(i.projeto) limit 1),
  (select a.projeto_id from projeto_alias a where a.texto_norm = public.normalizar(i.projeto) limit 1));
create temp table imp_livres on commit drop as
select f.id from fatura f where not exists (select 1 from fatura_projeto fp where fp.fatura_id = f.id) and f.classificacao = 'projeto';
-- faturas com uma só linha ficam com o valor total da fatura (o Excel guardava o valor; a fatura manda)
insert into fatura_projeto (fatura_id, projeto_id, valor)
select i.fatura, i.projeto_id, case when count(*) over (partition by i.fatura) = 1 then f.base else i.valor end
from imp_fat i join fatura f on f.id = i.fatura
where i.projeto_id is not null and i.fatura in (select id from imp_livres)
on conflict do nothing;
update fatura set classificacao = 'outro_proveito' where id in ('FT 2026/50') and id in (select id from imp_livres);
select 'faturas atribuídas a projetos' as o_que, count(distinct fatura_id)::text as quantos from fatura_projeto
union all select 'outros proveitos', count(*)::text from fatura where classificacao = 'outro_proveito'
union all select 'por atribuir (escolher na app)', count(*)::text from fatura f where not f.anulada and f.classificacao = 'projeto' and not exists (select 1 from fatura_projeto fp where fp.fatura_id = f.id)
union all select 'projetos do Excel sem correspondência', coalesce(string_agg(distinct coalesce(projeto, '?') || ' (' || fatura || ')', ' | '), '—') from imp_fat where projeto_id is null
union all select 'faturas do Excel que não estão no SAF-T importado', coalesce(string_agg(distinct fatura, ' | '), '—') from imp_fat where fatura not in (select id from fatura);
commit;
