-- 0030 · Registos apagados na app
-- Quando alguém apaga na app uma despesa ou um bloco de horas que veio do Excel, fica aqui registado,
-- para que a importação seguinte (os Excel de 21–22/12) não o volte a pôr.
-- Só regista apagamentos feitos por uma pessoa na app (no SQL Editor não há pessoa e não regista nada).

create table if not exists public.registo_apagado (
  id bigint generated always as identity primary key,
  tabela text not null,
  chave text not null,
  apagado_em timestamptz not null default now(),
  apagado_por uuid references public.pessoa(id)
);
create index if not exists registo_apagado_chave on public.registo_apagado (tabela, chave);
alter table public.registo_apagado enable row level security;
drop policy if exists socio_le on public.registo_apagado;
create policy socio_le on public.registo_apagado for select to authenticated using (public.e_socio());

-- chave de um bloco de horas importado (pessoa, dia, projeto ou atividade, fase e horas)
create or replace function public.chave_horas(r public.registo_horas) returns text language sql immutable as $$
  select concat_ws('|', r.pessoa_id::text, r.data::text, coalesce(r.projeto_id::text, ''), coalesce(r.atividade_id::text, ''),
                   coalesce(r.fase::text, ''), to_char(r.horas, 'FM99990.00'))
$$;

create or replace function public.despesa_apagada_na_app() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.pessoa_atual() is not null then
    insert into public.registo_apagado (tabela, chave, apagado_por) values ('despesa', old.id, public.pessoa_atual());
  end if;
  return old;
end $$;
drop trigger if exists despesa_apagada on public.despesa;
create trigger despesa_apagada after delete on public.despesa for each row execute function public.despesa_apagada_na_app();

create or replace function public.horas_apagadas_na_app() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.pessoa_atual() is not null and old.origem = 'migracao_2026' then
    insert into public.registo_apagado (tabela, chave, apagado_por) values ('registo_horas', public.chave_horas(old), public.pessoa_atual());
  end if;
  return old;
end $$;
drop trigger if exists horas_apagadas on public.registo_horas;
create trigger horas_apagadas after delete on public.registo_horas for each row execute function public.horas_apagadas_na_app();

grant select on public.registo_apagado to authenticated;
grant execute on function public.chave_horas(public.registo_horas) to authenticated;
