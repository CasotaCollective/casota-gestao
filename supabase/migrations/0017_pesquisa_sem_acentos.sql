-- 0017 · Pesquisa sem acentos nem maiúsculas: «gasoleo» encontra «Gasóleo», «joao» encontra «João».
-- Uma coluna calculada pela base de dados com o texto normalizado (igual à função normalizar do 0001).
alter table despesa add column if not exists pesquisa text generated always as (
  public.normalizar(id || ' ' || coalesce(descricao, '') || ' ' || coalesce(fornecedor_texto, '') || ' ' || coalesce(observacoes, '') || ' ' || coalesce(categoria, '') || ' ' || coalesce(subcategoria, ''))
) stored;
alter table registo_horas add column if not exists pesquisa text generated always as (public.normalizar(coalesce(tarefa, ''))) stored;
