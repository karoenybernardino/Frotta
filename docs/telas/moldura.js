// Moldura dos quadros: ícones, menu, barra lateral e troca de tema (?tema=claro|escuro).
const P = {
  inicio: "M3 11 12 4l9 7v9H3zM9 20v-6h6v6", frota: "M5 11l2-5h10l2 5M3 11h18v6H3zM7 17v2M17 17v2M7 14h.01M17 14h.01",
  condutor: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1-4 4-6 8-6s7 2 8 6", uso: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  bomba: "M4 20V5h9v15M3 20h11M6 8h5v4H6zM13 10h3v6a2 2 0 0 0 4 0V9l-3-3", chave: "M14 7a4 4 0 0 1 5-4l-2 3 2 2 3-2a4 4 0 0 1-5 5L8 20a2 2 0 0 1-3-3l9-8z",
  multa: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6", tanque: "M6 7c0-5 12-5 12 0v10c0 5-12 5-12 0zM6 7c0 4 12 4 12 0M6 12c0 4 12 4 12 0",
  escola: "M4 6h14l2 5v6H4zM4 11h16M9 6v5M14 6v5M7 17v2M17 17v2", sim: "M4 4h16v16H4zM8 9h8M8 13h4M14 15l2 2 3-4",
  rel: "M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3", sino: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20h4", engr: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
  lupa: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5", baixo: "M6 9l6 6 6-6", dir: "M9 6l6 6-6 6", certo: "M5 13l4 4L19 7", x: "M6 6l12 12M18 6L6 18",
  aviso: "M12 4 2 20h20zM12 10v4M12 17h.01", sol: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1 1M18 18l1 1M19 5l-1 1M6 18l-1 1",
  mais: "M12 5v14M5 12h14", sobe: "M12 16V5M7 10l5-5 5 5M4 19h16", desce: "M12 5v11M7 11l5 5 5-5M4 20h16", doc: "M6 3h9l4 4v14H6zM14 3v5h5", olho: "M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4", relogio: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8v4l3 2",
  filtro: "M4 6h16M7 12h10M10 18h4", cadeado: "M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3",
  lua: "M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z", menu: "M4 7h16M4 12h16M4 17h16",
  esq: "M15 6l-6 6 6 6", ajuda: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 17h.01", sair: "M10 4H5v16h5M14 8l4 4-4 4M18 12H9",
};
const ic = (n, c = "") => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
const gota = `<svg class="ic p" viewBox="18 7 64 90" aria-hidden="true" style="stroke-width:8"><path d="M50,12C50,12 24,44 24,62A26,26 0 0 0 76,62C76,44 50,12 50,12Z"/><path d="M38,62L47,71L63,54" style="stroke:var(--accent-text)"/></svg>`;
// ordem e nomes: docs/mapa-de-telas.md, seção 2 (Alertas e Administração ficam no grupo Sistema)
const MENU = [["inicio", "Início", "t04-inicio"],
  ["certo", "Assinaturas", "t112-assinaturas", 3],
  ["frota", "Frota", [["Veículos", "t10-veiculos"], ["Locados", "t13-locados"], ["Cedidos", "t14-cedidos"], ["Destinação e baixa", "t15-destinacao"], ["Transferências", "t18-transferencia"], ["Ociosos e antieconômicos", "t19-ociosos"], ["Baixa e leilão", "t120-leilao"]]],
  ["condutor", "Condutores", [["Lista de condutores", "t20-condutores"], ["Score de motoristas", "t23-score"]]],
  ["uso", "Uso dos veículos", [["Solicitações", "t31-fila"], ["Escala", "t33-escala"], ["Mapa diário", "t34-mapa-diario"], ["Garagem", "t35-garagem"], ["Reservas", "t36-reservas"]]],
  ["bomba", "Abastecimento", [["Lançamentos", "t40-abastecimentos"], ["Requisições", "t44-requisicoes"], ["Notas fiscais", "t45-conferencia-nota"], ["Cotas", "t46-cotas"], ["Preço pago × ANP", "t47-preco-anp"]]],
  ["chave", "Manutenção", [["Ordens de serviço", "t50-ordens"], ["Solicitações", "t52-solicitacao"], ["Cotações", "t53-cotacao"], ["Planos preventivos", "t54-planos"], ["Pneus", "t55-pneus"], ["Veículo substituto", "t56-substituto"], ["Estoque de peças", "t57-pecas"]]],
  ["multa", "Multas, licenças e sinistros", [["Multas", "t60-multas"], ["Licenciamento e seguro", "t61-licenciamento"], ["Sinistros", "t62-sinistros"], ["Outras despesas", "t63-despesas"]]],
  ["tanque", "Combustível próprio", [["Tanques e saldo", "t65-tanques"], ["Entrada por compra", "t66-entrada"], ["Saída e transferência", "t67-saida"], ["Ajuste de estoque", "t68-ajuste"]]],
  ["escola", "Transporte escolar e TFD", [["Rotas escolares", "t70-rotas"], ["Alunos por rota", "t71-alunos"], ["Custo por rota", "t72-custo-rota"], ["Viagens TFD", "t73-tfd"]]],
  ["doc", "Fornecedores e contratos", "t99-fornecedores"],
  ["sim", "Prestação de contas (SIM)", "t80-fechamento"],
  ["rel", "Relatórios", [["Central de relatórios", "t90-central"], ["Relatório de abastecimento", "t91-relatorio"], ["Pacote de defesa", "t92-defesa"], ["Pedido LAI", "t93-lai"]]]];
const tema = new URLSearchParams(location.search).get("tema") || sessionStorage.tema || (/\/[pws]\d\d/.test(location.pathname) ? "claro" : "escuro");
sessionStorage.tema = tema;
document.documentElement.dataset.tema = tema;
const url = (t) => (t ? `${t}.html?tema=${tema}` : "#");

