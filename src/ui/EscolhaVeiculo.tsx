import { Escolha } from "./Escolha";

export type VeiculoDaLista = { id: string; placa: string | null; modelo: string };
export const nomeVeiculo = (v: VeiculoDaLista) => (v.placa ? `${v.placa}, ${v.modelo}` : v.modelo);

export function EscolhaVeiculo({ veiculos, name = "veiculo" }: { veiculos: VeiculoDaLista[]; name?: string }) {
  return (
    <Escolha rotulo="Veículo" name={name} required>
      <option value="">Escolha</option>
      {veiculos.map((v) => (
        <option key={v.id} value={v.id}>
          {nomeVeiculo(v)}
        </option>
      ))}
    </Escolha>
  );
}
