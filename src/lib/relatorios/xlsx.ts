// Planilha .xlsx mínima (uma aba), escrita à mão com o fflate, que o projeto já usa.
import { strToU8, zipSync } from "fflate";

const xml = (s: string) =>
  s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

// "1.234,50" -> 1234.5. Só em coluna numérica: placa, CNPJ e código continuam texto.
const numero = (v: string) => (/^-?\d{1,3}(\.\d{3})*(,\d+)?$|^-?\d+(,\d+)?$/.test(v) ? v.replaceAll(".", "").replace(",", ".") : null);

const CABECA = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const PACOTE = "http://schemas.openxmlformats.org/package/2006";
const DOC = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const TIPO = "application/vnd.openxmlformats-officedocument.spreadsheetml";

export function xlsx(linhas: string[][], numericas: number[] = []): Uint8Array {
  // Texto vai como inlineStr: o Excel não executa como fórmula o que começa com "=".
  const celula = (v: string, coluna: number, linha: number) => {
    const n = linha > 0 && numericas.includes(coluna) ? numero(v) : null;
    return n === null ? `<c t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>` : `<c><v>${n}</v></c>`;
  };
  const folha = linhas.map((l, i) => `<row>${l.map((v, j) => celula(v, j, i)).join("")}</row>`).join("");
  const arquivos = {
    "[Content_Types].xml": `<Types xmlns="${PACOTE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TIPO}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${TIPO}.worksheet+xml"/></Types>`,
    "_rels/.rels": `<Relationships xmlns="${PACOTE}/relationships"><Relationship Id="rId1" Type="${DOC}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${DOC}"><sheets><sheet name="Relatório" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<Relationships xmlns="${PACOTE}/relationships"><Relationship Id="rId1" Type="${DOC}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    "xl/worksheets/sheet1.xml": `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${folha}</sheetData></worksheet>`,
  };
  return zipSync(Object.fromEntries(Object.entries(arquivos).map(([nome, corpo]) => [nome, strToU8(CABECA + corpo)])));
}
