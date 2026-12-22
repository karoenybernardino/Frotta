# Etapa 8h: ajustes pedidos depois da 8 (18/12/2026)

Branch `etapa-8h`, base `main`.

## O que muda

1. **Treinamento só com perguntas e respostas** (`/treinamento`): "Como fazer X?", com os passos ao abrir. Sem progresso, sem certificado. Trilhas novas para posto e oficina. As tabelas `licoes_concluidas` e `certificados_treinamento` e as funções `concluir_licao` e `emitir_certificado` **continuam no banco sem uso**: regra 7, remover só numa migration futura, depois que nenhuma versão do app as chamar.
2. **App do motorista = a mesma tela do sistema no celular**, com o menu curto do papel: motorista vê Hoje, Ocorrência e Meu cadastro; guarda vê Garagem; posto e oficina já tinham o portal. O menu e o redirecionamento do início vêm do papel; as telas já se adaptam à largura. Instalável pelo navegador (`manifest`).
3. **QR da requisição**: a tela da requisição mostra o QR (gerado no servidor com `qrcode`, só carrega o código `REQ-AAAA-NNNN`); o portal do posto lê o QR com a câmera (API `BarcodeDetector` do navegador, sem biblioteca de leitura) e cai no campo do código, que continua valendo para digitar. Aparelho sem suporte mostra o aviso e usa o código. Dependência nova: `qrcode` 1.5.4 e `@types/qrcode`, autorizados no pedido do QR.
4. **Mapa sem custo** (decisão 0007): o cadastro do posto ganha latitude e longitude (migration só com colunas anuláveis) e o painel "Localização do posto", com "Usar minha localização" (o gestor no posto), "Buscar o endereço" (Nominatim do OpenStreetMap, só no servidor, só o endereço do posto) e coordenadas digitadas. A distância é conta nossa (`src/lib/geo`). **RIPD do GPS**: rascunho em `docs/lgpd/ripd-gps.md`, para o encarregado de cada entidade assinar.

## Ainda não feito

Ler o GPS do motorista no abastecimento e comparar com a coordenada do posto. Pede um passo no app do motorista (ele abre o abastecimento com o código da requisição) e o RIPD assinado.

## Presença no posto (GPS pontual)

O motorista abre `/m/posto`, escolhe o posto e toca em "Estou no posto". O aparelho lê a posição uma vez e o servidor (função `registrar_presenca_posto`) calcula a distância até a localização cadastrada do posto, **sem gravar a latitude e a longitude**. Guarda só distância, precisão e resultado: dentro, fora ou sem posição. Raio de 500 m, com a precisão do GPS descontada. Migration `20261226100000_presenca_no_posto.sql`, prova `supabase/tests/presenca_no_posto.test.sql`. Gestor geral e controle interno veem a lista em `/presencas` (menu Abastecimento e painel do posto). O registro não bloqueia nem vira lançamento no SIM.

**Ainda não feito:** ligar a presença ao lançamento do abastecimento (hoje são registros separados, a conferência é por posto, motorista e hora). Já feito: alerta na central de alertas (longe do posto ou sem posição) e item "Presenças no posto" no menu Abastecimento.

## Frota ao vivo (T37, decisão 0008)

Celular da prefeitura envia a posição só durante a viagem, pelo PWA do motorista (`/m`, com aviso fixo). Tela `/frota-ao-vivo` para gestor, controle interno e responsável do transporte: mapa sem fundo de ruas com os veículos se movendo (atualiza a cada 15 s), situação, rastro do dia e consumo do mês (km pelo GPS ÷ litros, alerta 20% abaixo da média de 6 meses). Migration `20261227100000_frota_ao_vivo.sql`, prova `supabase/tests/frota_ao_vivo.test.sql`.

**O que só o dono faz:**
1. Conferir no painel da equipe que a limpeza das posições rodou. A migration `20270110000000` já agenda (`pg_cron`, todo dia); se o painel acusar, ligar a extensão em Database, Extensions, e agendar:
   `select cron.schedule('descartar-posicoes', '15 3 * * *', 'select public.descartar_posicoes_antigas()');`
2. Encarregado de cada entidade revisar e assinar o RIPD (seção 7).
3. Conferir o espaço do banco no plano gratuito durante o piloto (decisão 0008, volume).

**Ainda não feito:** fundo de ruas no mapa (precisa de provedor aprovado); rastreio com o app em segundo plano (app nativo); nada mais da lista anterior: filtro por secretaria, "seguir o selecionado", alerta de "sem sinal" na central, presença do dia no detalhe do abastecimento e teste Playwright (`tests/e2e/frota-ao-vivo.spec.ts`) entraram depois.

