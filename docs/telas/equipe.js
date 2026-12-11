// Dados fictícios da área da equipe FROTTA (E01 a E10). Mudanças ficam no navegador.
const MODULOS = ["Combustível", "Manutenção", "Multas e sinistros", "Escolar e pacientes"];
const SITC = { ativo: ["ok", "certo", "Ativo"], implantando: ["av", "relogio", "Em implantação"], suspenso: ["er", "x", "Acesso suspenso"] };
const PERFIS = ["Administrador da entidade", "Gestor da frota", "Gestor de secretaria", "Controle interno", "Operador de lançamento", "Motorista (app)"];

const CLI_BASE = [
  { id: "serra-verde", nome: "Prefeitura de Serra Verde", tipo: "Prefeitura", cnpj: "07.123.456/0001-00", cod: "2301", dominio: "serraverde", ende: "Praça da Matriz, 100, Centro, Serra Verde/CE", fone: "(88) 3500-1200", hab: "28.400",
    sit: "ativo", veic: 64, fim: "2027-01-31", ini: "2026-02-01", valor: 1890, contrato: "031/2026", processo: "Dispensa 007/2026", gestor: "José Ribeiro, Prefeito", fiscal: "Paulo Nunes, Portaria 044/2026", mods: MODULOS,
    usuarios: [["Marta Alves", "marta@serraverde.ce.gov.br", "Administrador da entidade", "Hoje, 08:14", "Ativo", true], ["Paulo Nunes", "paulo@serraverde.ce.gov.br", "Gestor da frota", "Hoje, 07:50", "Ativo", true], ["Cláudia Rocha", "claudia@serraverde.ce.gov.br", "Gestor de secretaria", "08/12/2026", "Ativo", false], ["Ana Dias", "ana@serraverde.ce.gov.br", "Controle interno", "02/12/2026", "Ativo", true], ["Rui Barros", "rui@serraverde.ce.gov.br", "Operador de lançamento", "Nunca entrou", "Convite enviado", false]] },
  { id: "camara-serra", nome: "Câmara de Serra Verde", tipo: "Câmara", cnpj: "08.222.333/0001-44", cod: "2302", dominio: "camaraserraverde", ende: "Rua do Legislativo, 20, Centro, Serra Verde/CE", fone: "(88) 3500-1300", hab: "28.400",
    sit: "ativo", veic: 5, fim: "2027-03-31", ini: "2026-04-01", valor: 420, contrato: "012/2026", processo: "Dispensa 002/2026", gestor: "Francisco Lima, Presidente", fiscal: "Joana Melo, Portaria 009/2026", mods: ["Combustível", "Manutenção"],
    usuarios: [["Joana Melo", "joana@camaraserraverde.ce.leg.br", "Administrador da entidade", "07/12/2026", "Ativo", true], ["Davi Souza", "davi@camaraserraverde.ce.leg.br", "Operador de lançamento", "30/11/2026", "Ativo", false]] },
  { id: "lagoa-nova", nome: "Prefeitura de Lagoa Nova", tipo: "Prefeitura", cnpj: "09.333.444/0001-55", cod: "2110", dominio: "lagoanova", ende: "Av. Principal, 300, Lagoa Nova/CE", fone: "(88) 3600-1000", hab: "19.700",
    sit: "implantando", veic: 41, fim: "2027-11-30", ini: "2026-12-01", valor: 1150, contrato: "058/2026", processo: "Pregão 014/2026", gestor: "Helena Castro, Prefeita", fiscal: "João Freire, Portaria 101/2026", mods: ["Combustível", "Multas e sinistros"],
    usuarios: [["João Freire", "joao@lagoanova.ce.gov.br", "Administrador da entidade", "Hoje, 09:02", "Ativo", true]] },
  { id: "alto-do-vale", nome: "Prefeitura de Alto do Vale", tipo: "Prefeitura", cnpj: "10.444.555/0001-66", cod: "2044", dominio: "altodovale", ende: "Praça Central, 1, Alto do Vale/CE", fone: "(88) 3700-1000", hab: "9.300",
    sit: "suspenso", veic: 28, fim: "2026-10-31", ini: "2025-11-01", valor: 760, contrato: "077/2025", processo: "Dispensa 031/2025", gestor: "Marcos Pinto, Prefeito", fiscal: "Sem fiscal indicado", mods: ["Combustível"],
    usuarios: [["Célia Nobre", "celia@altodovale.ce.gov.br", "Administrador da entidade", "31/10/2026", "Bloqueado", false]] },
];
const SIGLAS = { "serra-verde": "SVE", "camara-serra": "CSV", "lagoa-nova": "LNO", "alto-do-vale": "AVA" };
// u[6] é o código de acesso; quem ainda não tem ganha um fixo, tirado da posição
function comCodigos(l) { l.forEach((c) => { c.mods = c.mods.filter((m) => MODULOS.includes(m)); c.sigla ||= SIGLAS[c.id] || "ENT"; c.usuarios.forEach((u, i) => { u[6] ||= c.sigla + "-" + String(c.id === "serra-verde" && i === 0 ? 4821 : 2290 + i * 1371).slice(-4); }); }); return l; }
const siglaNova = (dominio, l) => { const base = dominio.replace(/[^a-z]/g, "").toUpperCase().padEnd(3, "X"), usadas = l.map((c) => c.sigla); let s = base.slice(0, 3), i = 3; while (usadas.includes(s)) s = base.slice(0, 2) + (base[i] || String.fromCharCode(65 + i % 26)), i++; return s; };
const cliLe = () => { try { return comCodigos(JSON.parse(localStorage.getItem("frottaCli")) || structuredClone(CLI_BASE)); } catch { return comCodigos(structuredClone(CLI_BASE)); } };
const cliGrava = (l) => localStorage.setItem("frottaCli", JSON.stringify(l));

// id, cliente, competência, nota, valor, vencimento, situação
const FATURAS = [["FAT-0212", "serra-verde", "Novembro/2026", "NF 0187", 1890, "2026-12-20", "A vencer"], ["FAT-0213", "camara-serra", "Novembro/2026", "NF 0188", 420, "2026-12-20", "A vencer"], ["FAT-0201", "serra-verde", "Outubro/2026", "NF 0166", 1890, "2026-11-20", "Paga"], ["FAT-0202", "camara-serra", "Outubro/2026", "NF 0167", 420, "2026-11-20", "Paga"], ["FAT-0188", "alto-do-vale", "Outubro/2026", "NF 0151", 760, "2026-11-10", "Em atraso"]];
const SITF = { Paga: ["ok", "certo", "Paga"], "A vencer": ["av", "relogio", "A vencer"], "Em atraso": ["er", "x", "Em atraso"] };

function navEquipe(atual) {
  portal("Equipe FROTTA · Rafael Lima, implantação", [["Painel", "e06-painel"], ["Clientes", "e02-clientes"], ["Suporte ao vivo", "e04-suporte"], ["Faturamento", "e07-faturamento"], ["Envios ao SIM", "e05-envios"], ["Comunicados", "e10-comunicados"], ["Nossa equipe", "e08-equipe"], ["Registros", "e09-registros"]].map((l) => [l[0], l[1], l[1] === atual ? 1 : 0]));
}
