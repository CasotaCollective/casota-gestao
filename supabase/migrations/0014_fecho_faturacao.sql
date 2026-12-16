-- 0014 · Fecho do mês das horas · Faturação (SAF-T do TOConline) · nome dos pagamentos de sócios de 2027

insert into pagamentos_socios_nome values (2027, 'CRAVO') on conflict (exercicio) do update set nome = excluded.nome;

-- ── Fecho do mês ─────────────────────────────────────────────────
alter table fecho_mensal add column if not exists criado_por uuid references pessoa(id) default public.pessoa_atual();
alter table fecho_mensal add column if not exists suplemento_fds numeric(10,2) not null default 0;
alter table fecho_mensal add column if not exists valor_horas numeric(10,2) not null default 0;

-- grava o fecho e o pagamento das horas acima do limite numa só operação
create or replace function public.registar_fecho(p_pessoa uuid, p_mes date, p jsonb) returns bigint
language plpgsql set search_path = public as $$
declare v_id bigint;
begin
  if not public.e_socio() then raise exception 'Só os sócios fecham o mês.'; end if;
  if exists (select 1 from fecho_mensal where pessoa_id = p_pessoa and mes = p_mes) then raise exception 'Este mês já está fechado para esta pessoa.'; end if;
  insert into fecho_mensal (pessoa_id, mes, extra_semanal, horas_fim_semana, banco_antes, horas_pagas, valor_hora_pago, valor_hora_fds,
                            valor_horas, suplemento_fds, total_a_pagar)
  values (p_pessoa, p_mes, (p->>'extra_semanal')::numeric, (p->>'horas_fim_semana')::numeric, (p->>'banco_antes')::numeric,
          (p->>'horas_pagas')::numeric, (p->>'valor_hora_pago')::numeric, (p->>'valor_hora_fds')::numeric,
          (p->>'valor_horas')::numeric, (p->>'suplemento_fds')::numeric, (p->>'total_a_pagar')::numeric)
  returning id into v_id;
  if (p->>'horas_pagas')::numeric > 0 then
    insert into movimento_banco (pessoa_id, data, horas, tipo, valor_hora, nota, fecho_id)
    values (p_pessoa, (p_mes + interval '1 month' - interval '1 day')::date, (p->>'horas_pagas')::numeric, 'pagamento',
            (p->>'valor_hora_pago')::numeric, 'Fecho de ' || to_char(p_mes, 'MM/YYYY'), v_id);
  end if;
  return v_id;
end $$;

create or replace function public.reabrir_fecho(p_id bigint) returns void
language plpgsql set search_path = public as $$
begin
  if not public.e_socio() then raise exception 'Só os sócios reabrem o mês.'; end if;
  delete from movimento_banco where fecho_id = p_id;
  delete from fecho_mensal where id = p_id;
end $$;

-- ── Faturação ────────────────────────────────────────────────────
alter table cliente add column if not exists saft_id text;
create unique index if not exists cliente_nif_unico on cliente (nif) where nif is not null and nif not in ('999999990', '');

