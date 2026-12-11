// Suporte ao vivo (E04 e T113). No quadro, as duas telas conversam pelo armazenamento do navegador:
// abra cada uma numa aba. No sistema de verdade será o Supabase Realtime.
const CHAT_BASE = [
  { id: "SUP-0044", cliente: "serra-verde", entidade: "Prefeitura de Serra Verde", quem: "Marta Alves", assunto: "Arquivo .VCL recusado pelo SIM", area: "Envio ao SIM", prio: "Alta", sit: "Aberto", resp: "Rafael Lima", aberto: "11/12/2026 08:20", acesso: "",
    msgs: [{ de: "cliente", nome: "Marta Alves", hora: "08:20", texto: "A tabela 994 voltou com erro no campo 12. O prazo é dia 30.", anexo: "erro-tabela-994.png" }, { de: "equipe", nome: "Rafael Lima", hora: "08:31", texto: "Bom dia, Marta. Vi o print. Pode me mandar o arquivo gerado?" }] },
  { id: "SUP-0043", cliente: "lagoa-nova", entidade: "Prefeitura de Lagoa Nova", quem: "João Freire", assunto: "Importar a lista de veículos", area: "Implantação", prio: "Normal", sit: "Aberto", resp: "Sem responsável", aberto: "10/12/2026 15:02", acesso: "",
    msgs: [{ de: "cliente", nome: "João Freire", hora: "15:02", texto: "Temos a frota numa planilha. Como importamos?", anexo: "frota-lagoa-nova.xlsx" }] },
  { id: "SUP-0041", cliente: "serra-verde", entidade: "Prefeitura de Serra Verde", quem: "Ana Dias", assunto: "Novo usuário não recebeu o convite", area: "Acesso", prio: "Normal", sit: "Encerrado", resp: "Rafael Lima", aberto: "12/11/2026 10:10", acesso: "",
    msgs: [{ de: "cliente", nome: "Ana Dias", hora: "10:10", texto: "O convite não chegou." }, { de: "equipe", nome: "Rafael Lima", hora: "10:22", texto: "Reenviei. Estava na caixa de spam." }, { de: "sistema", hora: "10:40", texto: "Chamado encerrado." }] },
];
const chatLe = () => { try { return JSON.parse(localStorage.getItem("frottaChat")) || structuredClone(CHAT_BASE); } catch { return structuredClone(CHAT_BASE); } };
const chatGrava = (l) => localStorage.setItem("frottaChat", JSON.stringify(l));
const chatHora = () => new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
// sempre relê antes de gravar, para não apagar o que a outra aba escreveu
function chatMuda(id, fazer) { const l = chatLe(), c = l.find((x) => x.id === id); if (c) { fazer(c); chatGrava(l); } return c; }
const chatBolhas = (c, eu) => c.msgs.map((m) => m.de === "sistema"
  ? `<div class="msg sis">${FR.E(m.texto)} <time>${m.hora}</time></div>`
  : `<div class="msg${m.de === eu ? " meu" : ""}"><b>${FR.E(m.nome)}</b> <time>${m.hora}</time>${m.texto ? `<p>${FR.E(m.texto)}</p>` : ""}${m.anexo ? `<span class="anexo">${ic("doc")}${FR.E(m.anexo)}</span>` : ""}</div>`).join("");
const chatSit = (c) => c.sit === "Encerrado" ? FR.ST("ok", "certo", c.sit) : FR.ST("av", "relogio", c.sit);
// avisa quando a outra aba escreve
const chatOuve = (pinta) => addEventListener("storage", (e) => { if (e.key === "frottaChat") pinta(); });
