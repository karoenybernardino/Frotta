"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Icone, type NomeIcone } from "./Icone";
import { fechaAoSair } from "./popover";
import { assinarTema, escolherTema } from "./SeletorTema";

export type Usuario = { nome: string; cargo: string };

const ID_CONTA = "menu-conta";
const ITEM =
  "flex min-h-10 w-full items-center gap-3 rounded-[9px] px-2.5 text-left text-[13px] leading-[18px] max-[961px]:min-h-11";
const EM_BREVE: [NomeIcone, string][] = [
  ["ajuda", "Treinamento"],
  ["ajuda", "Ajuda e suporte"],
];

const lerTema = () => document.documentElement.getAttribute("data-tema");

const iniciais = (nome: string) => {
  const partes = nome.trim().split(/\s+/);
  return `${partes[0]?.[0] ?? ""}${partes.length > 1 ? partes.at(-1)![0] : ""}`.toUpperCase();
};

// administracao: true mostra o link, false esconde; sem valor (demonstração), "em breve".
export function MenuConta({
  usuario,
  entidade,
  administracao,
  sair,
  privacidade,
}: {
  usuario: Usuario;
  entidade: string;
  administracao?: boolean;
  sair?: () => Promise<void>;
  privacidade?: string;
}) {
  const escuro =
    useSyncExternalStore(assinarTema, lerTema, () => "escuro") !== "claro";

  return (
    <div onBlur={fechaAoSair}>
      <button
        type="button"
        popoverTarget={ID_CONTA}
        className="group flex min-h-11 cursor-pointer items-center gap-2.5 rounded-full border border-border bg-surface py-[3px] pr-2.5 pl-1 text-left hover:border-border-forte max-[961px]:border-0 max-[961px]:bg-transparent max-[961px]:pr-1.5 max-[420px]:gap-1 max-[420px]:pr-0.5 max-[420px]:pl-0.5"
      >
        <span
          aria-hidden="true"
          className="grid size-9 flex-none place-items-center rounded-full bg-accent font-titulo text-[13px] font-semibold text-accent-contraste"
        >
          {iniciais(usuario.nome)}
        </span>
        <span className="max-[961px]:sr-only">
          <small className="block text-[11px] leading-[14px] text-muted">
            {usuario.cargo}
          </small>{" "}
          <strong className="block text-[13px] leading-[18px]">
            {usuario.nome}
          </strong>
        </span>
        <Icone nome="baixo" className="size-5 text-muted" />
      </button>

      <div
        id={ID_CONTA}
        popover="auto"
        className="cores-logo fixed top-16 right-3 bottom-auto left-auto m-0 max-h-[calc(100vh-76px)] w-[244px] overflow-y-auto rounded-[14px] border border-border bg-surface p-1.5 text-text shadow-[0_18px_40px_-16px_var(--sombra)] min-[961px]:right-6"
      >
        <p className="border-b border-border px-2.5 pt-2.5 pb-3">
          <strong className="block text-sm leading-5">{usuario.nome}</strong>
          <small className="block text-xs leading-[18px] text-muted">
            {entidade}
          </small>
        </p>
        <ul className="pt-1.5">
          <li>
            {sair ? (
              <Link
                href="/perfil"
                className={`${ITEM} text-muted hover:bg-surface-2 hover:text-text`}
              >
                <Icone nome="condutor" />
                Meu perfil
              </Link>
            ) : (
              // Demonstração não tem perfil.
              <span
                className={`${ITEM} cursor-default text-muted`}
                title="Em breve"
              >
                <Icone nome="condutor" />
                <span>
                  Meu perfil<span className="sr-only"> (em breve)</span>
                </span>
              </span>
            )}
          </li>
          {EM_BREVE.map(([icone, nome]) =>
            nome === "Treinamento" && sair ? (
              <li key={nome}>
                <Link
                  href="/treinamento"
                  className={`${ITEM} text-muted hover:bg-surface-2 hover:text-text`}
                >
                  <Icone nome={icone} />
                  {nome}
                </Link>
              </li>
            ) : (
              <li
                key={nome}
                className={`${ITEM} cursor-default text-muted`}
                title="Em breve"
              >
                <Icone nome={icone} />
                <span>
                  {nome}
                  <span className="sr-only"> (em breve)</span>
                </span>
              </li>
            ),
          )}
          {privacidade && (
            <li>
              <a href={privacidade} className={`${ITEM} text-muted hover:bg-surface-2 hover:text-text`}>
                <Icone nome="doc" />
                Privacidade
              </a>
            </li>
          )}
          {administracao !== false && (
            <li>
              {administracao ? (
                <Link
                  href="/administracao"
                  className={`${ITEM} text-muted hover:bg-surface-2 hover:text-text`}
                >
                  <Icone nome="engr" />
                  Administração
                </Link>
              ) : (
                <span
                  className={`${ITEM} cursor-default text-muted`}
                  title="Em breve"
                >
                  <Icone nome="engr" />
                  <span>
                    Administração<span className="sr-only"> (em breve)</span>
                  </span>
                </span>
              )}
            </li>
          )}
          <li>
            <button
              type="button"
              className={`${ITEM} cursor-pointer text-muted hover:bg-surface-2 hover:text-text`}
              onClick={() => escolherTema(escuro ? "claro" : "escuro")}
            >
              <Icone nome={escuro ? "sol" : "lua"} />
              {escuro ? "Modo claro" : "Modo escuro"}
            </button>
          </li>
        </ul>
        <hr className="mx-1 my-1.5 border-border" />
        {sair ? (
          <form action={sair}>
            <button
              type="submit"
              className={`${ITEM} cursor-pointer text-erro hover:bg-surface-2`}
            >
              <Icone nome="sair" />
              Sair
            </button>
          </form>
        ) : (
          // Sem sessão (demonstração), Sair só volta à página inicial.
          <Link href="/" className={`${ITEM} text-erro hover:bg-surface-2`}>
            <Icone nome="sair" />
            Sair
          </Link>
        )}
      </div>
    </div>
  );
}
