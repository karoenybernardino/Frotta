# Etapa 10a: Portal da Transparência (W01, W02, W05, W06)

Base: `docs/requisitos.md` (RF17), quadros `w01`, `w02`, `w05`, `w06`. O liga e desliga do prefeito é da 9a (T08).

## Decisões

1. Endereço público: `/transparencia/{CNPJ da entidade}`. CNPJ é público, único e não muda; a sigla não é única.
2. Leitura só pela função `portal_dados` (anon), que devolve nulo com o portal desligado. Nenhuma tabela ganha privilégio para anon.
3. Gastos usam o mesmo cálculo do custo por veículo (`app.custos`, tirado da função da 9a).
4. Dados abertos em `/transparencia/{CNPJ}/dados/{recurso}`: JSON, CSV, ODS e PDF.
5. Pedido da LAI entra por `pedir_informacao`, só pelo servidor, com 5 envios por IP a cada 15 minutos. Ganha protocolo `LAI-ano-número` e aparece no T93.
6. Fornecedor ganha o campo endereço. Pessoa física sai sem CPF e sem endereço.

## Diferenças para os quadros (o sistema não tem o dado)

- W05: sem valor contratado, empenhado, pago, licitação, objeto e fiscal. Mostra o executado (lançado na vigência). Decisão da usuária em 22/12/2026: fica só o executado.
- W02: abastecimento e manutenção sem número de nota fiscal; locação sem empenho e nota.
- W06: atendimento é o rodapé do timbrado; não há cadastro de horário e telefone da ouvidoria.
- Ficha do veículo e downloads são arquivos; não há a janela de pré-visualização.
- Máquina sem placa não tem ficha.

## Prova

pgTAP `portal.test.sql`, Vitest (`src/lib/portal`, `ods`), Playwright `portal.spec.ts` com axe nos dois temas.

## Fora desta parte

10b (transporte escolar) e 10c (TFD): exigem revisão jurídica antes. CAPTCHA e cache do portal.