create table if not exists fatura (
  id text primary key,                         -- n.º do documento, ex.: «FT 2026/12»
  tipo text not null,                          -- FT, FR, FS, NC, ND
  atcud text,
  data date not null,
  cliente_id uuid references cliente(id),
  cliente_nome text,
  cliente_nif text,
  descricao text,
  base numeric(12,2) not null,                 -- sem IVA; negativo nas notas de crédito
  iva numeric(12,2) not null,
  total numeric(12,2) not null,
  anulada boolean not null default false,
  classificacao text not null default 'projeto' check (classificacao in ('projeto', 'outro_proveito')),
  notas text,
  origem text not null default 'saft',
  importado_em timestamptz not null default now()
);
create table if not exists fatura_projeto (           -- a que projeto(s) pertence cada fatura (pode ser repartida)
  fatura_id text not null references fatura(id) on delete cascade,
  projeto_id text not null references projeto(id),
  valor numeric(12,2) not null,
  primary key (fatura_id, projeto_id)
);
create table if not exists recebimento (
  id text primary key,                         -- recibo + linha, ex.: «RC 2026/3#1»
  recibo text not null,
  data date not null,
  fatura_id text,                              -- pode ser de uma fatura de 2025 (não existe na tabela)
  base numeric(12,2) not null,
  total numeric(12,2),
  anulado boolean not null default false
);
create table if not exists saft_importacao (
  id bigint generated always as identity primary key,
  ficheiro text, sha256 text, ano int, data_saft date,
  faturas_novas int, faturas_atualizadas int, recebimentos_novos int,
  importado_em timestamptz not null default now(),
  importado_por uuid references pessoa(id) default public.pessoa_atual()
);
do $$ declare t text; begin
  foreach t in array array['fatura', 'fatura_projeto', 'recebimento', 'saft_importacao'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists socio_tudo on public.%I', t);
    execute format('create policy socio_tudo on public.%I for all to authenticated using (public.e_socio()) with check (public.e_socio())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
grant usage on all sequences in schema public to authenticated;

-- Importa um SAF-T já lido no browser (faturas, clientes, recibos). Não mexe nos projetos já atribuídos.
create or replace function public.importar_saft(p jsonb) returns jsonb
language plpgsql set search_path = public as $$
declare f jsonb; c jsonb; r jsonb; v_cli uuid; n_novas int := 0; n_atual int := 0; n_rec int := 0; v_existe boolean;
begin
  if not public.e_socio() then raise exception 'Só os sócios importam a faturação.'; end if;
  if p->>'nif_empresa' is distinct from '518470890' then raise exception 'Este SAF-T não é da Casota Collective (NIF %).', p->>'nif_empresa'; end if;
  for c in select * from jsonb_array_elements(p->'clientes') loop
    select id into v_cli from cliente where (c->>'nif' is not null and c->>'nif' not in ('999999990', '') and nif = c->>'nif') limit 1;
    if v_cli is null then select id into v_cli from cliente where nome_norm = public.normalizar(c->>'nome') limit 1; end if;
    if v_cli is null then
      insert into cliente (nome, nif, morada, email, saft_id) values (c->>'nome', nullif(c->>'nif', '999999990'), c->>'morada', c->>'email', c->>'id');
    else
      update cliente set nif = coalesce(nif, nullif(c->>'nif', '999999990')), morada = coalesce(morada, c->>'morada'), email = coalesce(email, c->>'email'), saft_id = c->>'id'
      where id = v_cli;
    end if;
  end loop;
  for f in select * from jsonb_array_elements(p->'faturas') loop
    select true into v_existe from fatura where id = f->>'id';
    select id into v_cli from cliente where saft_id = f->>'cliente_saft' limit 1;
    insert into fatura (id, tipo, atcud, data, cliente_id, cliente_nome, cliente_nif, descricao, base, iva, total, anulada)
    values (f->>'id', f->>'tipo', f->>'atcud', (f->>'data')::date, v_cli, f->>'cliente_nome', f->>'cliente_nif', f->>'descricao',
            (f->>'base')::numeric, (f->>'iva')::numeric, (f->>'total')::numeric, (f->>'anulada')::boolean)
    on conflict (id) do update set anulada = excluded.anulada, base = excluded.base, iva = excluded.iva, total = excluded.total,
      descricao = excluded.descricao, cliente_id = coalesce(fatura.cliente_id, excluded.cliente_id), atcud = excluded.atcud;
    if v_existe then n_atual := n_atual + 1; else n_novas := n_novas + 1; end if;
    v_existe := null;
  end loop;
  for r in select * from jsonb_array_elements(p->'recebimentos') loop
    insert into recebimento (id, recibo, data, fatura_id, base, total, anulado)
    values (r->>'id', r->>'recibo', (r->>'data')::date, r->>'fatura_id', (r->>'base')::numeric, (r->>'total')::numeric, (r->>'anulado')::boolean)
    on conflict (id) do update set anulado = excluded.anulado, base = excluded.base, total = excluded.total
    returning (xmax = 0) into v_existe;
    if v_existe then n_rec := n_rec + 1; end if;
  end loop;
  insert into saft_importacao (ficheiro, sha256, ano, data_saft, faturas_novas, faturas_atualizadas, recebimentos_novos)
  values (p->>'ficheiro', p->>'sha256', (p->>'ano')::int, (p->>'data_saft')::date, n_novas, n_atual, n_rec);
  return jsonb_build_object('novas', n_novas, 'atualizadas', n_atual, 'recebimentos', n_rec,
    'por_atribuir', (select count(*) from fatura x where not x.anulada and x.classificacao = 'projeto' and not exists (select 1 from fatura_projeto fp where fp.fatura_id = x.id)));
end $$;

-- Sugestão de projeto para as faturas por atribuir: projetos do mesmo cliente (orçamentos adjudicados primeiro) e nome parecido com a descrição
create or replace function public.sugestoes_faturas() returns table (fatura_id text, projeto_id text, projeto text, motivo text)
language sql stable set search_path = public, extensions as $$
  select f.id, s.id, s.nome, s.motivo from fatura f
  cross join lateral (
    select p.id, p.nome, m.motivo from projeto p
    cross join lateral (select
      case when exists (select 1 from orcamento o join orcamento_versao v on v.orcamento_id = o.id where o.projeto_id = p.id and o.cliente_id = f.cliente_id and v.estado = 'adjudicado') then 3
           when f.cliente_id is not null and (p.cliente_id = f.cliente_id or exists (select 1 from orcamento o where o.projeto_id = p.id and o.cliente_id = f.cliente_id)) then 2
           else 0 end
      + extensions.similarity(p.nome_norm, public.normalizar(coalesce(f.descricao, ''))) * 2 as pontos,
      case when exists (select 1 from orcamento o where o.projeto_id = p.id and o.cliente_id = f.cliente_id) then 'mesmo cliente do orçamento' else 'nome parecido' end as motivo) m
    where p.estado <> 'cancelado' and m.pontos >= 0.6
    order by m.pontos desc limit 1) s
  where not f.anulada and f.classificacao = 'projeto' and not exists (select 1 from fatura_projeto fp where fp.fatura_id = f.id)
$$;
