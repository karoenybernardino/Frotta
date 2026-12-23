# Design System — FROTTA

Sistema visual do FROTTA. A marca (logo, nome, cores base, fontes) está decidida em `marca/logo/MARCA-FROTTA.md` e **não muda**. Este arquivo define como a interface usa a marca: fundo em degradê, modo claro e escuro, vidro, componentes e comportamento.

Itens marcados **[proposta]** são valores meus, ainda sem teste de contraste e uso real. Conferir com `/impeccable audit` quando existirem telas.

## 01 Direção visual

**Profissional, escuro e sóbrio.** Aprovado pelo usuário em 02/12/2026 nos quadros de `docs/telas`. Paleta de 08/12/2026: azul meia-noite, azul claro e âmbar (sem verde no fundo nem nas superfícies, pedido do usuário). Fundo meia-noite quase preto `#00111C` com degradê suave: azul no alto à esquerda e brilho âmbar embaixo, menu lateral fixo que recolhe para ícones (pedido do usuário em 08/12/2026; antes era no topo), bastante espaço vazio, números em linha sem caixa e um único destaque forte em âmbar. Rejeitado: feixes de luz diagonais, petróleo cobrindo toda a tela, barras inclinadas, placa decorada, e fileira de cartões de indicador.

Princípios:
1. **Um destaque por tela.** O âmbar marca a ação principal e o item selecionado. Não espalhar.
2. **O dado é o protagonista.** Números grandes em Barlow; o resto recua.
3. **Erro explica e oferece saída.** Mostra a causa e o botão de corrigir ao lado.
4. **Sem mistério.** Nada de spinner sem informação: sempre porcentagem, etapa ou tempo.
5. **Sóbrio antes de bonito.** O operador passa o dia na tela. Brilho e movimento ficam discretos.

## 02 Modos claro e escuro

O sistema tem os dois modos, com troca manual por um botão de sol e lua (no sistema, no menu do perfil). Todo componente precisa funcionar nos dois.

| Superfície | Padrão inicial |
|---|---|
| Sistema web (operador, gestor, fiscal, controle, prefeito) | Escuro **[proposta]** |
| App do motorista e do guarda | Claro **[proposta]**: uso ao sol e no campo |
| Portais do posto, da oficina e público | Claro |

O usuário escolhe e a escolha é lembrada.

## 03 Cores

Base da marca (fixa):

| Token | HEX | Uso |
|---|---|---|
| `--frotta-petroleo` | `#002941` | Cor principal: azul meia-noite (nome do token mantido) |
| `--frotta-petroleo-escuro` | `#001B2B` | Luz do fundo no modo escuro |
| `--frotta-petroleo-medio` | `#0F4C66` | Hover e bordas no escuro, luz do degradê |
| `--frotta-azul-claro` | `#C9DCEC` | Fundos suaves, aba selecionada, luz do fundo claro |
| `--frotta-ambar` | `#F2A93B` | Destaque. **Nunca como texto sobre fundo branco** |
| `--frotta-ambar-texto` | `#9A5B0C` | Âmbar quando vira texto em fundo claro |
| `--frotta-sucesso` | `#1E7A4E` | Validado |
| `--frotta-erro` | `#B4322A` | Trava violada |
| `--frotta-info` | `#2B6CB0` | Aviso neutro |

Tokens por modo (semânticos). Componentes usam **só estes**:

| Token | Claro | Escuro |
|---|---|---|
| `--bg` | `#F5F7FA` | `#00111C` |
| `--surface` | `#FFFFFF` | `#04172A` |
| `--surface-2` | `#E8EEF4` | `#0B2A40` |
| `--text` | `#002941` | `#FFFFFF` |
| `--text-muted` | `#475F6B` | `#A9C2CE` |
| `--border` | `#D8E0E8` | `#12344A` |
| `--border-forte` | `#7A939C` | `#6A93A8` |
| `--serie2` (colunas de gráfico) | `#0F4C66` | `#3F85A3` |
| `--accent` | `#F2A93B` | `#F2A93B` |
| `--accent-text` | `#9A5B0C` | `#F2A93B` |

No escuro: sucesso `#6BD3A0`, erro `#FF9A91`, informação `#8FC0F5` (contraste conferido com axe nos quadros de `docs/telas`) (aprovado com as telas). Contrastes conferidos: âmbar sobre meia-noite 7,5:1; meia-noite sobre branco 15,1:1; meia-noite sobre azul claro 10,7:1.

## 04 Fundo em degradê

