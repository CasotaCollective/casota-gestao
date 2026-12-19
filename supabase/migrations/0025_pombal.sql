-- 0025 · CM Pombal: os 3 espetáculos por ordem das faturas (confirmado pelo Miguel a 19/12/2026)
select public.repartir_fatura('FT 2026/21', '{"PROJ-LEGACY-2026-0008": 3750}');                -- Taciturna (maio, recebida)
select public.repartir_fatura('FT 2026/36', '{"PROJ-LEGACY-2026-0006": 3750}');                -- Cabo do Mundo (julho, recebida)
select public.repartir_fatura('FT 2026/57', '{"PROJ-2026-MANUAL-CASA-VARELA-NAPOLEAO": 3750}'); -- Napoleão (novembro, por receber)
