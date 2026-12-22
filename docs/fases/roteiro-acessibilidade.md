# Roteiro de teste manual de acessibilidade (teclado e leitor de tela)

Base: Lei 13.146, art. 63. Quem executa: a dona do produto. Leitor de tela no Windows: Narrador (Ctrl+Win+Enter) ou NVDA.

**Já automático** (`tecladoEZoom`, roda no CI): o Tab alcança todos os controles, o foco aparece e o zoom de 200% não obriga a rolar para o lado, em `/entrar`, `/recuperar`, `/conferir`, `/privacidade`, `/acessibilidade`, no portal, em `/assinaturas` (lista vazia) e numa tela do app do motorista. Falta à mão: o leitor de tela e o preenchimento de ponta a ponta.

Em cada tela: (1) ande só com Tab e Shift+Tab, sem mouse; (2) o foco aparece sempre; (3) Enter ou Espaço aciona; (4) o leitor diz o nome de cada campo e botão; (5) o erro é lido em voz alta; (6) com zoom de 200% nada some.

| Tela | O que fazer | Resultado (ok ou problema) |
|---|---|---|
| Portal da Transparência, 4 páginas | Trocar de página, filtrar, baixar um arquivo | |
| Portal, pedir informação | Enviar o formulário vazio e depois preenchido | |
| `/conferir` | Conferir um código válido e um inválido | |
| `/privacidade` e `/acessibilidade` | Ler tudo, passar pela tabela | |
| `/entrar` | Errar a senha e entrar | |
| App do motorista `/m` | Ciência do aviso, saída, retorno, pedir revisão | |
| Assinaturas | Escolher um documento e assinar | |

Data do teste: ____. Quem testou: ____.
