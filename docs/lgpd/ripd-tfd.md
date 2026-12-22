# RIPD: viagens de tratamento fora do domicílio (rascunho)

Rascunho para o encarregado de dados e o advogado de cada entidade revisarem e assinarem (LGPD, art. 38, parágrafo único). Não é parecer jurídico.

## 1. O que é o tratamento

A Secretaria agenda a viagem com destino, unidade de saúde, quantidades e um código interno por paciente (módulo Escolar e pacientes).

## 2. Dados

| Dado | Pessoal? | Por quê |
|---|---|---|
| Código interno do paciente | Sim (pseudonimizado) e de saúde, pelo contexto | Saber quem vai sem expor o nome |
| Destino, unidade de saúde, data e hora | Sim, ligados ao código | Organizar o transporte |

Não se coleta nome, CPF, cartão SUS, doença nem exame. A tabela que liga código a pessoa fica na Secretaria, fora do FROTTA.

## 3. Finalidade e base legal

Finalidade: organizar o transporte para tratamento. Base proposta: LGPD, art. 11, II, b (política pública prevista em lei ou regulamento), com a publicidade exigida pelo § 2º (art. 23, I): a entidade informa o tratamento na sua política de privacidade. Norma de referência da política de TFD a indicar pela entidade.

## 4. Coleta e segurança

- Código com formato restrito (até 10 letras, números e hífen), o que impede CPF e cartão SUS.
- Acesso aos códigos: gestor geral e responsável de transporte da unidade. Controle interno vê só quantidades.
- Código fora da trilha. Pedido de veículo para paciente não aceita nomes; os campos livres avisam para não escrever nome, doença ou exame.
- Guarda: os códigos são apagados quando o mês da viagem é entregue no fechamento, ou no cancelamento. Viagem e quantidades ficam.

## 5. Riscos e medidas

| Risco | Medida |
|---|---|
| Nome de paciente escrito em campo livre | Aviso nos campos; treinamento. O sistema não detecta: risco que fica |
| Anexo com laudo no pedido de veículo | Orientar a não anexar documento de saúde. Risco que fica |
| Entidade que não entrega o mês no FROTTA | Os códigos não são apagados. Conferir no piloto |

## 6. Pendências

- [ ] Entidade indica a norma do TFD e publica o aviso.
- [ ] Encarregado e advogado revisam e assinam.
