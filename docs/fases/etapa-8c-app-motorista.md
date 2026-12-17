# Etapa 8c: app do motorista

Telas: M02 hoje, M05/M07 ocorrência, M08 envios pendentes, M09 meu cadastro (referência em `docs/telas/`). Requisitos: RF05, RF06 (app). Branch `etapa-8c`, base `main`.

## O que esta parte entrega

O app entra como **PWA dentro do próprio Next.js** (`/m`): instala na tela do celular pelo navegador (`src/app/manifest.ts`), sem loja, sem conta de desenvolvedor, sem serviço novo e sem custo. A regra 4 (serviço novo) não é acionada. Expo e `expo-sqlite`, citados no plano, ficam como alternativa para quando o PWA não bastar (foto, GPS em segundo plano, loja).

| Tela | Rota | Estado |
|---|---|---|
| M01 Entrar | `/entrar` (o mesmo login) | pronto; motorista só cai em `/m` |
| M02 Hoje | `/m` | pronta: viagem em curso e reservas dos próximos 3 dias |
| M05 Retornar, M03 Iniciar saída, M10 Garagem | `/uso/garagem` | já feitas na 8a; o guarda registra. O motorista **não** registra a própria saída (regra de segregação da 8a) |
| M07 Ocorrência | `/m/ocorrencia` | pronta, sem foto |
| M08 Envios pendentes | na mesma tela | pronta: fila no aparelho, hora real, reenvio sem duplicar |
| M09 Meu cadastro | `/m/cadastro` | pronta, só leitura: CNH (sem o número), cursos, termo. A assinatura do termo na tela fica para depois |
| M04 Em viagem, M06 Abastecer com QR e GPS, M11 a M14 posto | | **não feitas**, ver "Fora" |

## Decisões

| Assunto | Decisão |
|---|---|
| Fila sem internet | `localStorage` com uma chave por ocorrência (`crypto.randomUUID()`). O servidor guarda a ocorrência uma vez por chave: reenviar devolve a mesma. A hora do fato é a do aparelho no toque, aceita de 7 dias atrás até 5 minutos à frente, e só vale dentro de uma viagem do próprio motorista com aquele veículo (inclusive se já voltou) |
| Recusa do servidor | Frase do banco aparece na fila com "Descartar". Erro de rede não é recusa: o item fica esperando |
| Ocorrência | Imutável (gatilho). Leem: gestor, controle interno, quem vê o veículo na unidade, e o próprio motorista |
| Dado pessoal | Ocorrência liga motorista, veículo e hora. Está no mapa de dados da LGPD (linha nova). No aparelho fica só o texto digitado, até enviar |
| Cache de páginas | **Sem service worker nesta parte.** O formulário e a fila funcionam com o aparelho sem sinal se a página já estiver aberta; abrir `/m` do zero sem sinal ainda não funciona. Service worker pede decisão própria (o que guardar de dado pessoal no cache) |
| Foto e GPS | Fora. GPS só depois do RIPD (docs/lgpd/pacote-lgpd.md); foto pede o gancho de anexo próprio do app |

## O que só você pode fornecer

Nada disto trava o que está feito; trava o que falta.

1. **Expo / Google Play / Apple**: só se decidirmos sair do PWA. Contas de desenvolvedor são pagas (Apple) ou têm taxa única (Google): choca com a regra de plano gratuito. Decisão sua.
2. **RIPD do GPS** (M06): pede texto do encarregado de dados da Prefeitura-cliente e base legal. Sem ele, GPS não entra.
3. **Mapa e endereço** do posto (M06): escolher o serviço (pendente na tabela de serviços do plano).
4. **Segredos**: nenhum novo. Se um dia houver, o lugar é o cofre do Vercel e do Supabase, nunca o chat.

## Fora (continua pendente)

M04 em viagem (depende do M06), M06 abastecer com QR de uso único, foto da bomba e do painel, M11 a M14 portal do posto no celular (o posto já usa o portal no computador, 8b), assinatura do termo na tela, leitura de QR pela câmera, service worker.

## Pronto quando

- [x] pgTAP `app_motorista.test.sql`: anon sem acesso; cada motorista vê só o seu; ocorrência exige viagem própria, tipo, texto e hora válidos; reenvio com a mesma chave não duplica; envio atrasado após o retorno vale; leitura por papel e por entidade; imutável.
- [x] Vitest da fila. `npm run tipos`, `lint`, `vitest`, `build`.
- [ ] Playwright do app: não escrito; depende do cadastro do condutor ligado ao login por tela, e o pgTAP cobre a regra. Fica para quando houver o aparelho de teste.
