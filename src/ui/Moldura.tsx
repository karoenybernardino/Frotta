/* eslint-disable @next/next/no-img-element -- SVG estático: next/image não otimiza. */
import type { ReactNode } from "react";
import { BarraLateral, ID_BARRA } from "./BarraLateral";
import { Icone, type NomeIcone } from "./Icone";
import type { Entrada } from "./menu";
import { MenuConta, type Usuario } from "./MenuConta";

export type Avisos = { caixa?: number; alertas?: number; suporte?: number };

const ATALHOS: [keyof Avisos, NomeIcone, string][] = [
  ["caixa", "doc", "Caixa de entrada"],
  ["alertas", "sino", "Avisos"],
  ["suporte", "ajuda", "Suporte"],
];

export function Moldura({
  usuario,
  entidade,
  avisos = {},
  ligacoes = {},
  inicio = "/inicio",
  menu,
  administracao,
  sair,
  privacidade,
  children,
}: {
  usuario: Usuario;
  entidade: { nome: string; brasao?: string };
  avisos?: Avisos;
  // Atalho do alto que já tem tela: vira link. Sem entrada, continua "em breve".
  ligacoes?: Partial<Record<keyof Avisos, string>>;
  inicio?: string;
  menu?: Entrada[];
  administracao?: boolean;
  sair?: () => Promise<void>;
  privacidade?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-[961px]:pl-[264px] print:pl-0!">
      <a href="#conteudo" className="sr-only rounded-[10px] bg-surface px-4 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-40">
        Pular para o conteúdo
      </a>
      <BarraLateral inicio={inicio} menu={menu} />

      {/* Computador: marca da entidade e conta soltas no alto. Celular: barra de cima fixa. */}
      <header className="z-20 flex items-center gap-3 max-[961px]:cores-logo max-[961px]:sticky max-[961px]:top-0 max-[961px]:border-b max-[961px]:border-border max-[961px]:bg-surface max-[961px]:px-4 max-[961px]:py-2.5 max-[961px]:text-text max-[420px]:gap-1 max-[420px]:px-2.5 min-[961px]:absolute min-[961px]:top-2.5 min-[961px]:right-6 min-[961px]:left-[288px] print:hidden">
        <button type="button" popoverTarget={ID_BARRA} aria-label="Abrir menu" className="grid size-11 flex-none cursor-pointer place-items-center rounded-[9px] min-[961px]:hidden">
          <Icone nome="menu" />
        </button>
        <div className="flex min-w-0 items-center gap-2.5 max-[961px]:flex-none max-[361px]:hidden min-[961px]:flex-1">
          {entidade.brasao && <img src={entidade.brasao} alt="Brasão" width={34} height={40} className="h-10 w-[34px] flex-none max-[961px]:h-8 max-[961px]:w-7" />}
          <span className="line-clamp-2 text-[13px] leading-[17px] font-semibold max-[961px]:sr-only">{entidade.nome}</span>
        </div>
        <img src="/marca/frotta-logo-negativo.svg" alt="FROTTA" width={96} height={17} className="w-24 max-[420px]:w-[72px] min-[961px]:hidden" />
        <nav aria-label="Conta e avisos" className="ml-auto flex items-center gap-2 max-[420px]:gap-0.5">
          {ATALHOS.map(([chave, icone, nome]) => {
            const href = ligacoes[chave];
            const Raiz = href ? "a" : "span";
            return (
              <Raiz
                key={chave}
                {...(href ? { href } : { title: `${nome} (em breve)` })}
                className={`relative grid size-11 place-items-center rounded-full border border-border bg-surface max-[961px]:w-10 max-[961px]:border-0 max-[961px]:bg-transparent max-[420px]:w-9 ${href ? "text-text hover:bg-surface-2" : "cursor-default text-muted"}`}
              >
                <Icone nome={icone} />
                <span className="sr-only">
                  {href ? nome : `${nome} (em breve)`}
                  {avisos[chave] ? `, ${avisos[chave]} pendentes` : ""}
                </span>
                {!!avisos[chave] && (
                  <span aria-hidden="true" className="absolute -top-[3px] -right-[3px] h-[18px] min-w-[18px] rounded-full bg-accent px-[5px] text-center font-titulo text-[11px] leading-[18px] font-bold text-accent-contraste">
                    {avisos[chave]}
                  </span>
                )}
              </Raiz>
            );
          })}
          <MenuConta usuario={usuario} entidade={entidade.nome} administracao={administracao} sair={sair} privacidade={privacidade} />
        </nav>
      </header>

      <main id="conteudo" tabIndex={-1} className="mx-auto grid max-w-[1240px] gap-7 px-6 pt-[72px] pb-16 max-[961px]:pt-8 max-[561px]:px-4">
        {children}
      </main>
    </div>
  );
}
