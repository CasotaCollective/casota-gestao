-- Importação de 2026 · 6 · Outros proveitos (5), valores previstos por projeto (76) e cadastro de ativos (70, dos quais 22 provisórios)
-- Gerado por scripts/importacao/gerar_sql.py a partir do ficheiro de gestão financeira. Pode correr mais do que uma vez.
begin;
delete from outro_proveito where origem = 'migracao_2026' and editado_na_app is null;
insert into outro_proveito (data, entidade, descricao, valor, observacoes, projeto_id, origem, criado_por)
select v.data::date, v.entidade::text, v.descricao::text, v.valor::numeric, v.obs::text, (select p.id from projeto p where p.id = v.proj), 'migracao_2026', null from (values
('2026-01-05', 'DGArtes', 'Sub. Exploração (Khana)', 10000.0, null, 'PROJ-LEGACY-2026-0049'),
('2026-07-06', 'Segurança Social', 'Apoio Tempestade Kristin - Isenção SS', 10094.31, null, null),
('2026-07-07', 'IEFP', 'Apoio Tempestade Kristin', 4194.15, null, null),
('2026-07-08', 'IEFP', 'Apoio Estágio Adriana - Subsídio', 6547.08, null, null),
('2026-07-09', null, 'Outros rendimentos', 141.71, null, null)
) as v(data, entidade, descricao, valor, obs, proj)
where not exists (select 1 from outro_proveito o where o.origem = 'migracao_2026' and o.data = v.data::date and o.descricao = v.descricao::text);

