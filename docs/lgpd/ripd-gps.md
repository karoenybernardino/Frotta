# RIPD: GPS do motorista no abastecimento (rascunho, parâmetros do dono em 18/12/2026)

Rascunho para o encarregado de dados de cada Prefeitura-cliente revisar e assinar. O conteúdo mínimo vem do art. 38, parágrafo único, da LGPD (tipos de dados, metodologia de coleta e de segurança, e análise de medidas e mitigação de risco). Modelo federal de referência: [Modelo de RIPD do governo federal](https://www.gov.br/governodigital/pt-br/privacidade-e-seguranca/ppsi-2.0/arquivos/modelo-de-ripd-v1-0-31072026.pdf) e seu [guia](https://www.gov.br/governodigital/pt-br/privacidade-e-seguranca/ppsi-2.0/arquivos/guia-para-elaboracao-de-ripds-v0-1-31072026.pdf). Este texto não é parecer jurídico; o advogado do FROTTA e o encarregado da entidade fecham a versão final.

## 1. O que é o tratamento

No momento do abastecimento, o motorista toca em "Estou no posto" (tela `/m/posto`) e o aparelho lê a posição (latitude, longitude e precisão) **uma vez**. O servidor compara com a posição cadastrada do posto, **descarta a latitude e a longitude** e guarda só a distância, a precisão e o resultado ("dentro", "fora" ou "sem posição"), para o controle interno detectar abastecimento longe do posto.

Parâmetros definidos pelo dono: **raio de 500 m** (a precisão do GPS é descontada da distância) e **posição bruta guardada por no máximo 1 hora**. Na construção, a posição bruta não chega a ser gravada: fica 0 hora no banco, o que cumpre o limite.

## 2. Dados

| Dado | Pessoal? | Por quê |
|---|---|---|
| Latitude e longitude do motorista, precisão | Sim, mas só em trânsito: não são gravadas | Calcular a distância ao posto |
| Distância ao posto, precisão, resultado e hora | Sim, ligado ao motorista | Alerta de antifraude |
| Posição do posto | Não (pessoa jurídica) | Referência |

Esta seção trata só do posto. Durante a viagem **há** coleta repetida: a posição é gravada a cada 20 segundos, no máximo, e apagada em 90 dias (seção 7, decisão 0008). Não há coleta em segundo plano com o app fechado. O toque em "Estou no posto" lê a posição mesmo sem viagem aberta.

## 3. Finalidade e base legal

Finalidade: prevenir fraude e comprovar o gasto público com combustível (controle interno, TCE-CE). Base legal proposta: execução de política pública e cumprimento de obrigação legal e regulatória (art. 7º, III e II; art. 23). **Não** depende de consentimento do servidor; a entidade confirma a base no seu RIPD.

## 4. Metodologia de coleta e segurança

- O navegador pede a permissão de localização no ato; o motorista pode recusar e o abastecimento segue com a ressalva "sem posição".
- Posição vai ao servidor por HTTPS, só a do momento; não fica no aparelho nem no banco. A conta da distância é feita na função `registrar_presenca_posto`.
- Acesso: gestor, controle interno e o próprio motorista; mesmas regras de RLS das demais tabelas; registro de acesso na trilha de auditoria.
- Retenção: posição bruta, no máximo 1 hora (na prática, não é gravada). Distância e resultado ficam com o registro de presença por 5 anos, igual à prestação de contas.
- Operador: Supabase (banco) e Vercel (aplicação), já listados no pacote de LGPD. Nenhum serviço de mapa no posto (decisão 0006); a Frota ao vivo pede o fundo de ruas ao OpenFreeMap (decisão 0013).

## 5. Riscos e medidas

| Risco | Medida |
|---|---|
| Uso da posição para vigiar o servidor fora do abastecimento | No posto, leitura só no ato. Na viagem há trajeto: ver a seção 7. O texto de privacidade do app diz as duas coisas |
| Vazamento da posição | RLS por entidade e papel; sem chave privilegiada no navegador; trilha de auditoria |
| Posição falsa no aparelho | A posição é uma prova entre três (QR, foto, GPS); alerta, não bloqueio automático |
| Excesso de retenção | Posição bruta não é gravada; resultado com prazo definido e rotina de descarte |
| Punição injusta por erro de GPS | Mostrar a precisão; alerta só acima do raio mais a precisão; decisão humana |

## 6. Pendências antes do uso

- [ ] Encarregado de dados da entidade revisa e assina.
- [x] Raio de 500 m e posição bruta por no máximo 1 hora, definidos pelo dono em 18/12/2026.
- [x] Prazo de retenção do resultado (distância e situação): 5 anos, igual à prestação de contas (definido pelo dono em 18/12/2026; cada entidade pode pedir outro no seu RIPD).
- [x] Texto de privacidade cita a leitura no posto e a posição na viagem (`/privacidade` e aviso no app do motorista).

## 7. Posição durante a viagem (Frota ao vivo, decisão 0008)

**O que é:** o celular do motorista, que é da prefeitura, envia latitude, longitude, precisão, velocidade e direção a cada 20 segundos, **só entre a saída e o retorno**. O gestor, o controle interno e o responsável do transporte da unidade veem os veículos em viagem e o rastro do dia. Serve para saber onde está o veículo em serviço e calcular km rodados e consumo.

**Dados:** posição, velocidade e hora, ligadas ao motorista da viagem. Aqui a posição **é gravada** (diferente do GPS do abastecimento), por 90 dias; depois é apagada.

**Segurança:** coleta liga e desliga com a viagem (o servidor recusa depois do retorno); aviso fixo no aparelho enquanto envia; HTTPS; RLS por entidade e papel (o motorista não lê a tabela, nem a dele); ninguém altera ou apaga posição, só o descarte automático.

**Riscos e medidas:** vigilância fora do serviço (coleta só na viagem, sem rastreio fora dela, aviso na tela); punição por falha de sinal (situação "sem sinal" é informação, não infração; decisão humana); excesso de retenção (90 dias, depois apagada); acesso indevido (papéis limitados, trilha de acesso do Supabase).

**Descarte:** tarefa agendada no banco (`descartar-posicoes`), com o resultado no painel da equipe.

**Pendências:** encarregado revisa e assina; confirmar os 90 dias; conferir que o descarte rodou em produção.

