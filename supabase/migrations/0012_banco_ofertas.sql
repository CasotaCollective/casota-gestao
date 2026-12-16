-- 0012 · Banco de horas: ofertas de horas a projetos (descontam no banco de quem oferece) e pagamentos registados na app.
alter table horas_oferecidas add column if not exists data date;
update horas_oferecidas set data = (substring(motivo from '\((\d{4}-\d{2}-\d{2})\)'))::date where data is null and motivo ~ '\(\d{4}-\d{2}-\d{2}\)';
update horas_oferecidas set data = '2026-12-31' where data is null;
alter table horas_oferecidas alter column data set default current_date;
alter table horas_oferecidas alter column data set not null;
alter table horas_oferecidas add column if not exists criado_por uuid references pessoa(id) default public.pessoa_atual();
alter table horas_oferecidas add column if not exists criado_em timestamptz not null default now();

alter table movimento_banco add column if not exists valor_hora numeric(6,2);
alter table movimento_banco add column if not exists nota text;
alter table movimento_banco add column if not exists criado_por uuid references pessoa(id) default public.pessoa_atual();
alter table movimento_banco add column if not exists criado_em timestamptz not null default now();
alter table movimento_banco drop constraint if exists movimento_banco_horas_check;
alter table movimento_banco add constraint movimento_banco_horas_check check (horas > 0);

-- a colaboradora vê as suas ofertas (o banco já tinha a política colab_banco)
drop policy if exists colab_ofertas on horas_oferecidas;
create policy colab_ofertas on horas_oferecidas for select to authenticated using (public.e_colab() and pessoa_id = public.pessoa_atual());

-- correção pedida: Pedro, FUEL - Pestana, casting — as três entradas estavam todas a 27/04 (8,5 + 10 + 8,5)
do $$ declare v_p uuid; v_proj text; begin
  select id into v_p from pessoa where nome = 'Pedro Marques';
  select projeto_id into v_proj from registo_horas where pessoa_id = v_p and data = '2026-04-27' and horas = 27 and origem = 'migracao_2026' limit 1;
  if v_proj is not null then
    update registo_horas set horas = 8.5, tarefa = 'Pré-prod - casting' where pessoa_id = v_p and data = '2026-04-27' and projeto_id = v_proj and horas = 27;
    insert into registo_horas (pessoa_id, data, horas, projeto_id, fase, tarefa, origem) values
      (v_p, '2026-04-28', 10, v_proj, 'Pré-produção', 'Pré-prod - casting', 'migracao_2026'),
      (v_p, '2026-04-29', 8.5, v_proj, 'Pré-produção', 'Pré-prod - casting', 'migracao_2026')
    on conflict (pessoa_id, data, (coalesce(projeto_id, atividade_id)), (coalesce(fase, '-'))) do update set horas = registo_horas.horas + excluded.horas;
  end if;
end $$;
