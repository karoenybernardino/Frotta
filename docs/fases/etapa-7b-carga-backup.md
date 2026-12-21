# Etapa 7b: carga e restauração

Os dois rodam no CI, no banco descartável, depois do pgTAP.

## Carga (`scripts/teste-carga.sh`)

200 veículos, 6.000 abastecimentos por mês, 24 meses. As consultas das telas rodam como o gestor, com RLS, com 3 segundos cada. Mede o banco, não a tela nem a rede.

## Restauração (`scripts/teste-restauracao.sh`)

Copia os dados, recria o banco pelas migrations, devolve os dados e compara contagem e soma de cada tabela.

## Corrigido

Gasto por fornecedor e por empenho, manutenções e uso paravam em 1.000 linhas. Agora leem em páginas. Os arquivos do SIM já liam em páginas.

A trilha de auditoria passava de 3 segundos: as regras de suporte rodavam em toda linha (`20270108000000_suporte_uma_vez.sql`).

## Falta, antes do piloto

- Ensaiar no Supabase de verdade, com o backup do plano pago.
- Arquivos (anexos) do Storage não entram neste ensaio.
