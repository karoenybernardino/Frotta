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

Não se coleta posição fora do abastecimento, não há rastreamento contínuo nem em segundo plano.

## 3. Finalidade e base legal

Finalidade: prevenir fraude e comprovar o gasto público com combustível (controle interno, TCE-CE). Base legal proposta: execução de política pública e cumprimento de obrigação legal e regulatória (art. 7º, III e II; art. 23). **Não** depende de consentimento do servidor; a entidade confirma a base no seu RIPD.

## 4. Metodologia de coleta e segurança

- O navegador pede a permissão de localização no ato; o motorista pode recusar e o abastecimento segue com a ressalva "sem posição".
- Posição vai ao servidor por HTTPS, só a do momento; não fica no aparelho nem no banco. A conta da distância é feita na função `registrar_presenca_posto`.
- Acesso: gestor, controle interno e o próprio motorista; mesmas regras de RLS das demais tabelas; registro de acesso na trilha de auditoria.
- Retenção: posição bruta, no máximo 1 hora (na prática, não é gravada). Distância e resultado ficam com o registro de presença por 5 anos, igual à prestação de contas.
- Operador: Supabase (banco) e Vercel (aplicação), já listados no pacote de LGPD. Nenhum serviço de mapa (decisão 0006).

## 5. Riscos e medidas

| Risco | Medida |
|---|---|
| Uso da posição para vigiar o servidor fora do abastecimento | Coleta só no ato; sem histórico de trajeto; texto de privacidade do app diz isso |
| Vazamento da posição | RLS por entidade e papel; sem chave privilegiada no navegador; trilha de auditoria |
| Posição falsa no aparelho | A posição é uma prova entre três (QR, foto, GPS); alerta, não bloqueio automático |
| Excesso de retenção | Posição bruta não é gravada; resultado com prazo definido e rotina de descarte |
| Punição injusta por erro de GPS | Mostrar a precisão; alerta só acima do raio mais a precisão; decisão humana |

## 6. Pendências antes do uso

- [ ] Encarregado de dados da entidade revisa e assina.
- [x] Raio de 500 m e posição bruta por no máximo 1 hora, definidos pelo dono em 18/12/2026.
- [x] Prazo de retenção do resultado (distância e situação): 5 anos, igual à prestação de contas (definido pelo dono em 18/12/2026; cada entidade pode pedir outro no seu RIPD).
- [ ] Texto de privacidade do app cita a coleta pontual (já previsto na seção 10 do pacote).