O CSS de referência é o token `--fundo` em `docs/telas/base.css`. Referência enviada pelo usuário em 08/12/2026: manchas de cor desfocadas, sem formas desenhadas. Fica preso à janela, atrás de tudo.

- **Escuro:** base `#00111C`, azul `#0F5470` no alto à esquerda, azul fundo `#022440` à direita e brilho âmbar fraco embaixo.
- **Claro:** base `#F5F7FA`, azul claro no alto à esquerda, azul muito claro à direita e brilho âmbar fraco embaixo.

## 05 Vidro

- O sistema web não usa vidro. Painéis, tabelas, formulários e login são opacos; no escuro, o painel tem um degradê meia-noite no canto superior esquerdo.
- **App do motorista e do guarda: sem vidro** (decisão do usuário).

## 06 Tipografia

- **Sora** (400, 600, 700): textos e interface.
- **Barlow** (500, 600): títulos grandes e números do painel. O itálico 800 fica só para a logo e chamadas especiais.

| Estilo | Fonte | Tamanho / linha | Peso |
|---|---|---|---|
| Número de destaque (painel) | Barlow | 30 / 38 | 600 |
| H1 | Barlow | 32 / 40 (Início: 38 / 46) | 600 |
| H2 | Barlow | 18 / 26 | 600 |
| H3 | Sora | 14 / 20 | 600 |
| Texto | Sora | 14 / 20 | 400 |
| Texto pequeno e legenda | Sora | 12 / 18 | 400 |
| Rótulo de campo | Sora | 12 / 16 | 600 |

Números em tabelas usam algarismos de largura fixa (`font-variant-numeric: tabular-nums`) para alinhar colunas. Tamanho mínimo de texto no app do motorista: 16 px.

## 07 Espaçamento, bordas e profundidade

- Escala de espaçamento de 4 px: 4, 8, 12, 16, 24, 32, 48, 64.
- Cantos: 10 px (botões, campos), 14 px (painéis), 999 px (selos e chips).
- Profundidade vem de borda e brilho, não de sombra pesada. No escuro, destaque com um brilho leve na cor do estado (âmbar, sucesso, erro), no máximo 24 px de raio.

## 08 Ícones

Linha simples, traço de 1,5 px, tamanho de 16, 20 e 24 px. Biblioteca: Lucide **[proposta]**. Símbolos da marca (`frotta-abastecimento.svg`, `frotta-selo-conferido.svg`) só nos lugares indicados em `MARCA-FROTTA.md`.

## 09 Componentes

Cada componente tem estados: normal, foco, passando o mouse, desativado, carregando, erro e vazio.

| Componente | Observações |
|---|---|
| **Botão principal** | Fundo meia-noite, texto branco (claro); no escuro, fundo `--surface` com borda. Altura mínima 40 px (web) e 48 px (app) |
| **Botão de destaque** | Fundo âmbar, texto meia-noite. Um por tela. Ex.: "Gerar arquivos do SIM" |
| **Campo de texto** | Rótulo sempre visível, mensagem de erro abaixo com a causa e como corrigir |
| **Seleção** | Lista, data, caixa de marcar, opção única e texto longo usam o controle nativo com o desenho de `globals.css`: 42 px, canto de 10 px. Marcado: meia-noite com sinal âmbar (claro) e âmbar com sinal meia-noite (escuro). Dentro de um grupo, cada opção é uma caixa inteira clicável. A lista aberta só muda onde o navegador tem `appearance: base-select`; o calendário é o do navegador |
| **Envio de formulário** | Botão do tamanho do texto (mínimo 180 px); largura toda só no celular e nas telas de acesso |
| **Painel** | Opaco, borda fina, canto de 14 px |
| **Tabela** | Cabeçalho fixo, linha de 44 px, número alinhado à direita, ordenação, filtro e colunas ajustáveis. Linha com problema mostra o selo de aviso |
| **Selo "conferido"** | Gota com sinal âmbar (símbolo da marca) ao lado de cada lançamento que passou nas travas |
| **Selo de evidência** | Série de pontinhos ou chips pequenos: QR, GPS, foto do hodômetro, foto da bomba, nota fiscal. Cheio = tem, vazio = falta |
| **Aviso de trava** | Vermelho, ícone, causa em português simples e botão de corrigir ao lado |
| **Alerta** | Âmbar (atenção) ou vermelho (grave), com quem deve agir e o prazo |
| **Barra lateral** | Barra fixa na esquerda, altura total, sempre aberta (264 px), nas cores da logo nos dois modos (fundo meia-noite, página atual em âmbar). Logo, itens 1 a 11 de `docs/mapa-de-telas.md`, seção 2 (mais Fornecedores e contratos), uma linha fina e depois Buscar e Alertas. Ajuda, claro/escuro, Administração e Sair ficam no menu da conta, no canto superior direito |
| **Submenu** | Expande embaixo do item, com linha guia. Abaixo de 960 px a barra vira gaveta |
| **Números do painel** | Em linha entre dois fios, sem caixa: legenda, valor em Barlow, variação |
| **Prazo do SIM** | Contador visível no fechamento do mês: dias até o dia 30 |
| **Aviso na tela (toast)** | Canto inferior, some em 5 s, nunca para erro que exige ação |
| **Diálogo** | Só para decisão que não se desfaz (baixa, envio). Texto diz exatamente o que acontece |

