# 0011. Assinatura eletrônica com senha, inclusive para prefeito e presidente da Câmara

22/12/2026. Decisão da dona do produto.

## Decisão

- A assinatura do FROTTA continua sendo feita com a senha da conta. Prefeito e presidente da Câmara podem assinar assim por enquanto; o sistema avisa antes, não bloqueia.
- Cada assinatura grava o tipo (`senha`; a coluna já aceita `icp_brasil`).
- Telas, conferência pública e PDF novo dizem "assinatura eletrônica com senha" e nunca que é certificado digital.
- Cada entidade cadastra o número e a data do ato que aceita a assinatura com senha.

## Risco

A Lei 14.063/2020, art. 5º, § 2º, I, admite assinatura qualificada (ICP-Brasil) e a exige nos atos assinados por chefes de Poder. Um ato do prefeito ou do presidente da Câmara assinado só com senha pode ser considerado inválido.

## Pendência

Assinatura com certificado ICP-Brasil: etapa própria, com nova decisão (fornecedor e custo) e registro em `docs/lgpd/`. PDFs emitidos antes desta versão não trazem o aviso no rodapé.