function item([icone, nome, destino, n], atual, i) {
  if (!Array.isArray(destino))
    return `<li><a class="it" href="${url(destino)}" ${destino === atual ? 'aria-current="page"' : ""}>${ic(icone)}<span>${nome}</span>${n ? `<em>${n}<span class="so-leitor"> pendentes</span></em>` : ""}</a><i class="balao" aria-hidden="true">${nome}</i></li>`;
  const aqui = destino.some((x) => x[1] && x[1] === atual);
  return `<li class="grupo"><button class="it${aqui ? " aqui" : ""}" aria-expanded="${aqui}" aria-controls="s${i}">${ic(icone)}<span>${nome}</span>${ic("baixo", "pq seta")}</button>
    <div class="sub" id="s${i}"><b aria-hidden="true">${nome}</b><ul>${destino.map((x) => `<li><a href="${url(x[1])}" ${x[1] && x[1] === atual ? 'aria-current="page"' : ""}>${x[0]}</a></li>`).join("")}</ul></div></li>`;
}
const botao = (icone, nome, extra = "", classe = "") =>
  `<li><button class="it ${classe}" ${extra}>${ic(icone)}<span>${nome}</span></button><i class="balao" aria-hidden="true">${nome}</i></li>`;

function montar(atual) {
  const logo = (n) => `../../marca/logo/frotta-${n}-negativo.svg`, escuro = tema === "escuro";
  document.body.classList.add("com-lado");
  document.body.insertAdjacentHTML("afterbegin", `
    <header class="topo"><button class="ib" id="ham" aria-label="Abrir menu" aria-expanded="false" aria-controls="lado">${ic("menu")}</button><img src="${logo("logo")}" alt="FROTTA"></header>
    <div class="veu" id="veu"></div>
    <aside class="lado" id="lado" aria-label="Barra lateral">
      <div class="cab-lado"><a class="marca-lado" href="${url("t04-inicio")}" aria-label="FROTTA, início"><img class="cheia" src="${logo("logo")}" alt=""><img class="selo" src="${logo("simbolo")}" alt=""></a></div>
      <div class="rola"><nav aria-label="Menu principal"><ul>${MENU.map((m, i) => item(m, atual, i)).join("")}</ul>
        <hr><ul>${botao("lupa", "Buscar")}</ul></nav>
      </div>
    </aside>
    <nav class="conta" id="conta" aria-label="Conta e avisos">
      ${[["t110-caixa", "doc", "Caixa de entrada", 2, "novos"], ["t05-alertas", "sino", "Avisos", 6, "abertos"], ["t113-suporte", "ajuda", "Suporte", 1, "resposta nova"]].map(([t, i, n, q, u]) => `<a class="aviso-b" href="${url(t)}" title="${n}" aria-label="${n}: ${q} ${u}"${atual === t ? ' aria-current="page"' : ""}>${ic(i)}<em aria-hidden="true">${q}</em></a>`).join("")}
      <button class="conta-b" id="conta-b" aria-haspopup="menu" aria-expanded="false" aria-controls="conta-m"><i aria-hidden="true">MA</i><span class="conta-n"><small>Gestão de frota</small> <strong>Marta Alves</strong></span>${ic("baixo", "seta")}</button>
      <div class="conta-m" id="conta-m" role="menu" hidden>
        <p><strong>Marta Alves</strong><small>Prefeitura de Serra Verde</small></p>
        <a class="it" role="menuitem" href="${url("t06-perfil")}"${atual === "t06-perfil" ? ' aria-current="page"' : ""}>${ic("condutor")}<span>Meu perfil</span></a>
        <a class="it" role="menuitem" href="${url("t07-treinamento")}"${atual === "t07-treinamento" ? ' aria-current="page"' : ""}>${ic("ajuda")}<span>Treinamento</span></a>
        <a class="it" role="menuitem" href="${url("t94-administracao")}"${atual === "t94-administracao" ? ' aria-current="page"' : ""}>${ic("engr")}<span>Administração</span></a>
        <a class="it" role="menuitem" href="${url("t113-suporte")}">${ic("ajuda")}<span>Ajuda e suporte</span></a>
        <button class="it" role="menuitem" id="tema">${ic(escuro ? "sol" : "lua")}<span>${escuro ? "Modo claro" : "Modo escuro"}</span></button>
        <hr>
        <a class="it sair" role="menuitem" href="${url("t01-login")}">${ic("sair")}<span>Sair</span></a>
      </div>
    </nav>`);
  porEnte();
  porTimbre();
  ligarMenu();
  ligarConta();
  ligarTema();
  listasProprias();
  document.querySelectorAll('main a[href^="t"]').forEach((a) => { if (!a.href.includes("tema=")) a.href += "?tema=" + tema; });
}
function ligarMenu() {
  const lado = document.getElementById("lado"), ham = document.getElementById("ham");
  lado.querySelectorAll(".grupo>button").forEach((b) => (b.onclick = () => b.setAttribute("aria-expanded", b.getAttribute("aria-expanded") !== "true")));
  const gaveta = (v) => { document.body.classList.toggle("gaveta", v); ham.setAttribute("aria-expanded", v); if (v) lado.querySelector("a").focus(); };
  ham.onclick = () => gaveta(true);
  document.getElementById("veu").onclick = () => gaveta(false);
  matchMedia("(max-width:960px)").onchange = () => gaveta(false);
  addEventListener("keydown", (e) => { if (e.key === "Escape" && document.body.classList.contains("gaveta")) { gaveta(false); ham.focus(); } });
}
function ligarConta() {
  const caixa = document.getElementById("conta"), b = document.getElementById("conta-b"), m = document.getElementById("conta-m"), topo = document.querySelector(".topo");
  const abre = (v) => { m.hidden = !v; b.setAttribute("aria-expanded", v); if (v) m.querySelector("button,a").focus(); };
  b.onclick = () => abre(m.hidden);
  addEventListener("pointerdown", (e) => { if (!m.hidden && !caixa.contains(e.target)) abre(false); });
  caixa.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !m.hidden) { e.stopPropagation(); abre(false); b.focus(); }
    if (e.key === "Tab" && !m.hidden && !caixa.contains(e.relatedTarget)) setTimeout(() => !caixa.contains(document.activeElement) && abre(false));
    if (["ArrowDown", "ArrowUp"].includes(e.key) && !m.hidden) {
      e.preventDefault(); const l = [...m.querySelectorAll("button,a")], i = l.indexOf(document.activeElement);
      l[(i + (e.key === "ArrowDown" ? 1 : -1) + l.length) % l.length].focus();
    }
  });
  // no celular a conta vai para a barra de cima
  const celular = matchMedia("(max-width:960px)"), poe = () => (celular.matches ? topo : document.body).append(caixa);
  celular.addEventListener("change", poe); poe();
}
function ligarTema() {
  document.getElementById("tema").onclick = () => { const q = new URLSearchParams(location.search); q.set("tema", tema === "escuro" ? "claro" : "escuro"); location.search = q; };
  document.querySelectorAll("[data-ic]").forEach((e) => e.insertAdjacentHTML("afterbegin", e.dataset.ic === "gota" ? gota : ic(e.dataset.ic, "p")));
}

