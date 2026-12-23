# 0010 — API de leitura por chave

Data: 21/12/2026. Situação: aceita.

## Decisão

A API é do próprio FROTTA (`/api/v1`), no mesmo servidor, sem serviço novo nem custo. Só leitura. A chave é criada pelo administrador, aparece uma vez e o banco guarda só o SHA-256. Pode ser revogada.

## Dados

Veículos, abastecimentos, ordens de serviço e despesas da entidade da chave. Sem nome, CPF, CNH ou telefone de pessoa.

## Limites

Até 1.000 linhas por página. Ainda não há limite de chamadas por minuto.
