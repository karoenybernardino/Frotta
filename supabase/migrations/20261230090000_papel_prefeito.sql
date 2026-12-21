-- Etapa 9a: perfil do prefeito (na Câmara, o presidente). Arquivo só com isto: valor novo de tipo
-- não pode ser usado na mesma transação em que nasce. Compatível com o app anterior: só acrescenta valor.
alter type public.papel add value if not exists 'prefeito';
