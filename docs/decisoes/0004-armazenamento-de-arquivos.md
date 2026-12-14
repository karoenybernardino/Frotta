# 0004 — Arquivos no Supabase Storage

Status: **aceita**. Data: 2026-12-14. Base: plano de desenvolvimento, 5.4 e 5.6.

## Decisão

Anexos e PDFs ficam no balde privado `anexos` do Supabase Storage, numa pasta por entidade. Não é fornecedor novo: o Supabase já é o banco e o login.

- O navegador envia direto ao Storage por endereço assinado, depois o servidor lê o arquivo e confere conteúdo, tamanho e dono. Sem conferência, não vira anexo.
- Só PDF, PNG e JPG, até 10 MB (imagens do timbrado, 1 MB). SVG fica de fora.
- Quem vê o registro vê o arquivo (RLS). A entrega passa pelo próprio site (`/anexos/<id>`).
- Nada é apagado. Só sai o arquivo recusado na conferência, que nunca virou anexo.

O PDF é gerado no servidor com `pdf-lib` (MIT, gratuita, roda só no Node; prevista no plano 5.1 e aprovada em 14/12/2026). Nenhum dado sai para terceiros.

## Alternativa recusada

Guardar o arquivo no banco (`bytea`): o plano gratuito tem 500 MB de banco e o backup cresceria junto.

## Riscos aceitos

- Plano gratuito: 1 GB de arquivos. Acima disso, só com o plano pago (já previsto no piloto).
- Envio interrompido ou abandonado pode deixar arquivo sem registro no balde. Ninguém o vê; limpar quando houver rotina (etapa 6c).
- Cancelamento no meio não retoma (TUS fica para a etapa 8).
- O CI passa a subir o `storage-api` no job do Playwright.
