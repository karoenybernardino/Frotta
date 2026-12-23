# Revisão dos Termos de uso e da Política de privacidade

23/12/2026. **Revisão feita por IA, sem advogado.** Não é parecer e não garante conformidade. Um advogado inscrito na OAB precisa conferir antes do uso com dado real.

Arquivos: `src/app/termos/page.tsx` e `src/lib/privacidade/politica.ts`.

## Quando o texto passa a valer

| Texto | Sai do rascunho quando existem |
|---|---|
| Termos e política geral (`/privacidade`) | `FROTTA_RAZAO_SOCIAL`, `FROTTA_CNPJ` e `FROTTA_EMAIL_PRIVACIDADE` |
| Política da entidade (`/privacidade/{cnpj}`) | Os três acima e o encarregado cadastrado pela entidade (LGPD, arts. 23, III, e 41) |

Ao passar a valer, a versão vira 1.0 e cada pessoa confirma a leitura uma vez. É ciência, não consentimento. As páginas públicas são montadas na publicação: depois de gravar as variáveis, publique de novo.

## Mudanças e base

| Mudança | Base |
|---|---|
| Usuários não têm e-mail real no sistema: a política agora diz código de acesso, CPF quando informado e o que a pessoa fez | LGPD, art. 6º, VI, e art. 9º |
| Novas linhas: passageiros, quem recebe combustível, responsável pelo envio, gestor, fiscal e encarregado, anexos, pedidos do titular | LGPD, arts. 9º e 23, I |
| Registros de acesso citam o Marco Civil | Lei 12.965, art. 15 |
| Paciente: publicação da dispensa de consentimento | LGPD, art. 11, II, b, e § 2º |
| Prazo de 15 dias limitado à declaração completa de confirmação e acesso; demais pedidos seguem as leis do poder público | LGPD, art. 19, art. 23, § 3º, e art. 18, § 4º |
| Incidente: o FROTTA avisa a entidade; ela comunica em 3 dias úteis | LGPD, arts. 39 e 48; Resolução CD/ANPD 15/2024, arts. 6º e 9º |
| Transferência internacional | LGPD, art. 33; Resolução CD/ANPD 19/2024 |
| Compartilhamento: quem envia ao TCE-CE é a entidade; portal mostra nome de fornecedor pessoa física; posto, oficina, conferência de documento e equipe FROTTA | LGPD, art. 9º, V |
| Termos: contrato administrativo, foro na sede do órgão | Lei 14.133, arts. 89 e 92, § 1º |
| Termos: assinatura com senha depende de ato do órgão; chefe de Poder usa assinatura qualificada | Lei 14.063, art. 5º, § 2º, I |
| Termos: portal não substitui o oficial nem o PNCP; responder pedido é dever do órgão | Lei 12.527; Lei 14.133, art. 174 |
| Termos: exportação sem os arquivos anexados, como o sistema faz hoje | `administracao/exportar/zip/route.ts` |

O Código de Defesa do Consumidor não foi citado: a relação com o órgão é contrato administrativo (Lei 14.133, art. 89). Se couber a algum usuário externo (posto, oficina, cidadão), é ponto para o advogado.

## Fontes

- LGPD: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm
- Marco Civil: https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2014/lei/l12965.htm
- Lei 14.133: https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/lei/l14133.htm
- Lei 14.063: https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2020/lei/l14063.htm
- LAI: https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2011/lei/l12527.htm (não reaberta nesta revisão; consultada em 22/12/2026)
- Incidentes, página da ANPD sobre a Resolução 15/2024: https://www.gov.br/anpd/pt-br/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis
- Resolução CD/ANPD 19/2024: https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-19-de-23-de-agosto-de-2024
- Manual do SIM 2026: https://www.tce.ce.gov.br/downloads/municipios/sim-documentacao-e-programas/Manual_SIM_2026_-_Municpios.pdf (o texto não cita prazo em dias nem artigo dele)

## Para o advogado

- Contratos com Supabase e Vercel e cláusulas-padrão da ANPD: não verificados.
- Bases legais e prazos de guarda (o mínimo de 5 anos é regra do projeto, não artigo citado).
- Anexo contratual: papéis, prazo de aviso de incidente, entrega dos anexos e eliminação ao fim do contrato.
- Ato do município que aceita assinatura com senha.
- Aluno e paciente: relatório de impacto antes de ligar o módulo.

## A conferir no ambiente de produção

- A limpeza automática (posições, alunos e códigos de paciente) depende do `pg_cron`. Se ele não estiver ligado, o prazo escrito na política não se cumpre.
- Não há backup diário (`SECURITY.md`, seção 08). Os Termos não prometem backup.
