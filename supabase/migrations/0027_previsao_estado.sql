-- 0027 · Previsão: o que falta faturar num projeto pode passar para o ano seguinte (fica guardado).
--        YASMINNA - VIDEOCLIPE volta a «em produção» (vinha como concluído do estado financeiro do Excel; ainda tem edição).
alter table projeto add column if not exists previsao_ano int;   -- ano em que se prevê faturar o que falta (vazio = o ano em curso)
update projeto set estado = 'em_producao' where id = 'PROJ-LEGACY-2026-0069' and estado = 'concluido' and fechado_em is null;
