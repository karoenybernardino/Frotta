-- Etapa 8a: perfis da operação (plano, 5.3). Arquivo só com isto: valor novo de tipo
-- não pode ser usado na mesma transação em que nasce.
-- Compatível com o app anterior: só acrescenta valores; nenhum vínculo muda.
-- `posto` e `oficina` chegam com a 8b.
alter type public.papel add value if not exists 'solicitante';
alter type public.papel add value if not exists 'motorista';
alter type public.papel add value if not exists 'guarda';
