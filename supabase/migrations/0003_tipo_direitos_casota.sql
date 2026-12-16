-- O catálogo tem o tipo «Direitos Casota» (direitos cobrados pela própria Casota, sem custo externo).
alter table servico_catalogo drop constraint servico_catalogo_tipo_check;
alter table servico_catalogo add constraint servico_catalogo_tipo_check
  check (tipo in ('Trabalho interno','Custo direto','Subcontratação','Direitos terceiros','Direitos Casota'));
