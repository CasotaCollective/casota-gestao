-- 0028 · «Concluído» não vem do pagamento. Na importação, os projetos já pagos no Excel ficaram «Concluído»;
--        os que tiveram horas desde outubro voltam a «Em produção» (o gestor fecha-os quando acabarem).
update projeto set estado = 'em_producao'
where estado = 'concluido' and fechado_em is null and id in (
  'PROJ-LEGACY-2026-0008', 'PROJ-LEGACY-2026-0069', 'PROJ-2026-0002-LIVE-MULHERES-SEC-XXI', 'PROJ-LEGACY-2026-0006',
  'PROJ-LEGACY-2026-0023', 'PROJ-LEGACY-2026-0016', 'PROJ-LEGACY-2026-0028', 'PROJ-LEGACY-2026-0030');
