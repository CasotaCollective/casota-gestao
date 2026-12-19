-- 0031 · A colaboradora (Adriana) trata das despesas gerais e de projetos
-- Vê, lança, altera e apaga todas as despesas correntes (gerais e de projetos), de quem quer que as tenha lançado.
-- Continuam só para os sócios: investimentos e pagamentos de sócios (PAÇO).

drop policy if exists colab_ve_despesas on public.despesa;
create policy colab_ve_despesas on public.despesa for select to authenticated
  using (public.e_colab() and tipo <> 'suportado_por_socio' and tratamento = 'corrente');

drop policy if exists colab_lanca_despesa on public.despesa;
create policy colab_lanca_despesa on public.despesa for insert to authenticated
  with check (public.e_colab() and tipo <> 'suportado_por_socio' and tratamento = 'corrente' and criado_por = public.pessoa_atual());

drop policy if exists colab_corrige_despesa on public.despesa;
create policy colab_corrige_despesa on public.despesa for update to authenticated
  using (public.e_colab() and tipo <> 'suportado_por_socio' and tratamento = 'corrente')
  with check (public.e_colab() and tipo <> 'suportado_por_socio' and tratamento = 'corrente');

drop policy if exists colab_apaga_despesa on public.despesa;
create policy colab_apaga_despesa on public.despesa for delete to authenticated
  using (public.e_colab() and tipo <> 'suportado_por_socio' and tratamento = 'corrente');

grant delete on public.despesa to authenticated;
