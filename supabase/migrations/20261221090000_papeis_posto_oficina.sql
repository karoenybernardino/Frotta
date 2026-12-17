-- Etapa 8b: perfis de fora da entidade (posto e oficina). Arquivo só com isto: valor novo de tipo
-- não pode ser usado na mesma transação em que nasce. Compatível com o app anterior: só acrescenta valores.
alter type public.papel add value if not exists 'posto';
alter type public.papel add value if not exists 'oficina';
