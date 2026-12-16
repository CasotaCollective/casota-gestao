-- 0007 · A colaboradora pode assinalar que uma despesa talvez seja um investimento; um sócio decide.
alter table despesa add column if not exists possivel_investimento boolean not null default false;
