# Etapa 7a: segurança e LGPD

Revisão feita lendo o código e as migrations; sem Docker, a prova no banco é o CI. Não substitui teste de invasão nem parecer jurídico.

## Conferido

- `npm audit` de produção: nenhuma falha conhecida.
- Toda rota confere sessão, papel ou chave. Ações de servidor conferem o papel antes de chamar o banco.
- Funções privilegiadas do banco: as sem checagem no corpo usam função auxiliar ou são só do servidor. Anônimo chama `portal_dados` e `conferir_assinatura`, de propósito.
- CSP com nonce; HSTS, sem iframe, sem adivinhar tipo.

## Corrigido

- `registrar_exportacao` aceitava qualquer conta da entidade e texto livre na trilha.
- Faltava `Permissions-Policy`.
- O mapa de dados do pacote LGPD não tinha alunos, pacientes nem o cidadão do portal.

## Riscos aceitos até o piloto

- API pública sem limite de chamadas por minuto.
- Pedido de informação sem CAPTCHA (há limite por IP).

## Falta, e não é código

Advogado, encarregado, anexo de LGPD assinado, relatório de impacto de alunos e pacientes, contratos de dados com Supabase e Vercel.
