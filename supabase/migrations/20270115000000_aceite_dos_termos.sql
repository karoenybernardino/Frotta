-- Primeiro acesso: a ciência passa a valer também para os Termos de uso.
-- Compatível com o app anterior: só aceita um tipo a mais.
alter table public.ciencias drop constraint ciencias_tipo_check;
alter table public.ciencias add constraint ciencias_tipo_check check (tipo in ('politica', 'localizacao', 'termos'));
