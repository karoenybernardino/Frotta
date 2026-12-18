# Etapa 8h: ajustes pedidos depois da 8 (18/12/2026)

Branch `etapa-8h`, base `main`.

## O que muda

1. **Treinamento só com perguntas e respostas** (`/treinamento`): "Como fazer X?", com os passos ao abrir. Sem progresso, sem certificado. Trilhas novas para posto e oficina. As tabelas `licoes_concluidas` e `certificados_treinamento` e as funções `concluir_licao` e `emitir_certificado` **continuam no banco sem uso**: regra 7, remover só numa migration futura, depois que nenhuma versão do app as chamar.
2. **App do motorista = a mesma tela do sistema no celular**, com o menu curto do papel: motorista vê Hoje, Ocorrência e Meu cadastro; guarda vê Garagem; posto e oficina já tinham o portal. O menu e o redirecionamento do início vêm do papel; as telas já se adaptam à largura. Instalável pelo navegador (`manifest`).
3. **QR da requisição**: a tela da requisição mostra o QR (gerado no servidor com `qrcode`, só carrega o código `REQ-AAAA-NNNN`); o portal do posto lê o QR com a câmera (API `BarcodeDetector` do navegador, sem biblioteca de leitura) e cai no campo do código, que continua valendo para digitar. Aparelho sem suporte mostra o aviso e usa o código. Dependência nova: `qrcode` 1.5.4 e `@types/qrcode`, autorizados no pedido do QR.
4. **Mapa pelo Google** (decisão 0007, do dono): o cadastro do posto ganha latitude e longitude (migration só com colunas anuláveis) e o painel "Localização do posto", com "Buscar no Google" (API Geocoding, só no servidor, só o endereço do posto) e coordenadas digitadas como plano B. A distância é conta nossa (`src/lib/geo`). **RIPD do GPS**: rascunho em `docs/lgpd/ripd-gps.md`, para o encarregado de cada entidade assinar.

## Ainda não feito

Ler o GPS do motorista no abastecimento e comparar com a coordenada do posto. Pede um passo no app do motorista (ele abre o abastecimento com o código da requisição) e o RIPD assinado.

## O que só o dono faz

Criar a chave da API Geocoding no Google Cloud (exige conta de faturamento), pôr cota diária baixa e alerta de orçamento, restringir a chave à Geocoding e colar em `GOOGLE_MAPS_API_KEY` na Vercel. Sem a chave a tela avisa e aceita coordenadas digitadas.