delete from projeto_previsto where origem = 'migracao_2026' and editado_na_app is null;
insert into projeto_previsto (projeto_id, adjudicado, horas_previstas, horas_pre, horas_prod, horas_pos, origem)
select v.id, v.adj::numeric, v.horas::numeric, v.pre::numeric, v.prod::numeric, v.pos::numeric, 'migracao_2026' from (values
('PROJ-LEGACY-2026-0001', 1500.0, 76.0, 0.0, 52.0, 24.0),
('PROJ-LEGACY-2026-0002', 1000.0, 8.0, 0.0, 0.0, 8.0),
('PROJ-LEGACY-2026-0003', 2000.0, 77.0, 37.0, 33.0, 7.0),
('PROJ-LEGACY-2026-0004', 2000.0, 59.0, 27.0, 24.0, 8.0),
('PROJ-LEGACY-2026-0005', null, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0006', 3750.0, 68.0, 12.0, 40.0, 16.0),
('PROJ-2026-MANUAL-CASA-VARELA-NAPOLEAO', 3750.0, 0.0, null, null, null),
('PROJ-LEGACY-2026-0008', 3750.0, 68.0, 12.0, 40.0, 16.0),
('PROJ-LEGACY-2026-0009', 1350.0, 40.0, 2.0, 26.0, 12.0),
('PROJ-LEGACY-2026-0010', 250.0, 10.5, 0.0, 10.5, 0.0),
('PROJ-LEGACY-2026-0011', 120.0, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0012', 150.0, 16.0, 0.0, 16.0, 0.0),
('PROJ-LEGACY-2026-0013', 0.0, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0014', 750.0, 20.0, 0.0, 10.0, 10.0),
('PROJ-LEGACY-2026-0015', 750.0, 20.0, 0.0, 10.0, 10.0),
('PROJ-LEGACY-2026-0016', 750.0, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0018', 2000.0, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0019', 5200.0, 143.0, 22.0, 79.0, 42.0),
('PROJ-LEGACY-2026-0020', 700.0, 29.5, 0.0, 29.5, 0.0),
('PROJ-LEGACY-2026-0021', 300.0, 12.5, 0.0, 12.5, 0.0),
('PROJ-LEGACY-2026-0022', 1300.0, 52.0, 0.0, 40.0, 12.0),
('PROJ-LEGACY-2026-0023', 1300.0, 52.0, 0.0, 40.0, 12.0),
('PROJ-LEGACY-2026-0024', 1100.0, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0025', 900.0, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0026', null, 76.0, 32.0, 30.0, 14.0),
('PROJ-LEGACY-2026-0027', null, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0028', 6000.0, 533.0, 267.0, 210.0, 56.0),
('PROJ-LEGACY-2026-0029', 54152.11, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0030', 46000.0, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0031', 3000.0, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0032', null, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0033', 7150.0, 187.0, 0.0, 187.0, 0.0),
('PROJ-LEGACY-2026-0034', 6300.0, 123.0, 14.0, 67.0, 42.0),
('PROJ-LEGACY-2026-0035', null, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0036', 30500.0, 256.0, 140.0, 80.0, 36.0),
('PROJ-LEGACY-2026-0037', 21750.0, 277.0, 163.0, 74.0, 40.0),
('PROJ-LEGACY-2026-0038', 59500.0, 731.0, 260.0, 436.0, 35.0),
('PROJ-LEGACY-2026-0039', 18916.97, 253.0, 104.0, 112.0, 37.0),
('PROJ-LEGACY-2026-0040', 1100.0, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0041', 0.0, 434.0, 49.0, 315.0, 70.0),
('PROJ-LEGACY-2026-0042', 0.0, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0043', 34550.0, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0044', 4000.0, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0045', 45000.0, 657.0, 285.0, 292.0, 80.0),
('PROJ-LEGACY-2026-0046', 0.0, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0047', 150.0, 6.5, 0.0, 6.5, 0.0),
('PROJ-LEGACY-2026-0048', 0.0, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0049', 0.0, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0050', 450.0, 18.75, 0.0, 18.75, 0.0),
('PROJ-LEGACY-2026-0051', 3000.0, 76.0, 26.0, 33.0, 17.0),
('PROJ-LEGACY-2026-0052', 0.0, 10.4, 0.0, 10.4, 0.0),
('PROJ-LEGACY-2026-0053', 0.0, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0054', 5000.0, 93.0, 8.0, 50.0, 35.0),
('PROJ-LEGACY-2026-0055', 4200.0, 252.0, 0.0, 252.0, 0.0),
('PROJ-LEGACY-2026-0056', 0.0, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0057', 2000.0, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0058', 360.0, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0059', 180.0, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0060', 180.0, 7.5, 0.0, 7.5, 0.0),
('PROJ-LEGACY-2026-0061', 180.0, 7.5, 0.0, 7.5, 0.0),
('PROJ-LEGACY-2026-0062', 0.0, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0063', 290.0, 8.5, 0.5, 0.0, 8.0),
('PROJ-LEGACY-2026-0064', 0.0, 7.0, 0.0, 0.0, 7.0),
('PROJ-LEGACY-2026-0065', 0.0, 7.0, 0.0, 0.0, 7.0),
('PROJ-LEGACY-2026-0066', 0.0, 7.0, 0.0, 0.0, 7.0),
('PROJ-LEGACY-2026-0067', 0.0, 0.0, 0.0, 0.0, 0.0),
('PROJ-LEGACY-2026-0068', 3520.0, 79.0, 2.0, 35.0, 42.0),
('PROJ-LEGACY-2026-0069', 1200.0, 139.0, 70.0, 48.0, 21.0),
('PROJ-LEGACY-2026-0070', 150.0, 0.0, 0.0, 0.0, 0.0),
('PROJ-2026-0007-MAPAS-LEIRIA', 3500.0, 79.0, 5.0, 48.0, 26.0),
('PROJ-2026-0002-LIVE-MULHERES-SEC-XXI', 790.0, 25.0, 10.0, 15.0, 0.0),
('PROJ-2026-0003-GUIMARAES', 13500.0, 327.0, 48.0, 177.0, 102.0),
('PROJ-2026-0009-MAISMENOS', 0.0, 0.0, 0.0, 0.0, 0.0),
('PROJ-2026-0010-VOZ-OFF', 80.0, 2.0, 0.0, 0.0, 2.0),
('PROJ-2026-0011-INMUSIC-CENARIO', 3400.0, 31.0, 27.0, 4.0, 0.0),
('PROJ-2026-MANUAL-COMERCIAL-ENTER-THE-VOID', 200.0, 0.0, null, null, null)
) as v(id, adj, horas, pre, prod, pos)
where exists (select 1 from projeto p where p.id = v.id) and not exists (select 1 from projeto_previsto x where x.projeto_id = v.id);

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


select 'outros proveitos' as o_que, to_char(sum(valor), 'FM9999999D00') as quantos from outro_proveito where origem = 'migracao_2026'
union all select 'projetos com previsto', count(*)::text from projeto_previsto where origem = 'migracao_2026'
union all select 'ativos', count(*)::text from ativo where id in ('2026.00027', '2026.00028', '2026.00029', '2026.00019', '2026.00018', '2026.00026', '2026.00012', '2026.00013', '2026.00014', '2026.00015', '2026.00016', '2026.00017', '2026.00020', '2026.00021', '2026.00022', '2026.00023', '2026.00024', '2026.00025', '2026.00030', '2024.00001', '2025.00002', '2025.00003', '2025.00004', '2025.00005', '2025.00006', '2025.00007', '2025.00008', '2025.00009', '2025.00010', '2025.00011', 'GEST-PYXIS-12K', 'GEST-PYXIS-12K-ACESSORIOS', 'GEST-VILTROX-EF-L', 'GEST-TILTA-PYXIS-CAGE', 'GEST-TENDA-PRO-3X3', 'GEST-MAQUINA-CAFE', 'GEST-PACO-MIG-0061', 'GEST-PACO-MIG-0064', 'GEST-PACO-MIG-0068', 'GEST-PACO-MIG-0144', 'GEST-PACO-MIG-0095', 'GEST-PACO-MIG-0134', 'GEST-PACO-MIG-0155', 'GEST-EQUIPAMENTO-MIG-0055', 'GEST-EQUIPAMENTO-MIG-0056', 'GEST-EQUIPAMENTO-MIG-0058', 'GEST-PACO-DESP-965871D7', 'GEST-PACO-DESP-CD67C596', 'GEST-LEG-019-2026', 'GEST-LEG-013-2026', 'GEST-LEG-014-2026', 'GEST-LEG-011-2026', 'GEST-20261210-113110-9E95DEB8', 'GEST-20261210-114131-C21F7A55', 'GEST-20261210-114708-A6E1CB98', 'GEST-20261210-160902-688F5386', 'GEST-20261216-155319-02708AE7', 'GEST-20261217-143530-E5FFAC15', 'GEST-20261217-143824-7F61C0A5', 'GEST-20261217-144003-DD3867B8', 'GEST-20261217-153056-C4822E0E', 'GEST-20261217-153410-7E4B7D9A', 'GEST-20261217-153556-3C909F34', 'GEST-20261217-153711-DE01710F', 'GEST-20261217-153900-403D8277', 'GEST-20261217-154015-F46B0578', 'GEST-20261217-154130-AB0DB336', 'GEST-20261217-154339-1B719301', 'GEST-20261218-150505-1FC1738E', 'GEST-20261218-181528-D84ACDED')
union all select 'ativos provisórios', count(*)::text from ativo where provisorio;
commit;
