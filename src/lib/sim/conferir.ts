// Confere um .VCL pronto, como o PGI do TCE faz. De propósito, não importa formatar.ts nem gerar.ts:
// se o gerador errar, este código não erra junto.
import { FIM_DE_LINHA, type Campo, type CodigoTabela, type ErroSim, type Layout } from "./tipos.ts";

/** Repetida de formatar.ts de propósito (independência). */
const ZERO_VALIDO: ReadonlySet<string> = new Set(["finalidade", "inclui_manutencao", "inclui_motorista", "inclui_combustivel", "odometro"]);

type Lido = { valor: string; aspas: boolean };

/** Leitor de estados: dentro de aspas a vírgula é texto. null = aspas mal fechadas. */
function lerCampos(linha: string): Lido[] | null {
  const campos: Lido[] = [];
  let i = 0;
  for (;;) {
    if (linha[i] === '"') {
      const fecha = linha.indexOf('"', i + 1);
      if (fecha < 0) return null;
      campos.push({ valor: linha.slice(i + 1, fecha), aspas: true });
      i = fecha + 1;
      if (i < linha.length && linha[i] !== ",") return null;
    } else {
      const virgula = linha.indexOf(",", i);
      const fim = virgula < 0 ? linha.length : virgula;
      const valor = linha.slice(i, fim);
      if (valor.includes('"')) return null;
      campos.push({ valor, aspas: false });
      i = fim;
    }
    if (i >= linha.length) return campos;
    i += 1; // pula a vírgula
    if (i === linha.length) {
      campos.push({ valor: "", aspas: false });
      return campos;
    }
  }
}

function dataValida(texto: string, comDia: boolean): boolean {
  const ano = Number(texto.slice(0, 4));
  const mes = Number(texto.slice(4, 6));
  const dia = comDia ? Number(texto.slice(6, 8)) : 1;
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia;
}

function tamanhoOk(campo: Campo, comprimento: number) {
  return campo.tamanho.modo === "exato" ? comprimento === campo.tamanho.n : comprimento <= campo.tamanho.n;
}

/** Devolve [código, problema] do primeiro defeito do campo, ou null. */
function conferirCampo(campo: Campo, lido: Lido, anoMes: string): [string, string] | null {
  const { valor } = lido;
  if (campo.tipo === "C") {
    if (!lido.aspas) return ["ASPAS", "texto precisa estar entre aspas duplas."];
    if (valor === "") return campo.vazioPermitido ? null : ["VAZIO", "não pode ficar vazio."];
    if (!tamanhoOk(campo, valor.length)) return ["TAMANHO", `tamanho fora do permitido (${campo.tamanho.modo === "exato" ? "exatamente" : "até"} ${campo.tamanho.n}).`];
    if (campo.dominio && !campo.dominio.includes(valor)) return ["DOMINIO", "valor fora da lista do TCE."];
    return null;
  }
  if (lido.aspas) return ["ASPAS", "número não leva aspas."];
  if (!/^\d+(\.\d+)?$/.test(valor)) return ["TIPO", "campo numérico com caractere que não é dígito."];
  const [inteiros = "", decimais] = valor.split(".");
  if ((decimais?.length ?? 0) !== campo.decimais) return ["DECIMAIS", `precisa de ${campo.decimais} casas decimais.`];
  if (!tamanhoOk(campo, inteiros.length)) return ["TAMANHO", `tamanho fora do permitido (${campo.tamanho.modo === "exato" ? "exatamente" : "até"} ${campo.tamanho.n}).`];
  if (/^0+(\.0+)?$/.test(valor) && !ZERO_VALIDO.has(campo.nome)) return ["VAZIO", "não pode ficar vazio nem zero."];
  const ehData = /^(data_|inicio_|fim_)/.test(campo.nome);
  if ((ehData || campo.nome === "referencia") && !dataValida(valor, ehData)) return ["DATA", "data que não existe."];
  if (campo.nome === "referencia" && valor !== anoMes) return ["REFERENCIA", `referência diferente do mês do arquivo (${anoMes}).`];
  if (campo.dominio && !campo.dominio.includes(valor)) return ["DOMINIO", "valor fora da lista do TCE."];
  return null;
}

export function conferirArquivo(nome: string, bytes: Uint8Array, anoMes: string, layout: Layout): ErroSim[] {
  const tabelas = Object.values(layout.tabelas);
  const t = tabelas.find((x) => nome.slice(0, 2).toUpperCase() === x.prefixo);
  if (!t) return [{ codigo: "NOME", linha: 0, mensagem: `Arquivo ${nome}: o nome não corresponde a nenhuma tabela de frota (989 a 995).` }];

  const tabela: CodigoTabela = t.codigo;
  const erros: ErroSim[] = [];
  const falha = (codigo: string, linha: number, problema: string, campo?: string) =>
    erros.push({ codigo, tabela, linha, ...(campo ? { campo } : {}), mensagem: `Tabela ${tabela}, linha ${linha}${campo ? `, campo ${campo}` : ""}: ${problema}` });

  if (nome !== `${t.prefixo}${anoMes}.VCL`) falha("NOME", 0, `o arquivo deve se chamar ${t.prefixo}${anoMes}.VCL.`);
  if (bytes.length === 0) {
    falha("ARQUIVO_VAZIO", 0, "arquivo sem nenhum registro.");
    return erros;
  }

  // latin1 = um caractere por byte; o que passa de 0x7E continua fora do ASCII e é acusado abaixo.
  const texto = new TextDecoder("latin1").decode(bytes);
  if (!texto.endsWith(FIM_DE_LINHA)) falha("FIM_LINHA", 0, "a última linha precisa terminar com CRLF.");
  const linhas = texto.split(FIM_DE_LINHA);
  if (linhas.at(-1) === "") linhas.pop();

  linhas.forEach((conteudo, i) => {
    const linha = i + 1;
    if (/[\r\n]/.test(conteudo)) return falha("FIM_LINHA", linha, "quebra de linha fora do padrão CRLF (MS-DOS).");
    if (/[^\x20-\x7E]/.test(conteudo)) return falha("NAO_ASCII", linha, "caractere fora do ASCII (acento, ç ou símbolo).");
    const lidos = lerCampos(conteudo);
    if (!lidos) return falha("ASPAS", linha, "aspas abertas e não fechadas, ou aspas dentro de número.");
    if (lidos.length !== t.campos.length) return falha("QTD_CAMPOS", linha, `tem ${lidos.length} campos; a tabela pede ${t.campos.length}.`);
    t.campos.forEach((campo, j) => {
      const defeito = conferirCampo(campo, lidos[j]!, anoMes);
      if (defeito) falha(defeito[0], linha, defeito[1], campo.nome);
    });
  });
  return erros;
}
