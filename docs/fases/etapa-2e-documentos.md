# Etapa 2e — Documentos da entidade

Base: `docs/plano-de-desenvolvimento.md` (seções 4, 5.4, 5.6), quadro `docs/telas/t95-dados-entidade.html`, RF23.

## Objetivo

Tela Dados da entidade com papel timbrado, e a base que as próximas etapas usam: anexos, documentos em PDF e histórico.

## Decisões

| Assunto | Decisão |
|---|---|
| Arquivos | Supabase Storage, balde privado `anexos` (`docs/decisoes/0004-armazenamento-de-arquivos.md`) |
| Envio | O navegador manda direto ao Storage por endereço assinado (até 10 MB; a Vercel corta em 4,5 MB o que passa pelo servidor). O servidor confere depois: conteúdo, tamanho e dono. Sem conferência, o arquivo não vira anexo |
| Tipos aceitos | PDF, PNG, JPG, conferidos pelos primeiros bytes. **SVG fica de fora** (o quadro cita): pode carregar script e não entra em PDF |
| Retomar envio (TUS) | Fica para quando houver arquivo grande em campo (etapa 8). Pediria biblioteca nova |
| Dados da entidade | `entidade_dados` (responsável, código SIM): só administrador e controle interno. `entidade_timbrado`: a entidade toda lê |
| Nome e CNPJ | O administrador altera por função do banco. Tipo e município só a equipe FROTTA |
| Documentos | `documentos`: protocolo `SIGLA-AAAA-000001` por entidade e ano, código de conferência, versão. Nada muda depois de emitido; só grava o PDF uma vez, assina uma vez e cancela uma vez |
| Histórico | A trilha de auditoria já guarda. Componente `Historico` mostra as linhas de um cadastro. Nome, CPF, e-mail, telefone e nome de arquivo não entram na trilha |
| Permissão por dono | `app.pode_ver_anexo` e `app.pode_anexar`: cada etapa nova acrescenta o seu tipo de dono |

## Fora

Fluxo de assinatura (T110 a T112), página pública de conferência do código, consórcio (o banco só tem P e C), leitura do modelo de ofício (não chegou; o arquivo de referência fica só guardado como anexo).

## Tarefas

1. Migration `20261215200000_documentos.sql` e `supabase/tests/documentos.test.sql` (isolamento, papéis, imutabilidade, protocolo). Acrescentar as tabelas novas em `acesso_isolamento.test.sql`.
2. `src/lib/anexos/` (tipo pelo conteúdo, limite, ações de enviar e concluir), rota `/anexos/[id]`, `src/ui/EnvioArquivo.tsx`, `src/ui/Historico.tsx`.
3. `src/lib/entidade/` (esquema Zod e ação) e `/administracao/entidade` (T95), com prévia do timbrado.
4. `src/lib/documentos/` (PDF no timbrado) e botão "Gerar PDF de teste". **Depende da aprovação da biblioteca `pdf-lib`.**
5. CI: subir o Storage no job do Playwright. `docs/lgpd`, decisão 0004, e2e.

## Pronto quando

`npm run tipos`, `npm run lint`, `npm test`, `npm run build` passam aqui; pgTAP e e2e passam no CI; PR em rascunho com base `main`. Sem merge.
