# 0001 — Ambientes de teste e produção

Status: **aceita**. Data: 2026-12-11. Base: decisão 0001 do LicCONT.

## Contexto

O FROTTA ainda não tem banco de produção. O plano gratuito do Supabase permite 2 projetos ativos por conta e pausa projeto parado há 7 dias. Se o LicCONT e o Prummo já ocupam as duas vagas da conta, o FROTTA precisa de outra conta ou de plano pago (**a confirmar**, portão da Etapa 0 no plano, seção 10).

## Decisão

- **Teste:** o CI sobe o Supabase local no runner do GitHub a cada PR, aplica as migrations do zero, roda o pgTAP e descarta. Custo zero. Esta máquina não tem Docker, então o pgTAP roda só no CI.
- **Produção:** não existe até a Etapa 2, quando o app passa a ler dados. Até lá nenhuma chave de banco vai para a Vercel.
- Banco de homologação para as prévias da Vercel: reavaliar no início da Etapa 2.

## Pendências de custo (não contratar sem aviso)

- Vercel Hobby é só para uso não comercial: Pro antes do piloto.
- Supabase Pro (sem pausa, backup diário) antes do piloto.
