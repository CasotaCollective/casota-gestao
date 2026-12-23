-- 0033 · Ativos apagados na app (ou passados a custo direto) não voltam na importação
create or replace function public.ativo_apagado_na_app() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.pessoa_atual() is not null then
    insert into public.registo_apagado (tabela, chave, apagado_por) values ('ativo', old.id, public.pessoa_atual());
  end if;
  return old;
end $$;
drop trigger if exists ativo_apagado on public.ativo;
create trigger ativo_apagado after delete on public.ativo for each row execute function public.ativo_apagado_na_app();
