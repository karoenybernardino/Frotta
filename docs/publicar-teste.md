# Publicar o ambiente de teste

**Só dados fictícios.** Antes de dado real: advogado, contratos com Supabase e Vercel e planos pagos (o Supabase gratuito não tem backup e pausa projeto parado há 7 dias; a Vercel Hobby não permite uso comercial).

Chaves e senhas são coladas por você direto nos sites. Nunca no chat.

## 1. Banco (Supabase)

1. Em https://supabase.com/dashboard/projects, **New project**. Nome `frotta-teste`, região **South America (São Paulo)**. Gere a senha do banco e guarde. O plano gratuito permite 2 projetos ativos por conta.
2. Se a tela de criação oferecer expor tabelas novas automaticamente na Data API, deixe **desligado**.
3. Em **Authentication**: desligue "Allow new users to sign up"; senha mínima 10, com maiúscula, minúscula e número; segundo fator por aplicativo (TOTP) ligado.

## 2. Tabelas (GitHub)

1. No Supabase, botão **Connect**, copie o endereço **Session pooler** e troque `[YOUR-PASSWORD]` pela senha do banco.
2. Em https://github.com/karoenybernardino/Frotta/settings/secrets/actions, **New repository secret**: nome `SUPABASE_DB_URL`, valor o endereço.
3. Em https://github.com/karoenybernardino/Frotta/actions, abra a última execução do `main` e clique **Re-run all jobs**. O job `migracoes` precisa ficar verde. Se falhar no meio, não rode de novo: me chame.

## 3. Site (Vercel)

1. Em https://vercel.com/new, importe o repositório `Frotta`.
2. Antes de publicar, em **Environment Variables**, marque só **Production** e cadastre:

| Nome | Onde pegar |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase, Project Settings, API (Project URL) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Mesma tela, chave `anon` |
| `SUPABASE_SERVICE_ROLE_KEY` | Mesma tela, chave `service_role` |
| `LOGIN_HASH_SEGREDO` | Gere no seu computador, com o comando abaixo |

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Deixe `FROTTA_RAZAO_SOCIAL`, `FROTTA_CNPJ` e `FROTTA_EMAIL_PRIVACIDADE` para depois: sem elas a política aparece como rascunho.

3. **Deploy**. Depois disso, cada merge no `main` publica sozinho.

## 4. Primeiro acesso

1. Na pasta do projeto, crie o arquivo `.env.local` com `NEXT_PUBLIC_SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` (o Git ignora esse arquivo).
2. Rode, com o seu nome:

```powershell
node --env-file=.env.local scripts/primeiro-admin-equipe.mts "Seu nome"
```

3. Entre em `/equipe/entrar` no endereço da Vercel, com o código e a senha que aparecerem. Troque a senha, ative o segundo fator, cadastre uma entidade fictícia em **Clientes**.
4. Apague o `.env.local`.

## 5. Demonstração (só com dados fictícios)

1. Depois do merge (o CI aplica a migration da demonstração), com o `.env.local` do passo 4, rode:

```powershell
node --env-file=.env.local scripts/criar-demonstracao.mts
```

2. Na Vercel, em Environment Variables (Production), cadastre `FROTTA_DEMO` com o valor `1` e faça **Redeploy**.
3. A demonstração fica em `/demo`. Não ligue onde houver dado real.