// formulários: obrigatório e regra por id; a mensagem fica abaixo do campo
function confere(i, regras = {}) {
  const c = i.closest(".campo");
  if (!c) return true;
  let e = c.querySelector(".erro");
  if (!e) {
    c.insertAdjacentHTML("beforeend", `<span class="erro" id="e-${i.id}" role="alert"></span>`);
    e = c.lastElementChild;
    (i._b || i).setAttribute("aria-describedby", e.id);
  }
  const v = i.value.trim();
  const t = i.disabled || i.closest("[hidden]") ? "" : i.required && !v ? "Preencha este campo." : v && regras[i.dataset.regra || i.id] ? regras[i.dataset.regra || i.id](v) : "";
  c.classList.toggle("com-erro", !!t);
  e.textContent = t;
  const alvo = i._b || i;
  alvo.setAttribute("aria-invalid", !!t);
  return !t;
}
function valida(raiz, regras) {
  const ruins = [...raiz.querySelectorAll("input,select,textarea")].filter((i) => !confere(i, regras));
  ruins[0]?.focus();
  return !ruins.length;
}

const UNIDADES = ["Saúde, Hospital Municipal", "Saúde, Atenção Básica", "Educação, Ensino Fundamental", "Obras, Limpeza Urbana", "Administração, Gabinete", "Administração, Garagem Central"];
// códigos da tabela 992 do SIM
const FINALIDADES = [["1", "Transporte escolar"], ["2", "Transporte de pacientes"], ["3", "Transporte de servidores"], ["4", "Guarda municipal"], ["5", "Autarquia de trânsito"], ["6", "Trabalho pesado"], ["7", "Coleta de resíduos"], ["8", "Garagem (ocioso)"], ["9", "Pátio (sucata)"], ["0", "Outras"]];
const opcoes = (select, lista) => { select.add(new Option("Escolha", "")); lista.forEach((o) => select.add(Array.isArray(o) ? new Option(o[1], o[0]) : new Option(o))); };

// Listas e mês próprios: o menu nativo do navegador não segue o visual (claro e escuro).
// O select e o input originais ficam escondidos e continuam guardando o valor.
const fecharTodos = new Set();
addEventListener("pointerdown", (e) => fecharTodos.forEach((f) => f(e.target)));
addEventListener("resize", () => fecharTodos.forEach((f) => f()));
addEventListener("scroll", (e) => fecharTodos.forEach((f) => f(null, e.target)), true);
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

function envolver(campo, tipo) {
  const w = document.createElement("div");
  w.className = "sel";
  campo.before(w);
  w.append(campo);
  const b = document.createElement("button");
  b.type = "button";
  b.className = "sel-btn";
  b.setAttribute("aria-haspopup", tipo);
  b.setAttribute("aria-expanded", "false");
  b.innerHTML = `<span class="sel-v" id="v-${campo.id}"></span>${ic("baixo", "pq seta")}`;
  w.append(b);
  const rot = document.querySelector(`label[for="${campo.id}"]`);
  if (rot) {
    rot.id = rot.id || `r-${campo.id}`;
    b.setAttribute("aria-labelledby", `${rot.id} v-${campo.id}`);
    rot.addEventListener("click", (e) => { e.preventDefault(); b.focus(); });  } else if (campo.getAttribute("aria-label")) b.setAttribute("aria-label", campo.getAttribute("aria-label"));
  const d = campo.getAttribute("aria-describedby");
  if (d) { b.setAttribute("aria-describedby", d); campo.removeAttribute("aria-describedby"); }
  campo.tabIndex = -1;
  campo.setAttribute("aria-hidden", "true");
  campo._b = b;
  campo.focus = (o) => b.focus(o);
  return { w, b, v: b.firstChild };
}
function posicionar(b, lista, alto = 280) {
  const r = b.getBoundingClientRect(), abaixo = innerHeight - r.bottom - 12, acima = r.top - 12, sobe = abaixo < 160 && acima > abaixo;
  lista.style.minWidth = r.width + "px";
  lista.style.left = Math.max(8, Math.min(r.left, innerWidth - lista.offsetWidth - 8)) + "px";
  lista.style.maxHeight = Math.min(alto, sobe ? acima : abaixo) + "px";
  lista.style.top = sobe ? "auto" : r.bottom + 4 + "px";
  lista.style.bottom = sobe ? innerHeight - r.top + 4 + "px" : "auto";
}
function dispararMudanca(campo) {
  campo.dispatchEvent(new Event("input", { bubbles: true }));
  campo.dispatchEvent(new Event("change", { bubbles: true }));
}
function ligarFechar(w, b, lista, fechar) {
  fecharTodos.add((alvo, rolou) => { if (!lista.hidden && !(alvo && w.contains(alvo)) && !(rolou && lista.contains(rolou))) fechar(); });
}

