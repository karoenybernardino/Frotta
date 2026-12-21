-- Correção: o UPDATE de fornecedores é por coluna, e a 20261225100000 criou latitude e longitude sem o GRANT.
-- Sem ele, salvar a localização do posto falhava sempre. Quem pode alterar continua sendo a política fornecedores_altera.
grant update (latitude, longitude) on public.fornecedores to authenticated;
