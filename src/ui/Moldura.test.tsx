import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { Moldura } from "./Moldura";

vi.mock("next/navigation", () => ({ usePathname: () => "/demonstracao" }));

const montar = () =>
  render(
    <Moldura inicio="/demonstracao" usuario={{ nome: "Marta Alves", cargo: "Gestão de frota" }} entidade={{ nome: "Prefeitura de Teste", brasao: "/demo/brasao.svg" }}>
      <h1>Conteúdo</h1>
    </Moldura>,
  );

test("só as telas que existem têm link; o resto aparece como em breve, sem link", () => {
  montar();
  const menu = screen.getByRole("navigation", { name: "Menu principal", hidden: true });
  const links = within(menu).getAllByRole("link", { hidden: true });
  expect(links.map((a) => a.getAttribute("href"))).toEqual(["/demonstracao", "/alertas", "/assinaturas", "/veiculos", "/locados", "/cedidos", "/destinacao", "/transferencias", "/ociosos", "/leilao", "/condutores", "/condutores/score", "/uso/solicitacoes", "/uso/escala", "/uso/mapa", "/uso/garagem", "/uso/reservas", "/frota-ao-vivo", "/abastecimentos", "/requisicoes", "/notas-posto", "/cotas", "/presencas", "/abastecimentos/preco-anp", "/ordens-servico", "/manutencao/pedidos", "/planos", "/pneus", "/substituicoes", "/pecas", "/multas", "/licenciamento", "/sinistros", "/despesas", "/tanques", "/tanques/entrada", "/tanques/saida", "/tanques/ajuste", "/escolar/rotas", "/escolar/alunos", "/escolar/custos", "/escolar/tfd", "/fornecedores", "/fechamento", "/fechamento/arquivos", "/fechamento/correcao", "/relatorios", "/relatorios/defesa", "/relatorios/lai"]);
  expect(links[0]!.getAttribute("aria-current")).toBe("page");
  expect(menu.textContent).not.toContain("Viagens TFD (em breve)");
});

test("o menu da conta mostra quem entrou, leva o Sair para a página inicial e tem as iniciais", () => {
  montar();
  const conta = screen.getByRole("navigation", { name: "Conta e avisos" });
  expect(within(conta).getByRole("button", { name: /Marta Alves/ }).textContent).toContain("MA");
  expect(within(conta).getByRole("link", { name: "Sair", hidden: true }).getAttribute("href")).toBe("/");
});

test("o botão de tema do menu troca entre escuro e claro e grava a escolha", () => {
  document.documentElement.setAttribute("data-tema", "escuro");
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  montar();
  fireEvent.click(screen.getByRole("button", { name: "Modo claro", hidden: true }));
  expect(document.documentElement.getAttribute("data-tema")).toBe("claro");
  expect(localStorage.getItem("frotta-tema")).toBe("claro");
  expect(screen.getByRole("button", { name: "Modo escuro", hidden: true })).toBeDefined();
  vi.unstubAllGlobals();
});

test("Meu perfil vira link só com sessão", () => {
  const { unmount } = montar();
  expect(screen.queryByRole("link", { name: "Meu perfil", hidden: true })).toBeNull();
  unmount();
  render(
    <Moldura usuario={{ nome: "Marta Alves", cargo: "Gestão de frota" }} entidade={{ nome: "Prefeitura de Teste" }} sair={async () => {}}>
      <h1>Conteúdo</h1>
    </Moldura>,
  );
  expect(screen.getByRole("link", { name: "Meu perfil", hidden: true }).getAttribute("href")).toBe("/perfil");
});

test("o atalho que já tem tela vira link com o contador; os outros seguem em breve", () => {
  render(
    <Moldura inicio="/demonstracao" usuario={{ nome: "Marta Alves", cargo: "Gestão de frota" }} entidade={{ nome: "Prefeitura de Teste" }} avisos={{ caixa: 3 }} ligacoes={{ caixa: "/caixa" }}>
      <h1>Conteúdo</h1>
    </Moldura>,
  );
  const conta = screen.getByRole("navigation", { name: "Conta e avisos" });
  const caixa = within(conta).getByRole("link", { name: /Caixa de entrada/ });
  expect(caixa.getAttribute("href")).toBe("/caixa");
  expect(caixa.textContent).toContain("3 pendentes");
  expect(within(conta).queryByRole("link", { name: /Suporte/ })).toBeNull();
  expect(conta.textContent).toContain("Suporte (em breve)");
});