function selecionar(sel) {
  if (sel.multiple || sel.closest(".sel")) return;
  const { w, b, v } = envolver(sel, "listbox");
  b.setAttribute("role", "combobox");
  const lista = document.createElement("ul");
  lista.className = "sel-lista";
  lista.id = "l-" + sel.id;
  lista.setAttribute("role", "listbox");
  lista.hidden = true;
  w.append(lista);
  b.setAttribute("aria-controls", lista.id);
  let ativo = 0;
  const pinta = () => { v.textContent = sel.selectedOptions[0]?.textContent || ""; v.classList.toggle("sel-vazio", !sel.value); b.disabled = sel.disabled; };
  const marca = (i, rolar = true) => {
    const itens = [...lista.children];
    itens[ativo]?.classList.remove("ativo");
    ativo = i;
    itens[i]?.classList.add("ativo");
    b.setAttribute("aria-activedescendant", itens[i]?.id || "");
    if (rolar) itens[i]?.scrollIntoView({ block: "nearest" });
  };
  const fechar = () => { lista.hidden = true; b.setAttribute("aria-expanded", "false"); b.removeAttribute("aria-activedescendant"); };
  const escolher = (i) => {
    if (sel.options[i]?.disabled) return;
    sel.selectedIndex = i; pinta(); fechar(); b.focus(); dispararMudanca(sel);
  };
  const abrir = () => {
    lista.innerHTML = [...sel.options].map((o, i) => `<li role="option" id="${lista.id}-${i}" data-i="${i}" aria-selected="${o.selected}"${o.disabled ? ' aria-disabled="true"' : ""}><span>${o.textContent}</span>${o.selected ? ic("certo", "pq") : ""}</li>`).join("");
    lista.hidden = false;
    b.setAttribute("aria-expanded", "true");
    posicionar(b, lista);
    marca(Math.max(0, sel.selectedIndex));
  };
  const livre = (passo) => { let i = ativo; do i += passo; while (sel.options[i]?.disabled); return sel.options[i] ? i : ativo; };
  b.onclick = () => (lista.hidden ? abrir() : fechar());
  lista.onclick = (e) => { const li = e.target.closest("li"); if (li) escolher(+li.dataset.i); };
  lista.onpointermove = (e) => { const li = e.target.closest("li"); if (li && +li.dataset.i !== ativo) marca(+li.dataset.i, false); };
  b.onkeydown = (e) => {
    const aberta = !lista.hidden;
    if (e.key === "Escape" && aberta) { e.preventDefault(); e.stopPropagation(); fechar(); }
    else if (e.key === "Tab") fechar();
    else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
      e.preventDefault();
      if (!aberta) abrir();
      else marca(e.key === "Home" ? livre(-ativo - 1) : e.key === "End" ? livre(sel.options.length - ativo) : livre(e.key === "ArrowDown" ? 1 : -1));
    } else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); aberta ? escolher(ativo) : abrir(); }
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      const ops = [...sel.options], i = ops.findIndex((o, j) => j > (aberta ? ativo : sel.selectedIndex) && !o.disabled && o.textContent.toLowerCase().startsWith(e.key.toLowerCase()));
      if (i >= 0) aberta ? marca(i) : escolher(i);
    }
  };
  ligarFechar(w, b, lista, fechar);
  const d = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
  Object.defineProperty(sel, "value", { get() { return d.get.call(this); }, set(x) { d.set.call(this, x); pinta(); }, configurable: true });
  sel.addEventListener("change", pinta);
  sel.form?.addEventListener("reset", () => setTimeout(pinta));
  new MutationObserver(pinta).observe(sel, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled"] });
  pinta();
}

function escolherMes(inp) {
  if (inp.closest(".sel")) return;
  const { w, b, v } = envolver(inp, "dialog");
  const pop = document.createElement("div");
  pop.className = "sel-lista sel-mes";
  pop.setAttribute("role", "dialog");
  pop.setAttribute("aria-label", "Escolher mês");
  pop.hidden = true;
  w.append(pop);
  let ano = 0;
  const pinta = () => { const [a, m] = inp.value.split("-"); v.textContent = m ? `${MESES[+m - 1]} de ${a}` : "Escolha o mês"; v.classList.toggle("sel-vazio", !m); };
  const fechar = () => { pop.hidden = true; b.setAttribute("aria-expanded", "false"); };
  const desenha = () => {
    const sel = inp.value;
    pop.innerHTML = `<div class="sel-ano"><button type="button" class="ib" data-a="-1" aria-label="Ano anterior">${ic("esq")}</button><b>${ano}</b><button type="button" class="ib" data-a="1" aria-label="Próximo ano">${ic("dir")}</button></div><div class="sel-meses">${MESES.map((m, i) => { const val = `${ano}-${String(i + 1).padStart(2, "0")}`; return `<button type="button" data-v="${val}" aria-pressed="${val === sel}" aria-label="${m} de ${ano}">${m.slice(0, 3)}</button>`; }).join("")}</div>`;
  };
  b.onclick = () => {
    if (!pop.hidden) { fechar(); return; }
    ano = +(inp.value.slice(0, 4) || new Date().getFullYear());
    desenha(); pop.hidden = false; b.setAttribute("aria-expanded", "true"); posicionar(b, pop, 320);
    (pop.querySelector("[aria-pressed=true]") || pop.querySelector("[data-v]")).focus();
  };
  pop.onclick = (e) => {
    const a = e.target.closest("[data-a]"), m = e.target.closest("[data-v]");
    if (a) { ano += +a.dataset.a; desenha(); pop.querySelector(`[data-a="${a.dataset.a}"]`).focus(); }
    if (m) { inp.value = m.dataset.v; pinta(); fechar(); b.focus(); dispararMudanca(inp); }
  };
  pop.onkeydown = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); fechar(); b.focus(); } };
  ligarFechar(w, b, pop, fechar);
  const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  Object.defineProperty(inp, "value", { get() { return d.get.call(this); }, set(x) { d.set.call(this, x); pinta(); }, configurable: true });
  pinta();
}
function listasProprias() {
  document.querySelectorAll("select").forEach(selecionar);
  document.querySelectorAll('input[type="month"]').forEach(escolherMes);
  document.querySelectorAll('input[type="date"]').forEach(escolherData);
}

