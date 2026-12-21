// Planilha .ods mínima (formato aberto da LAI), escrita à mão com o fflate, como o xlsx.ts.
import { strToU8, zipSync } from "fflate";

const xml = (s: string) =>
  s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

const TIPO = "application/vnd.oasis.opendocument.spreadsheet";
const NS = "urn:oasis:names:tc:opendocument:xmlns";

export function ods(linhas: string[][]): Uint8Array {
  // Tudo é texto: nada é lido como fórmula.
  const folha = linhas
    .map((l) => `<table:table-row>${l.map((v) => `<table:table-cell office:value-type="string"><text:p>${xml(v)}</text:p></table:table-cell>`).join("")}</table:table-row>`)
    .join("");
  return zipSync({
    // O "mimetype" é o primeiro arquivo e vai sem compressão.
    mimetype: [strToU8(TIPO), { level: 0 }],
    "META-INF/manifest.xml": strToU8(`<?xml version="1.0" encoding="UTF-8"?><manifest:manifest xmlns:manifest="${NS}:manifest:1.0" manifest:version="1.2"><manifest:file-entry manifest:full-path="/" manifest:media-type="${TIPO}"/><manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/></manifest:manifest>`),
    "content.xml": strToU8(`<?xml version="1.0" encoding="UTF-8"?><office:document-content xmlns:office="${NS}:office:1.0" xmlns:table="${NS}:table:1.0" xmlns:text="${NS}:text:1.0" office:version="1.2"><office:body><office:spreadsheet><table:table table:name="Dados">${folha}</table:table></office:spreadsheet></office:body></office:document-content>`),
  });
}
