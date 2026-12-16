-- 0011 · Campos que vêm das despesas de 2026 e notas de crédito (valor negativo).
alter table despesa add column if not exists tipo_documento text not null default 'fatura' check (tipo_documento in ('fatura', 'nota_credito'));
alter table despesa add column if not exists meio_pagamento text;
alter table despesa add column if not exists subcategoria text;
alter table despesa add column if not exists observacoes text;
alter table despesa drop constraint if exists despesa_total_check;
alter table despesa add constraint despesa_total_check check (total >= 0 or tipo_documento = 'nota_credito');
-- categoria interna para as poucas horas de 2026 registadas sem projeto
insert into atividade_interna (id, nome, ausencia) values ('sem_projeto_2026', 'SEM PROJETO (2026)', false) on conflict do nothing;
-- os registos importados de 2026 podem ter mais de 24 h num bloco (há um caso no Excel: três registos iguais no mesmo dia)
alter table registo_horas drop constraint if exists registo_horas_horas_check;
alter table registo_horas add constraint registo_horas_horas_check check (horas > 0 and (horas <= 24 or origem = 'migracao_2026'));
