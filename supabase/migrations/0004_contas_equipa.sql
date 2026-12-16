-- 0004 · Contas da equipa
-- Cada pessoa entra na app com o email da Casota. Quando a conta é criada no
-- Supabase Auth (convite ou primeiro login), fica ligada à ficha da pessoa
-- pelo email; daí vêm o perfil e as permissões (RLS).

update pessoa set email = v.email
from (values
  ('Miguel Ferraz',   'miguel.ferraz@casota.pt'),
  ('Pedro Marques',   'pedro.marques@casota.pt'),
  ('Telmo Soares',    'telmo.soares@casota.pt'),
  ('Manuel Gil',      'manuel.gil@casota.pt'),
  ('Rui Gaspar',      'rui.gaspar@casota.pt'),
  ('Adriana Valente', 'adriana.valente@casota.pt')
) as v(nome, email)
where pessoa.nome = v.nome;

create or replace function public.ligar_conta_auth() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update pessoa set auth_user_id = new.id
   where lower(email) = lower(new.email)
     and (auth_user_id is null or auth_user_id = new.id);
  return new;
end $$;

drop trigger if exists ligar_conta_auth on auth.users;
create trigger ligar_conta_auth
  after insert or update of email on auth.users
  for each row execute function public.ligar_conta_auth();

-- contas que já existam antes desta migração
update pessoa p set auth_user_id = u.id
  from auth.users u
 where lower(u.email) = lower(p.email) and p.auth_user_id is null;
