-- 0032 · A colaboradora (Adriana) também lança despesas PAÇO (pagamentos de sócios)
-- Vê, lança, altera e apaga todas as despesas correntes: PAÇO, projetos e gerais variáveis.
-- Continua sem ver investimentos (e as despesas fixas estão noutra tabela, só dos sócios).
-- Quando a Adriana lança uma despesa PAÇO, fica «por classificar» até um sócio decidir se é investimento.

drop policy if exists colab_ve_despesas on public.despesa;
create policy colab_ve_despesas on public.despesa for select to authenticated
  using (public.e_colab() and tratamento = 'corrente');

drop policy if exists colab_lanca_despesa on public.despesa;
create policy colab_lanca_despesa on public.despesa for insert to authenticated
  with check (public.e_colab() and tratamento = 'corrente' and criado_por = public.pessoa_atual());

drop policy if exists colab_corrige_despesa on public.despesa;
create policy colab_corrige_despesa on public.despesa for update to authenticated
  using (public.e_colab() and tratamento = 'corrente')
  with check (public.e_colab() and tratamento = 'corrente');

drop policy if exists colab_apaga_despesa on public.despesa;
create policy colab_apaga_despesa on public.despesa for delete to authenticated
  using (public.e_colab() and tratamento = 'corrente');
