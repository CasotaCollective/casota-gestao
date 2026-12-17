-- 0022 · Calendário com horas, cor, pessoas e ligação ao Google Calendar; referências visuais no casting.
alter table marco add column if not exists hora_inicio time;
alter table marco add column if not exists hora_fim time;
alter table marco add column if not exists cor text;                      -- cor no cronograma (e no Google Calendar)
alter table marco add column if not exists pessoas uuid[] not null default '{}';   -- quem da equipa vai
alter table marco add column if not exists convidados text;               -- emails de fora, separados por vírgulas
alter table marco add column if not exists links text;                    -- um por linha

alter table casting_papel add column if not exists referencias text[] not null default '{}';   -- fotos de referência do perfil
alter table casting_papel add column if not exists video_url text;                             -- vídeo de referência (link)
alter table casting_candidato add column if not exists video_url text;                         -- outro vídeo (showreel)
