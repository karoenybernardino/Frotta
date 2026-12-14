/** Itens de uma lista de escolha, com o primeiro vazio. */
export function Opcoes({ lista, vazio = "Escolha" }: { lista: readonly (readonly [string, string])[]; vazio?: string }) {
  return (
    <>
      <option value="">{vazio}</option>
      {lista.map(([valor, nome]) => (
        <option key={valor} value={valor}>
          {nome}
        </option>
      ))}
    </>
  );
}
