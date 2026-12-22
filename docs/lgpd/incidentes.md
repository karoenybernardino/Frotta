# Incidentes com dados pessoais

Rascunho de 22/12/2026, sem revisão de advogado.

**Metas**

- O FROTTA (operador) avisa a prefeitura (controladora) em até **24 horas** depois de saber do incidente, mesmo com informação incompleta.
- A Resolução CD/ANPD 15/2024 dá ao controlador **3 dias úteis** para comunicar a ANPD e os titulares quando houver risco ou dano relevante. **Conferir no texto oficial** (prazo, contagem, exceções e o que a comunicação precisa trazer): https://www.gov.br/anpd

## Passo a passo

1. **Anotar** a hora em que se soube, quem avisou e o que se viu. É daí que o prazo de 24 horas conta.
2. **Conter:** revogar acessos e chaves de API, trocar segredos (Supabase, Vercel, GitHub), desativar a conta afetada, desligar o portal se for o caso. Não apagar registros.
3. **Preservar provas:** exportar a trilha de auditoria e os registros da hospedagem antes que expirem.
4. **Avaliar:** que dados, de quem, quantas pessoas, por quanto tempo; há dado de criança ou de saúde?
5. **Avisar a prefeitura** (encarregado cadastrado e administrador) em até 24 horas, com o modelo abaixo.
6. **Apoiar** a comunicação dela à ANPD e aos titulares. Quem decide e envia é a controladora.
7. **Corrigir a causa** e registrar: data, o que houve, dados, pessoas, medidas, quem foi avisado e quando. Guardar o registro também quando se decidir não comunicar.

## Modelo do aviso à prefeitura

> Assunto: incidente de segurança no FROTTA
> Soubemos em [data e hora]. O que houve: [fato]. Dados e pessoas atingidas: [o que se sabe]. O que já fizemos: [medidas]. O que ainda não sabemos: [pontos]. Próxima atualização: [data e hora]. Contato: [e-mail e telefone].

Não colocar dado pessoal de terceiros no aviso.

## Falta

- Definir quem atende pelo FROTTA fora do horário e o contato de segurança público.
- Fazer um ensaio antes do piloto.