function escolherData(inp) {
  if (inp.closest(".sel")) return;
  const { w, b, v } = envolver(inp, "dialog");
  const pop = document.createElement("div");
  pop.className = "sel-lista sel-data";
  pop.setAttribute("role", "dialog");
  pop.setAttribute("aria-label", "Escolher data");
  pop.hidden = true;
  w.append(pop);
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const data = (s) => { const [a, m, d] = s.split("-"); return new Date(+a, m - 1, +d); };
  const fora = (s) => (inp.min && s < inp.min) || (inp.max && s > inp.max);
  let mostra = new Date();
  const pinta = () => { v.textContent = inp.value ? inp.value.split("-").reverse().join("/") : "dd/mm/aaaa"; v.classList.toggle("sel-vazio", !inp.value); };
  const fechar = () => { pop.hidden = true; b.setAttribute("aria-expanded", "false"); };
  const desenha = (foco) => {
    const a = mostra.getFullYear(), m = mostra.getMonth(), ini = new Date(a, m, 1).getDay(), n = new Date(a, m + 1, 0).getDate(), hj = iso(new Date());
    if (!foco || foco.slice(0, 7) !== iso(mostra).slice(0, 7)) foco = iso(new Date(a, m, 1));
    const dias = Array.from({ length: n }, (_, i) => { const s = iso(new Date(a, m, i + 1)); return `<button type="button" data-v="${s}" tabindex="${s === foco ? 0 : -1}" aria-pressed="${s === inp.value}"${s === hj ? " data-hoje" : ""}${fora(s) ? " disabled" : ""} aria-label="${i + 1} de ${MESES[m]} de ${a}">${i + 1}</button>`; });
    pop.innerHTML = `<div class="sel-ano"><button type="button" class="ib" data-m="-1" aria-label="Mês anterior">${ic("esq")}</button><b>${MESES[m]} de ${a}</b><button type="button" class="ib" data-m="1" aria-label="Próximo mês">${ic("dir")}</button></div>
      <div class="sel-sem" aria-hidden="true">${["D", "S", "T", "Q", "Q", "S", "S"].map((x) => `<span>${x}</span>`).join("")}</div>
      <div class="sel-dias">${'<i></i>'.repeat(ini)}${dias.join("")}</div>
      <div class="sel-rod"><button type="button" class="bt min" data-hoje-b${fora(hj) ? " disabled" : ""}>Hoje</button>${inp.required ? "" : '<button type="button" class="bt min" data-limpa>Limpar</button>'}</div>`;
  };
  const foca = (s) => pop.querySelector(`[data-v="${s}"]:not([disabled])`)?.focus();
  b.onclick = () => {
    if (!pop.hidden) { fechar(); return; }
    mostra = inp.value ? data(inp.value) : new Date();
    desenha(inp.value || iso(new Date()));
    pop.hidden = false; b.setAttribute("aria-expanded", "true"); posicionar(b, pop, 400);
    (pop.querySelector("[tabindex='0']:not([disabled])") || pop.querySelector("[data-v]:not([disabled])"))?.focus();
  };
  const escolher = (s) => { inp.value = s; fechar(); b.focus(); dispararMudanca(inp); };
  pop.onclick = (e) => {
    const m = e.target.closest("[data-m]"), d = e.target.closest("[data-v]");
    if (m) { mostra = new Date(mostra.getFullYear(), mostra.getMonth() + +m.dataset.m, 1); desenha(); pop.querySelector(`[data-m="${m.dataset.m}"]`).focus(); }
    if (d) escolher(d.dataset.v);
    if (e.target.closest("[data-hoje-b]")) escolher(iso(new Date()));
    if (e.target.closest("[data-limpa]")) escolher("");
  };
  pop.onkeydown = (e) => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); fechar(); b.focus(); return; }
    const d = e.target.closest("[data-v]"), passo = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [0, -7], ArrowDown: [0, 7], PageUp: [-1, 0], PageDown: [1, 0] }[e.key];
    if (!d || !passo) return;
    e.preventDefault();
    const o = data(d.dataset.v), alvo = iso(new Date(o.getFullYear(), o.getMonth() + passo[0], o.getDate() + passo[1]));
    if (fora(alvo)) return;
    if (alvo.slice(0, 7) !== d.dataset.v.slice(0, 7)) { mostra = data(alvo); desenha(alvo); }
    foca(alvo);
  };
  ligarFechar(w, b, pop, fechar);
  const dsc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  Object.defineProperty(inp, "value", { get() { return dsc.get.call(this); }, set(x) { dsc.set.call(this, x); pinta(); }, configurable: true });
  inp.form?.addEventListener("reset", () => setTimeout(pinta));
  pinta();
}

// Ajudas e dados fictícios comuns aos quadros (Prefeitura de Serra Verde)
const FR = {
  E: (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])),
  BR: (d) => d.split("-").reverse().join("/"),
  HJ: "2026-12-09",
  dif: (d) => Math.round((new Date(d) - new Date("2026-12-09")) / 864e5),
  ST: (c, i, t) => `<span class="st ${c}">${ic(i, "p")}${t}</span>`,
  HORAS: Array.from({ length: 29 }, (_, i) => `${String(6 + (i >> 1)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`),
  // placa, modelo, secretaria, lugares, combustível, tanque (L)
  VEIC: [["OSB4C21", "Fiat Ducato ambulância", "Saúde", 6, "Diesel", 90], ["PNK2D07", "Mercedes-Benz Atego 1719", "Obras", 3, "Diesel", 200], ["NQV7H18", "VW 15.190 ônibus escolar", "Educação", 44, "Diesel", 275], ["HXA9F55", "Mitsubishi L200 Triton", "Agricultura", 5, "Diesel", 75], ["RIE5A80", "Chevrolet Onix", "Assistência Social", 4, "Gasolina", 44], ["POT3B64", "Renault Kwid", "Administração", 4, "Gasolina", 38], ["OCL1J09", "Fiat Uno Mille", "Garagem central", 4, "Gasolina", 48], ["SAM8E33", "Honda Bros 160", "Guarda Municipal", 1, "Gasolina", 12]],
  // id, nome, matrícula, secretaria, vínculo, categoria, validade da CNH, cursos, CPF, CNH
  COND: [["1", "Carlos Mota", "10231", "Obras", "Efetivo", "D", "2027-03-04", ["coletivo"], "11122233396", "04512398765"], ["2", "José Ribeiro", "10388", "Saúde", "Efetivo", "D", "2028-06-10", ["coletivo", "ambulancia"], "22233344405", "05623409876"], ["3", "Antônia Sousa", "10412", "Educação", "Comissionado", "D", "2027-09-22", ["coletivo", "escolar"], "33344455514", "06734510987"], ["4", "Francisco Lima", "10120", "Obras", "Efetivo", "E", "2029-01-15", ["coletivo"], "44455566623", "07845621098"], ["5", "Marcos Pinheiro", "10507", "Agricultura", "Terceirizado", "B", "2027-02-18", [], "55566677732", "08956732109"], ["6", "Luzia Freitas", "10533", "Assistência Social", "Efetivo", "B", "2028-02-02", [], "66677788841", "09067843210"], ["7", "Pedro Alves", "10290", "Administração", "Efetivo", "B", "2026-11-20", [], "77788899950", "10178954321"], ["8", "Rita Gomes", "10611", "Guarda Municipal", "Efetivo", "AB", "2027-11-30", [], "88899900069", "11289065432"]],
};

// QR Code de mentira (só para o quadro): sempre o mesmo desenho para o mesmo texto
FR.qr = (s, n = 25, px = 6) => {
  let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const r = () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) / 4294967296);
  const cantos = [[0, 0], [n - 7, 0], [0, n - 7]]; let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const c = cantos.find(([a, b]) => x >= a && x < a + 7 && y >= b && y < b + 7);
    const on = c ? (() => { const lx = x - c[0], ly = y - c[1]; return lx % 6 === 0 || ly % 6 === 0 || (lx > 1 && lx < 5 && ly > 1 && ly < 5); })() : r() > 0.52;
    if (on) d += `M${x + 2} ${y + 2}h1v1h-1z`;
  }
  return `<svg viewBox="0 0 ${n + 4} ${n + 4}" width="${(n + 4) * px}" height="${(n + 4) * px}" role="img" aria-label="QR Code ${s}"><rect width="${n + 4}" height="${n + 4}" fill="#fff" rx="1"/><path d="${d}" fill="#001B2B"/></svg>`;
};

