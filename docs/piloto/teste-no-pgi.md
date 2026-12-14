# Teste da amostra no PGI do TCE-CE

## O que é a amostra

Um pacote `.zip` com arquivos da frota no formato que o TCE-CE pede (tabelas 989, 992 e 994). Ele traz **5 veículos e 20 abastecimentos inventados**. Nenhum dado é real: os CPFs e CNPJs foram criados só para ter o dígito verificador certo.

O objetivo é saber se o PGI, o conferidor do TCE dentro do SimWeb, aceita os arquivos que o FROTTA gera.

## O que o teste é, e o que não é

- É **só a checagem do PGI**. O PGI confere nome do arquivo, número de campos, separadores, tamanho, tipo e campos obrigatórios.
- **Não é envio ao TCE.** Pare depois do relatório do PGI. Não gere o ofício e não envie a remessa.
- Precisa do login de gestor de uma prefeitura ou câmara no SimWeb.

## Como gerar a amostra

Quem programa roda, na pasta do projeto (trocar `162 P AAAAA` pelo município, tipo e unidade da entidade do teste):

```
node scripts/amostra-sim.mts 162 P AAAAA
```

Saem dois arquivos em `amostra/`:

| Arquivo | Quando usar |
|---|---|
| `162202601PAAAAA.zip` | Nome oficial do SIM. Tentar primeiro, subindo direto no PGI |
| `frotta-162-P-202601.zip` | Plano B: a contabilidade do município junta os `.VCL` de dentro dele a uma remessa de teste dela |

A tela deve terminar com `0 erros`.

## O que anotar

Para cada tentativa:

1. Data, município e quem fez o teste.
2. Qual arquivo foi usado: o oficial ou o plano B (junto da remessa da contabilidade).
3. O resultado do PGI: aprovado ou reprovado.
4. Se reprovado, **cada erro** do relatório: a tabela, a linha, o campo e o texto da mensagem, copiados como aparecem. Uma foto da tela também serve.

## As 15 perguntas ao TCE-CE

Anotar a resposta de cada uma quando ela vier, pelo teste ou pelo TCE. A coluna da direita é o que o sistema supõe até lá.

| # | Pergunta | Suposição até lá | Resposta |
|---|---|---|---|
| 1 | Dá para enviar remessa só com `.VCL`, separada da contabilidade? | Não | |
| 2 | Hodômetro com menos de 6 dígitos leva zeros à esquerda? | Sem zeros | |
| 3 | Como termina a linha (CRLF ou LF)? | CRLF | |
| 4 | Aspas dentro do texto | Removidas | |
| 5 | Prazo "dia 30" em fevereiro | Último dia do mês | |
| 6 | Abastecimento com combustível de tanque próprio | Fica fora até a resposta | |
| 7 | Veículo que muda da Prefeitura para a Câmara: novo 989 ou só 992? | Só 992 | |
| 8 | Dois abastecimentos no mesmo dia sem rodar (gasolina e GNV) | Bloqueado | |
| 9 | O `PAAAAA` do exemplo da Prefeitura é literal? | Literal | |
| 10 | 995 no mês da OS ou do empenho? | Mês da OS | |
| 11 | Hodômetro maior que 999.999 | Bloqueia e avisa | |
| 12 | Como corrigir litros, preço ou total da 994 já entregue? | Sem via automática | |
| 13 | Em janeiro, a 992 repete a data de inclusão original? | Repete | |
| 14 | Tombo com menos de 20 posições leva zeros à esquerda? | Leva | |
| 15 | Dá para testar no PGI um pacote só de frota, sem enviar? | Não sabemos; plano B acima | |

## Resultado

Ainda não testado. Falta um município para o piloto.
