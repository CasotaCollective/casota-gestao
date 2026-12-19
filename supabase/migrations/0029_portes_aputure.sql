-- 0029 · Portes DHL (150 €) da fatura CVP 420046043 (24/04/2026: luzes Aputure, Pro Scrim, C-stands, tripé Camgear).
-- O custo de aquisição de um bem inclui o transporte: os 150 € repartem-se pelos 6 ativos na proporção do valor
-- (como já estava feito na outra fatura CVP desse dia, a 420046042, com os 50 € de envio). Total: 5 120,31 € → 5 270,31 €.
update ativo a set valor = v.novo from (values
  ('2026.00020', 2482.78, 2555.52), ('2026.00021', 740.42, 762.11), ('2026.00022', 676.69, 696.51),
  ('2026.00023', 137.86, 141.90), ('2026.00024', 569.02, 585.69), ('2026.00025', 513.54, 528.58)
) as v(id, antigo, novo)
where a.id = v.id and a.valor = v.antigo;