FR.TANQ = [["Diesel S10", 15000, 6420, 3000], ["Gasolina comum", 5000, 880, 1000]]; // nome, capacidade, saldo, mínimo (litros)
FR.PESSOAS = ["Marta Alves", "Paulo Nunes", "Raimundo Lopes", "Cláudia Rocha", "Helena Barros", "Secretaria de Saúde", "Secretaria de Educação", "Secretaria de Obras"];

// Moldura dos portais. "área · quem": a área decide o cabeçalho.
// Portal do fornecedor e transparência são da entidade (brasão); site e equipe são da FROTTA.
function portal(titulo, links = []) {
  const [area, quem = ""] = titulo.split(" · "), t = FR.timbre(), nosso = area === "FROTTA" || area === "Equipe FROTTA";
  const forn = area.startsWith("Portal d"), sair = forn ? "p01-entrar" : area === "Equipe FROTTA" ? "e01-entrar" : "";
  document.body.classList.add("portal");
  const marca = nosso
    ? `<img class="logo claro-logo" src="../../marca/logo/frotta-logo.svg" alt="FROTTA"><img class="logo escuro-logo" src="../../marca/logo/frotta-logo-negativo.svg" alt="FROTTA"><span class="pnome"><small>${area === "FROTTA" ? "Ferramenta gratuita" : "Área da equipe"}</small></span>`
    : `<img class="br" src="${FR.E(t.brasao)}" alt="Brasão"><span class="pnome"><b>${FR.E(t.nome)}</b><small>${forn ? area : "Transparência da frota"}</small></span>`;
  document.body.insertAdjacentHTML("afterbegin", `<header class="ptopo"><div class="pl">${marca}</div>
    <div class="pdir">${sair ? `<span class="pquem">${FR.E(quem)}</span><a href="${url(sair)}">Sair</a>` : ""}<button type="button" class="ib" id="tema" aria-label="Trocar tema">${ic(tema === "escuro" ? "sol" : "lua")}</button></div>
    <nav aria-label="Portal">${links.map((l) => `<a href="${url(l[1])}"${l[2] ? ' aria-current="page"' : ""}>${l[0]}</a>`).join("")}</nav></header>`);
  if (!nosso) document.body.insertAdjacentHTML("beforeend", `<footer class="prod">${FR.rodape(t)}<p>Sistema de gestão de frota FROTTA</p></footer>`);
  ligarTema();
  listasProprias();
}
// Portal da Transparência: toda entidade tem; o prefeito liga ou desliga no painel (T08)
const PORTAL_BASE = { on: true, hist: [["02/02/2026 09:10", "Ligado por José Ribeiro, Prefeito. Motivo: publicar a frota na internet."]] };
const portalLe = () => { try { return JSON.parse(localStorage.getItem("frottaPortal")) || structuredClone(PORTAL_BASE); } catch { return structuredClone(PORTAL_BASE); } };
// Portal da Transparência: menu e barra de dados abertos (Lei 12.527, art. 8º, § 3º)
function transparencia(atual) {
  const fora = !portalLe().on;
  portal("Transparência", [["Veículos e fornecedores","w01-frota"],["Gastos","w02-gastos"],["Contratos","w05-contratos"],["Pedir informação e ajuda","w06-informacao"],["Conferir assinatura","w04-conferir"]].filter((l) => !fora || l[1] === "w04-conferir").map((l) => [l[0], l[1], l[1] === atual ? 1 : 0]));
  const m = document.querySelector("main");
  // fora do ar: só a conferência de assinatura continua
  if (fora && atual !== "w04-conferir") {
    document.body.classList.add("sem-portal");
    m.insertAdjacentHTML("beforeend", `<section class="painel fora"><div class="corpo"><h1>Portal fora do ar</h1><p>A prefeitura não está publicando a frota nesta página. Para pedir uma informação, procure a ouvidoria da prefeitura.</p><p style="margin-top:14px"><a href="${url("w04-conferir")}">Conferir a assinatura de um documento</a></p></div></section>`);
    return;
  }
  m.insertAdjacentHTML("beforeend", `<section class="dados" aria-label="Dados abertos"><div><b>Dados atualizados em 09/12/2026 às 23:00</b><span>Responsável: Setor de Transportes. Atualização diária.</span></div><div class="acoes">${["CSV", "ODS", "JSON", "PDF"].map((x) => `<button type="button" class="bt min" data-baixar="${x}">Baixar ${x}</button>`).join("")}</div><p role="status" class="peq"></p></section>`);
  m.querySelector(".dados").addEventListener("click", (e) => { const b = e.target.closest("[data-baixar]"); if (b) m.querySelector(".dados p").textContent = `Arquivo ${b.dataset.baixar} baixado (simulado).`; });
}

// Código de acesso: 3 letras da entidade e 4 números sorteados (ex.: SVE-4821). É o que se digita para entrar.
const codigoOk = (v) => /^[A-Z]{3}-\d{4}$/.test(v) ? "" : "O código tem 3 letras e 4 números, como SVE-4821.";
function mascaraCodigo(inp) {
  inp.addEventListener("input", () => { const v = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, ""), l = v.match(/^[A-Z]{0,3}/)[0], n = l.length === 3 ? v.slice(3).replace(/\D/g, "").slice(0, 4) : ""; inp.value = n ? l + "-" + n : l; });
}
function novoCodigo(sigla, usados = []) { let c; do c = sigla + "-" + String(1000 + Math.floor(Math.random() * 9000)); while (usados.includes(c)); return c; }

