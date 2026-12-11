# FROTTA — Manual da marca (para o código)

Use este arquivo como referência ao construir as telas do sistema FROTTA.
Os arquivos da logo estão nesta mesma pasta (`.svg`) e em `png/` (PNG com fundo transparente).

> **08/12/2026:** símbolo novo: hodômetro FRO no lugar do F de traços (os arquivos antigos ficam em `_antigos/`).
>
> **08/12/2026:** paleta trocada a pedido do usuário. Petróleo virou azul meia-noite `#002941` e entrou o azul claro `#C9DCEC` (a menta saiu a pedido, sem verde). O âmbar `#F2A93B` fica. Os nomes de arquivo e de token com "petroleo" foram mantidos.

## 1. Logo

A logo do FROTTA é **só o nome**: três traços de rastro em âmbar + FROTTA em itálico pesado (Barlow 800 itálico, já convertido em curvas). O símbolo (hodômetro FRO) não vai junto do nome: é o ícone do app e do favicon.

| Arquivo | Quando usar |
|---|---|
| `frotta-logo.svg` | Logo em fundo claro (login, site, documentos, propostas) |
| `frotta-logo-negativo.svg` | Logo em fundo escuro (meia-noite, menu do topo, rodapé) |
| `frotta-logo-mono-petroleo/branco/preto.svg` | Uma cor só: carimbo, impressão em 1 cor, gravação |
| `frotta-icone-app.svg` + `png/frotta-icone-app-*.png` | Ícone do app e favicon: o hodômetro FRO (letras F, R e O nas janelas, a última em âmbar), em branco no quadrado meia-noite (64 favicon, 192 e 512 PWA, 1024 lojas) |
| `frotta-simbolo.svg` (meia-noite, fundo claro) / `-negativo.svg` (branco com âmbar, fundo escuro) | O hodômetro FRO sem fundo, para o menu recolhido e espaços pequenos |

Regras:
- Respiro mínimo ao redor da logo = altura da letra F.
- Tamanho mínimo: 100 px de largura na tela (25 mm impressa).
- Não mudar as cores, não esticar, não girar, não aplicar sombra nem contorno, não redigitar com outra fonte.
- Os traços de rastro ficam sempre à esquerda do nome e nunca saem dele.

## 2. Símbolos internos

| Arquivo | Onde aparece no sistema |
|---|---|
| `frotta-abastecimento.svg` (bomba com visor conferido) | Ícone do módulo de abastecimento; tela "lançamento aprovado" |
| `frotta-selo-conferido.svg` (gota conferida) | Selo de lançamento validado pelas travas; animação de carregamento; app do motorista |

Animação de carregamento sugerida: a gota se desenha (contorno) e, ao concluir, o sinal de conferido âmbar aparece.

## 3. Cores

| Nome | HEX | Uso |
|---|---|---|
| Azul meia-noite | `#002941` | Cor principal: menu lateral, botões principais, títulos, logo |
| Meia-noite escuro | `#001B2B` | Fundo do modo escuro |
| Meia-noite médio | `#0F4C66` | Hover em fundo escuro, bordas no modo escuro |
| Azul claro | `#C9DCEC` | Fundos suaves, aba selecionada, luz do fundo claro |
| Âmbar | `#F2A93B` | Destaque: rastro da logo, alertas, item selecionado. **Nunca texto sobre fundo branco** |
| Âmbar texto | `#9A5B0C` | Quando o âmbar precisar virar texto ou link em fundo claro |
| Claro | `#F5F7FA` | Fundo das telas no modo claro |
| Branco | `#FFFFFF` | Cartões, campos |
| Texto secundário | `#475F6B` | Legendas, descrições |
| Texto no escuro (secundário) | `#A9C2CE` | Legendas no modo escuro |
| Borda | `#D8E0E8` | Linhas e bordas no modo claro |
| Sucesso | `#1E7A4E` | Lançamento validado, veículo em uso |
| Erro | `#B4322A` | Trava violada (hodômetro, litros acima do tanque, intervalo) |
| Info | `#2B6CB0` | Avisos neutros |

Contrastes conferidos: meia-noite sobre branco 15,1:1; âmbar sobre meia-noite 7,5:1; meia-noite sobre azul claro 10,7:1; âmbar texto sobre branco 5,4:1; texto secundário sobre claro 6,4:1.

## 4. Fontes

- **Sora** (Google Fonts) — textos e interface do sistema (mesma família visual do LicCONT). Pesos 400, 600, 700.
- **Barlow** (Google Fonts) — títulos grandes e números do painel. Pesos 600 e 800; o itálico 800 fica reservado para a logo e chamadas de destaque.
- O nome "FROTTA" na logo já está em curvas nos SVGs; não redigitar com fonte.

## 5. Tokens (CSS)

```css
:root {
  --frotta-petroleo: #002941;
  --frotta-petroleo-escuro: #001B2B;
  --frotta-petroleo-medio: #0F4C66;
  --frotta-ambar: #F2A93B;
  --frotta-ambar-texto: #9A5B0C;
  --frotta-claro: #F5F7FA;
  --frotta-branco: #FFFFFF;
  --frotta-texto: #002941;
  --frotta-texto-secundario: #475F6B;
  --frotta-borda: #D8E0E8;
  --frotta-sucesso: #1E7A4E;
  --frotta-erro: #B4322A;
  --frotta-info: #2B6CB0;
  --frotta-fonte-texto: 'Sora', system-ui, sans-serif;
  --frotta-fonte-titulo: 'Barlow', 'Sora', sans-serif;
  --frotta-raio: 10px;
  --frotta-raio-cartao: 16px;
}
[data-tema="escuro"] {
  --frotta-claro: #001B2B;
  --frotta-branco: #002941;
  --frotta-texto: #FFFFFF;
  --frotta-texto-secundario: #A9C2CE;
  --frotta-borda: #0F4C66;
}
```

Também em `frotta-tokens.json`.

## 6. Como usar no código

- Menu do topo: fundo meia-noite, logo negativa à esquerda, página atual com traço âmbar.
- Botão principal: fundo meia-noite, texto branco. Botão de destaque (ex.: "Gerar arquivos do SIM"): fundo âmbar, texto meia-noite.
- Selo "conferido" (gota) ao lado de cada abastecimento que passou nas travas; ícone vermelho de erro quando uma trava falhar.
- Favicon: `png/frotta-icone-app-64.png`. PWA: `png/frotta-icone-app-192.png` e `-512.png`.
