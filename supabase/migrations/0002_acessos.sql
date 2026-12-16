-- Casota · Gestão — acessos por perfil (Row Level Security)
-- sócio: tudo · colaboradora: as suas horas, despesas de projetos, produção · leitura: despesas, ativos, projetos

create or replace function public.pessoa_atual() returns uuid language sql stable security definer set search_path = public as $$
  select id from pessoa where auth_user_id = auth.uid() and ativo
$$;
create or replace function public.perfil_atual() returns perfil language sql stable security definer set search_path = public as $$
  select perfil from pessoa where auth_user_id = auth.uid() and ativo
$$;
create or replace function public.e_socio() returns boolean language sql stable as $$ select coalesce(public.perfil_atual() = 'socio', false) $$;
create or replace function public.e_colab() returns boolean language sql stable as $$ select coalesce(public.perfil_atual() = 'colaboradora', false) $$;
create or replace function public.e_leitura() returns boolean language sql stable as $$ select coalesce(public.perfil_atual() = 'leitura', false) $$;

revoke all on all tables in schema public from anon;
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage on all sequences in schema public to authenticated;

-- RLS ligado em todas as tabelas e acesso total para sócios
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy socio_tudo on public.%I for all to authenticated using (public.e_socio()) with check (public.e_socio())', t);
  end loop;
end $$;

-- leitura comum a colaboradora e contabilidade
do $$ declare t text; begin
  foreach t in array array['pessoa','cliente','projeto','projeto_alias','atividade_interna','servico_catalogo','fornecedor','parametro','pagamentos_socios_nome'] loop
    execute format('create policy equipa_le on public.%I for select to authenticated using (public.e_colab() or public.e_leitura())', t);
  end loop;
end $$;

-- colaboradora: cria projetos (a partir das horas) e fornecedores
create policy colab_cria_projeto on projeto for insert to authenticated with check (public.e_colab() and tipo = 'cliente');
create policy colab_cria_fornecedor on fornecedor for insert to authenticated with check (public.e_colab());
create policy colab_externos on pessoa_externa for all to authenticated using (public.e_colab()) with check (public.e_colab());

-- colaboradora: só as suas horas, o seu banco e os seus fechos
create policy colab_horas on registo_horas for all to authenticated
  using (public.e_colab() and pessoa_id = public.pessoa_atual()) with check (public.e_colab() and pessoa_id = public.pessoa_atual());
create policy colab_banco on movimento_banco for select to authenticated using (public.e_colab() and pessoa_id = public.pessoa_atual());
create policy colab_fecho on fecho_mensal for select to authenticated using (public.e_colab() and pessoa_id = public.pessoa_atual());
create policy colab_bolsas on bolsa_horas for select to authenticated using (public.e_colab());

-- colaboradora: vê todas as despesas de projetos (correntes, não de sócios); lança despesas correntes
create policy colab_ve_despesas on despesa for select to authenticated
  using (public.e_colab() and projeto_id is not null and tipo <> 'suportado_por_socio' and tratamento = 'corrente');
create policy colab_lanca_despesa on despesa for insert to authenticated
  with check (public.e_colab() and tipo <> 'suportado_por_socio' and tratamento = 'corrente' and criado_por = public.pessoa_atual());
create policy colab_corrige_despesa on despesa for update to authenticated
  using (public.e_colab() and criado_por = public.pessoa_atual() and tipo <> 'suportado_por_socio' and tratamento = 'corrente')
  with check (public.e_colab() and criado_por = public.pessoa_atual() and tipo <> 'suportado_por_socio' and tratamento = 'corrente');

-- colaboradora: espaço de produção de todos os projetos
do $$ declare t text; begin
  foreach t in array array['marco','tarefa','nota','anexo'] loop
    execute format('create policy colab_producao on public.%I for all to authenticated using (public.e_colab()) with check (public.e_colab())', t);
  end loop;
end $$;

-- contabilidade (só leitura)
create policy leitura_despesas on despesa for select to authenticated using (public.e_leitura());
create policy leitura_ativos on ativo for select to authenticated using (public.e_leitura());
create policy leitura_amort on amortizacao_confirmada for select to authenticated using (public.e_leitura());
-- custo_hora, orçamentos, auditoria: só sócios (política socio_tudo)