// Posto no app: quem entrou e o que já foi abastecido (no quadro, fica no navegador)
const postoPapel = () => sessionStorage.frottaPosto === "frentista" ? "frentista" : "gerente";
const postoQuem = () => postoPapel() === "gerente" ? ["Sérgio Melo", "SVE-9014"] : ["Lia Costa", "SVE-9027"];
// data, hora, requisição, placa, combustível, litros, preço, hodômetro, frentista
const POSTO_BASE = [["2026-12-11", "07:42", "REQ-2026-0151", "NQV7H18", "Diesel S10", 120, 6.59, 188020, "Lia Costa"], ["2026-12-10", "16:05", "REQ-2026-0150", "PNK2D07", "Diesel S10", 150, 6.59, 212480, "Lia Costa"], ["2026-12-08", "09:18", "REQ-2026-0149", "OSB4C21", "Diesel S10", 62, 6.59, 148220, "Davi Nunes"], ["2026-12-03", "11:30", "REQ-2026-0147", "HXA9F55", "Diesel S10", 50, 6.59, 96120, "Davi Nunes"]];
const postoLe = () => { try { return JSON.parse(localStorage.getItem("frottaPosto")) || POSTO_BASE.slice(); } catch { return POSTO_BASE.slice(); } };
function postoComprovante(a) {
  verDoc("comprovante-" + a[2] + ".pdf", { titulo: "Comprovante de abastecimento", sub: a[2] + ", Posto Serra Verde", secoes: [["Abastecimento", [["Data e hora", FR.BR(a[0]) + " às " + a[1]], ["Veículo", a[3]], ["Combustível", a[4]], ["Litros", String(a[5]).replace(".", ",") + " L"], ["Preço do contrato 014/2026", reais(a[6]) + " por litro"], ["Total", reais(a[5] * a[6])], ["Hodômetro", a[7].toLocaleString("pt-BR") + " km"]]], ["Quem confirmou", [["Frentista", a[8]]]]] });
}

// Moldura do app do motorista: celular em coluna, barra de baixo
function app(titulo, aba = "", voltar = "") {
  document.body.classList.add("app");
  // o login decide o que aparece: motorista, ou posto (frentista e gerente)
  const T = !aba.startsWith("posto-") ? [["hoje", "Hoje", "m02-hoje", "inicio"], ["abastecer", "Abastecer", "m06-abastecer", "bomba"], ["pend", "Envios", "m08-envios", "doc"], ["eu", "Eu", "m09-cadastro", "condutor"]]
    : [["posto-ler", "Ler QR", "m11-posto-ler", "bomba"], ["posto-lista", "Abastecidos", "m12-posto-abastecidos", "doc"], ...(postoPapel() === "gerente" ? [["posto-notas", "Notas", "m13-posto-notas", "rel"]] : []), ["posto-conta", postoPapel() === "gerente" ? "Posto" : "Eu", "m14-posto-conta", "condutor"]];
  document.body.insertAdjacentHTML("afterbegin", `<header class="atopo">${voltar ? `<a class="ib" href="${url(voltar)}" aria-label="Voltar">${ic("esq")}</a>` : ""}<img class="br" src="${FR.timbre().brasao}" alt="Brasão"><h1>${titulo}</h1><span class="sinal" id="sinal">${ic("certo", "p")}Com internet</span></header>`);
  document.body.insertAdjacentHTML("beforeend", `<nav class="abaixo" aria-label="App">${T.map((t) => `<a href="${url(t[2])}"${t[0] === aba ? ' aria-current="page"' : ""}>${ic(t[3])}<span>${t[1]}</span></a>`).join("")}</nav>`);
  listasProprias();
}

// ---- Peças comuns de pedido, itens e documento ----
const paraNumero = (v) => +String(v).replace(/\./g, "").replace(",", ".");
const reais = (v) => "R$ " + v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
FR.EU = { nome: "Marta Alves", mat: "10045", cargo: "Chefe de transporte", tel: "(88) 99812-4477" };

// "Quem pede": entra no começo de todo pedido, já preenchido pelo login
function solicitante(form) {
  const u = FR.EU;
  form.insertAdjacentHTML("afterbegin", `<fieldset><legend>Quem pede</legend><div class="grade">
    <dl class="dd s12"><dt>Servidor</dt><dd>${u.nome}, matrícula ${u.mat}</dd><dt>Cargo</dt><dd>${u.cargo}</dd><dt>Data do pedido</dt><dd>${FR.BR(FR.HJ)}</dd></dl>
    <div class="campo s8"><label for="q-sec">Secretaria e setor</label><select id="q-sec" required>${UNIDADES.map((x) => `<option${x.includes("Garagem") ? " selected" : ""}>${x}</option>`).join("")}</select></div>
    <div class="campo s4"><label for="q-tel">Telefone para contato</label><input id="q-tel" required value="${u.tel}"></div></div></fieldset>`);
}
// caminho do pedido: [[etapa, quem]], feitas = quantas já passaram
const fluxo = (passos, feitas = 0) => `<ol class="fluxo">${passos.map(([e, q], i) => `<li class="${i < feitas ? "feito" : i === feitas ? "vez" : ""}"><b>${e}</b><span>${q}</span><span class="so-leitor">${i < feitas ? "feito" : i === feitas ? "etapa atual" : "depois"}</span></li>`).join("")}</ol>`;

// lista de itens com quantidade, valor e total; some REGRAS_ITENS às regras do formulário
const REGRAS_ITENS = { iqtd: (v) => (/^\d+$/.test(v) && +v > 0 ? "" : "Maior que zero."), ival: (v) => (/^[\d.]+(,\d{1,2})?$/.test(v) && paraNumero(v) > 0 ? "" : "Ex.: 1650,00.") };
function listaItens(el, rotulo = "Item e especificação") {
  let n = 0;
  el.innerHTML = `<div class="itens"></div><div class="itens-rod"><button type="button" class="bt min" data-mais>Adicionar item</button><span class="total" role="status"></span></div>`;
  const caixa = el.firstChild;
  const linhas = () => [...caixa.children].map((l) => { const [d, q, v] = l.querySelectorAll("input"); return [d.value.trim(), +q.value || 0, paraNumero(v.value) || 0]; });
  const total = () => linhas().reduce((t, [, q, v]) => t + q * v, 0);
  const conta = () => { el.querySelector(".total").textContent = "Total: " + reais(total()); caixa.querySelectorAll("[data-tira]").forEach((b) => (b.hidden = caixa.children.length < 2)); };
  const mais = () => {
    n++;
    caixa.insertAdjacentHTML("beforeend", `<div class="grade item-l"><div class="campo s6"><label for="${el.id}-d${n}">${rotulo}</label><input id="${el.id}-d${n}" maxlength="80" required></div>
      <div class="campo s2"><label for="${el.id}-q${n}">Quantidade</label><input id="${el.id}-q${n}" data-regra="iqtd" inputmode="numeric" required></div>
      <div class="campo s4"><label for="${el.id}-v${n}">Valor unitário (R$)</label><input id="${el.id}-v${n}" data-regra="ival" inputmode="decimal" required></div>
      <button type="button" class="ib" data-tira aria-label="Remover item ${n}">${ic("x")}</button></div>`);
    conta();
  };
  el.querySelector("[data-mais]").onclick = () => { mais(); caixa.lastElementChild.querySelector("input").focus(); };
  caixa.onclick = (e) => { const b = e.target.closest("[data-tira]"); if (b) { b.closest(".item-l").remove(); conta(); } };
  caixa.addEventListener("input", conta);
  const limpa = () => { caixa.innerHTML = ""; mais(); };
  mais();
  return { linhas, total, limpa };
}

