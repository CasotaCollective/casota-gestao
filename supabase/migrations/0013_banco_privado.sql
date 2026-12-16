-- 0013 · Pagamentos de horas e ofertas só são vistos pelos sócios.
-- A colaboradora continua a ver o seu saldo do banco de horas, mas não a lista nem os valores pagos.
drop policy if exists colab_banco on movimento_banco;
drop policy if exists colab_fecho on fecho_mensal;
drop policy if exists colab_ofertas on horas_oferecidas;

-- total de horas que descontam no banco de uma pessoa num ano (pagamentos, acertos e ofertas), sem revelar o detalhe
create or replace function public.banco_descontos(p_pessoa uuid, p_ano int) returns numeric
language sql stable security definer set search_path = public as $$
  select case when public.e_socio() or p_pessoa = public.pessoa_atual() then
    coalesce((select sum(horas) from movimento_banco where pessoa_id = p_pessoa and extract(year from data) = p_ano), 0)
  + coalesce((select sum(horas) from horas_oferecidas where pessoa_id = p_pessoa and extract(year from data) = p_ano), 0)
  end
$$;
