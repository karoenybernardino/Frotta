import { siteOficial } from "@/lib/portal/dados";

const PNCP = "https://pncp.gov.br";

/** Este portal só trata da frota: não substitui o portal oficial (LAI, art. 8º; LC 101, art. 48-A; Lei 14.133, art. 94). */
export async function Complementar({ cnpj }: { cnpj: string }) {
  const site = await siteOficial(cnpj);
  return (
    <p className="text-[13px]">
      Este é um portal complementar, só sobre a frota. As demais informações estão{" "}
      {site ? (
        <a href={site} rel="noreferrer" className="underline">
          no portal oficial do município
        </a>
      ) : (
        "no portal oficial do município"
      )}{" "}
      e os contratos e licitações também no{" "}
      <a href={PNCP} rel="noreferrer" className="underline">
        PNCP
      </a>
      .
    </p>
  );
}