// Documento (o "PDF" do quadro). d = {titulo, sub, secoes:[[nome, [[campo, valor]]]], cab, linhas, total, texto, hist:[[quando, o quê]], assinaturas:[]}
function verDoc(arquivo, d) {
  const E = FR.E;
  let v = document.getElementById("vd");
  if (!v) { document.body.insertAdjacentHTML("beforeend", `<dialog id="vd" class="visor" aria-labelledby="vdt"></dialog>`); v = document.getElementById("vd"); }
  v.innerHTML = `<h2 id="vdt">${E(arquivo)}</h2><div class="corpo"><article class="folha">${d.empresa ? `<div class="tb esq"><div><b>${E(d.empresa[0])}</b><span>CNPJ ${E(d.empresa[1])}</span><span>Documento da empresa, enviado pelo portal</span></div></div>` : FR.cabecalho()}<h3>${E(d.titulo)}</h3><p class="m">${E(d.sub || "")}</p>
    ${(d.secoes || []).map(([n, l]) => `<h4>${E(n)}</h4><dl class="dd">${l.map(([k, x]) => `<dt>${E(k)}</dt><dd>${E(x)}</dd>`).join("")}</dl>`).join("")}
    ${d.linhas ? `<table><thead><tr>${d.cab.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${d.linhas.map((l) => `<tr>${l.map((x) => `<td>${E(x)}</td>`).join("")}</tr>`).join("")}</tbody></table>` : ""}
    ${d.total ? `<p class="tot">Total: ${d.total}</p>` : ""}${d.texto ? `<p>${E(d.texto)}</p>` : ""}
    ${d.hist ? `<h4>Histórico</h4><dl class="dd">${d.hist.map(([q, o]) => `<dt>${E(q)}</dt><dd>${E(o)}</dd>`).join("")}</dl>` : ""}
    ${d.assinaturas ? `<h4>Assinaturas</h4>${d.assinaturas.map((a) => `<p class="ass">${E(a)}</p>`).join("")}` : ""}
    ${d.empresa ? "" : `<p class="local">${FR.local()}</p>`}
    <p class="m">Código de conferência ${E(codigoDoc(arquivo))}. Cada abertura fica na trilha de auditoria.</p>${d.empresa ? "" : FR.rodape()}</article></div>
    <div class="rod"><span class="peq fraco" id="vdm" role="status"></span><button type="button" class="bt" data-x>Fechar</button><button type="button" class="bt" data-imp>Imprimir</button><button type="button" class="bt pri" data-baixa>Baixar PDF</button></div>`;
  v.querySelector("[data-x]").onclick = () => v.close();
  v.querySelector("[data-imp]").onclick = () => print();
  v.querySelector("[data-baixa]").onclick = () => (v.querySelector("#vdm").textContent = "Arquivo baixado (simulado).");
  v.showModal();
}
// código de mentira, sempre igual para o mesmo arquivo
const codigoDoc = (t) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(16).toUpperCase().padStart(8, "0").replace(/(....)/, "$1-"); };
// nomes dos arquivos escolhidos num campo de arquivo
const nomesArquivos = (inp) => [...inp.files].map((f) => f.name);

// ---- Papel timbrado e brasão da entidade (configurados em T95) ----
FR.TIMBRE = { nome: "Prefeitura Municipal de Serra Verde", sec: "Secretaria de Administração · Setor de Transportes", cnpj: "07.123.456/0001-00", mun: "Serra Verde",
  rodape: "Praça da Matriz, 100, Centro, Serra Verde/CE, CEP 62000-000\n(88) 3500-1200 · gabinete@serraverde.ce.gov.br", mod: "centro", brasao: "brasao.svg", img: "", imgr: "" };
FR.timbre = () => { try { return { ...FR.TIMBRE, ...JSON.parse(localStorage.getItem("frottaTimbre") || "{}") }; } catch { return FR.TIMBRE; } };
FR.cabecalho = (t = FR.timbre()) => t.mod === "imagem" && t.img ? `<img class="tb-img" src="${FR.E(t.img)}" alt="${FR.E(t.nome)}">`
  : `<div class="tb ${t.mod === "esq" ? "esq" : ""}"><img src="${FR.E(t.brasao)}" alt="Brasão"><div><b>${FR.E(t.nome)}</b><span>${FR.E(t.sec)}</span><span>CNPJ ${FR.E(t.cnpj)}</span></div></div>`;
FR.rodape = (t = FR.timbre()) => t.mod === "imagem" && t.imgr ? `<img class="tb-img" src="${FR.E(t.imgr)}" alt="Rodapé do timbrado">` : `<p class="tb-rod">${FR.E(t.rodape).replace(/\n/g, "<br>")}</p>`;
FR.local = (t = FR.timbre()) => { const [a, m, d] = FR.HJ.split("-"); return `${FR.E(t.mun)}/CE, ${+d} de ${MESES[m - 1]} de ${a}.`; };

// brasão no alto da página; no celular vai para a barra de cima
function porEnte() {
  const t = FR.timbre(), main = document.querySelector("main"), topo = document.querySelector(".topo"), celular = matchMedia("(max-width:960px)");
  const e = document.createElement("div");
  e.className = "ente";
  e.innerHTML = `<img src="${FR.E(t.brasao)}" alt="Brasão"><span>${FR.E(t.nome)}</span>`;
  const poe = () => (celular.matches ? topo.querySelector("img").before(e) : main.prepend(e));
  celular.addEventListener("change", poe);
  poe();
}
// ao imprimir qualquer tela, sai no papel timbrado
function porTimbre() {
  const main = document.querySelector("main");
  main.insertAdjacentHTML("afterbegin", `<div class="so-imp">${FR.cabecalho()}</div>`);
  main.insertAdjacentHTML("beforeend", `<div class="so-imp">${FR.rodape()}</div>`);
}