## 10 Envio de arquivos

Padrão tirado do vídeo de referência do usuário. Vale para qualquer envio: CRLV e anexos, relatório do cartão, fotos, e a fila de envios do app do motorista.

| Sinal | Regra |
|---|---|
| **1. Feedback do arrastar** | Ao arrastar um arquivo sobre a área, a borda, o brilho e o texto mudam ("Solte para enviar"). Nunca fica parada |
| **2. Progresso honesto** | Mostrar porcentagem, velocidade e tempo restante. **Nunca só um spinner** ("Enviando..."). O usuário decide esperar ou ir embora |
| **3. Falha com retomada** | Se a conexão cai, o envio **pausa e mantém o que já foi** (ex.: pausado em 90%). Botão "Tentar de novo" retoma de onde parou. **Nunca recomeça do zero** |
| **4. Prévia** | Mostrar miniatura, tipo e tamanho antes e depois do envio, com "Trocar" e "Remover". Só o nome do arquivo não basta |
| **5. Fila independente** | Vários arquivos, cada um na sua faixa. **Uma falha nunca trava os outros**. Resumo no topo: "2 de 5 prontos, 1 falhou" |

Estados de cada arquivo: aguardando, enviando (com %), pausado por falha, concluído (✓), removido.

Limites para implementar:
- Retomar de onde parou exige envio retomável. **Confirmado (02/12/2026):** o Supabase Storage usa o protocolo TUS, que retoma de onde parou e dá eventos de progresso. A documentação recomenda para arquivos acima de 6 MB e para rede instável. No app, o envio em segundo plano no Android não é garantido (ver `ARCHITECTURE.md`, seção 09).
- A validação de tipo e tamanho acontece antes do envio, com mensagem clara ("Só PDF ou JPG, até 10 MB").
- O servidor valida de novo (ver `SECURITY.md`).

## 11 Movimento

- Entradas e saídas de 150 a 250 ms. Brilho discreto em foco e em estado de sucesso.
- Passar o mouse: cartões, botões e itens de menu saltam e a borda acende em âmbar (classe `salta`, 200 ms). Painel com tabela ou formulário não se mexe (pedido da usuária, 23/12/2026).
- Nada de movimento contínuo no sistema de trabalho (a tela de carregamento é a exceção).
- Site público: movimento contínuo permitido, sem botão de pausar (pedido da usuária, 22/12/2026).
- Respeitar `prefers-reduced-motion`: sem animação, só mudança de estado.
- Animação de carregamento da marca: a gota se desenha e o sinal âmbar aparece ao concluir (`MARCA-FROTTA.md`).

## 12 Acessibilidade

- Meta: WCAG AA **[proposta, ainda não confirmada pelo usuário]**.
- Contraste conferido nos dois modos, inclusive sobre o degradê e sobre vidro.
- Foco sempre visível. Todo campo tem rótulo. Estado nunca só por cor: ícone e texto também.
- Alvos de toque de 48 px no app. Texto de no mínimo 16 px no app.
- Teste automático com axe em cada tela (ver `TESTING.md`).

## 13 Telas e tamanhos

| Faixa | Largura | Uso |
|---|---|---|
| Celular | até 640 px | App do motorista e do guarda, painel do prefeito |
| Tablet | 641 a 1024 px | Portaria, consulta |
| Computador | 1025 px ou mais | Sistema de trabalho (alvo principal) |
| Tela grande | 1440 px ou mais | Mais colunas e painéis, sem esticar texto |

## 14 Código

Tokens ficam em variáveis CSS (`:root` e `[data-tema="escuro"]`), ligadas ao Tailwind. Os tokens da marca estão em `marca/logo/frotta-tokens.json` e no bloco CSS de `MARCA-FROTTA.md`. Ao implementar, os tokens semânticos da seção 03 são a camada que os componentes usam.
