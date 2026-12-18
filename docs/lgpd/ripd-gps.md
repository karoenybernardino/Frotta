# RIPD: GPS do motorista no abastecimento (rascunho)

Rascunho para o encarregado de dados de cada Prefeitura-cliente revisar e assinar. O conteúdo mínimo vem do art. 38, parágrafo único, da LGPD (tipos de dados, metodologia de coleta e de segurança, e análise de medidas e mitigação de risco). Modelo federal de referência: [Modelo de RIPD do governo federal](https://www.gov.br/governodigital/pt-br/privacidade-e-seguranca/ppsi-2.0/arquivos/modelo-de-ripd-v1-0-31072026.pdf) e seu [guia](https://www.gov.br/governodigital/pt-br/privacidade-e-seguranca/ppsi-2.0/arquivos/guia-para-elaboracao-de-ripds-v0-1-31072026.pdf). Este texto não é parecer jurídico; o advogado do FROTTA e o encarregado da entidade fecham a versão final.

## 1. O que é o tratamento

No momento do abastecimento, o aparelho do motorista lê a posição (latitude, longitude, precisão e hora) **uma vez**. O servidor compara com a posição cadastrada do posto e guarda o resultado (distância e "dentro / fora do raio"), para o controle interno detectar abastecimento longe do posto.

## 2. Dados

| Dado | Pessoal? | Por quê |
|---|---|---|
| Latitude e longitude do motorista, precisão, hora | Sim | Provar presença no posto |
| Distância ao posto e resultado | Sim, ligado ao motorista | Alerta de antifraude |
| Posição do posto | Não (pessoa jurídica) | Referência |

Não se coleta posição fora do abastecimento, não há rastreamento contínuo nem em segundo plano.

## 3. Finalidade e base legal

Finalidade: prevenir fraude e comprovar o gasto público com combustível (controle interno, TCE-CE). Base legal proposta: execução de política pública e cumprimento de obrigação legal e regulatória (art. 7º, III e II; art. 23). **Não** depende de consentimento do servidor; a entidade confirma a base no seu RIPD.

## 4. Metodologia de coleta e segurança

- O navegador pede a permissão de localização no ato; o motorista pode recusar e o abastecimento segue com a ressalva "sem posição".
- Posição vai ao servidor por HTTPS, só a do momento; não fica no aparelho.
- Acesso: gestor, controle interno e o próprio motorista; mesmas regras de RLS das demais tabelas; registro de acesso na trilha de auditoria.
- Retenção: [prazo a definir pela entidade, proposta de 5 anos, igual à prestação de contas].
- Operador: Supabase (banco) e Vercel (aplicação), já listados no pacote de LGPD. Nenhum serviço de mapa (decisão 0006).

## 5. Riscos e medidas

| Risco | Medida |
|---|---|
| Uso da posição para vigiar o servidor fora do abastecimento | Coleta só no ato; sem histórico de trajeto; texto de privacidade do app diz isso |
| Vazamento da posição | RLS por entidade e papel; sem chave privilegiada no navegador; trilha de auditoria |
| Posição falsa no aparelho | A posição é uma prova entre três (QR, foto, GPS); alerta, não bloqueio automático |
| Excesso de retenção | Prazo definido e rotina de descarte |
| Punição injusta por erro de GPS | Mostrar a precisão; alerta só acima do raio mais a precisão; decisão humana |

## 6. Pendências antes do uso

- [ ] Encarregado de dados da entidade revisa e assina.
- [ ] Prazo de retenção definido.
- [ ] Texto de privacidade do app cita a coleta pontual (já previsto na seção 10 do pacote).
