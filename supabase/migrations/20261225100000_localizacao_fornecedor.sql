-- Localização do posto (decisão 0007): latitude e longitude no fornecedor, para conferir a distância do abastecimento.
-- Só acrescenta colunas anuláveis: compatível com o app anterior. A escrita segue a política fornecedores_altera (só o gestor geral)
-- e a trilha de auditoria que já existe na tabela.
alter table public.fornecedores
  add column latitude numeric(9, 6) check (latitude between -90 and 90),
  add column longitude numeric(9, 6) check (longitude between -180 and 180),
  add constraint fornecedores_localizacao_completa check ((latitude is null) = (longitude is null));
