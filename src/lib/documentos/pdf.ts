// PDF no papel timbrado da entidade (RF23). Sem banco: recebe tudo pronto.
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import type { Modelo } from "../entidade/regras";

export type Imagem = { tipo: string; bytes: Uint8Array };

export type DadosDocumento = {
  timbrado: {
    modelo: Modelo;
    nome: string;
    linha2: string;
    rodape: string;
    brasao?: Imagem;
    cabecalho?: Imagem;
    imagemRodape?: Imagem;
  };
  titulo: string;
  paragrafos: string[];
  protocolo: string;
  versao: number;
  codigo: string;
  emitidoEm: string;
};

// A4 em pontos.
const LARGURA = 595.28;
const ALTURA = 841.89;
const MARGEM = 56;
const UTIL = LARGURA - 2 * MARGEM;
const TINTA = rgb(0, 0.16, 0.25); // meia-noite da marca; papel é sempre claro

export async function gerarPdf({ timbrado: t, ...doc }: DadosDocumento) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${doc.titulo} · ${doc.protocolo} v${doc.versao}`);
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const negrito = await pdf.embedFont(StandardFonts.HelveticaBold);
  const embutir = (i?: Imagem) => i && (i.tipo === "image/png" ? pdf.embedPng(i.bytes) : pdf.embedJpg(i.bytes));
  const [brasao, cabecalho, imagemRodape] = await Promise.all([
    embutir(t.brasao),
    embutir(t.cabecalho),
    embutir(t.imagemRodape),
  ]);

  // shortcut: a fonte padrão do PDF só tem o alfabeto latino; o resto vira "?". Embutir fonte se precisar.
  const aceitos = new Set(normal.getCharacterSet());
  const limpar = (s: string) => [...s].map((c) => (aceitos.has(c.codePointAt(0)!) ? c : "?")).join("");

  const quebrar = (texto: string, fonte: PDFFont, tamanho: number) => {
    const linhas: string[] = [""];
    for (let palavra of limpar(texto.replace(/\s+/g, " ").trim()).split(" ")) {
      // Palavra maior que a linha é cortada.
      while (fonte.widthOfTextAtSize(palavra, tamanho) > UTIL) {
        let n = palavra.length - 1;
        while (fonte.widthOfTextAtSize(palavra.slice(0, n), tamanho) > UTIL) n--;
        linhas.push(palavra.slice(0, n));
        palavra = palavra.slice(n);
      }
      const junto = linhas.at(-1) ? `${linhas.at(-1)} ${palavra}` : palavra;
      if (fonte.widthOfTextAtSize(junto, tamanho) <= UTIL) linhas[linhas.length - 1] = junto;
      else linhas.push(palavra);
    }
    return linhas.filter(Boolean);
  };

  let pagina!: PDFPage;
  let y = 0;
  let piso = 0;

  const escrever = (linha: string, fonte: PDFFont, tamanho: number, centro = false, x = MARGEM) => {
    y -= tamanho * 1.4;
    const posicao = centro ? (LARGURA - fonte.widthOfTextAtSize(linha, tamanho)) / 2 : x;
    pagina.drawText(linha, { x: posicao, y, size: tamanho, font: fonte, color: TINTA });
  };

  const imagem = (img: PDFImage, largura: number, altura: number, x: number, base: number) => {
    const { width, height } = img.scaleToFit(largura, altura);
    pagina.drawImage(img, { x: x + (largura - width) / 2, y: base + (altura - height) / 2, width, height });
  };

  const rodape = () => {
    const carimbo = [`Protocolo ${doc.protocolo} · versão ${doc.versao} · emitido em ${doc.emitidoEm}`, `Código de conferência: ${doc.codigo}`];
    const texto = t.modelo === "imagem" && imagemRodape ? [] : quebrar(t.rodape, normal, 9);
    y = 40 + carimbo.length * 11;
    for (const linha of carimbo) escrever(linha, normal, 8, true);
    let topo = 40 + carimbo.length * 11 + 8;
    if (texto.length) {
      y = topo + texto.length * 12.6;
      topo = y + 4;
      for (const linha of texto) escrever(linha, normal, 9, true);
    } else if (imagemRodape) {
      imagem(imagemRodape, UTIL, 56, MARGEM, topo);
      topo += 60;
    }
    pagina.drawLine({ start: { x: MARGEM, y: topo }, end: { x: LARGURA - MARGEM, y: topo }, thickness: 0.7, color: TINTA });
    piso = topo + 16;
  };

  const novaPagina = () => {
    pagina = pdf.addPage([LARGURA, ALTURA]);
    rodape();
    y = ALTURA - 40;
    if (t.modelo === "imagem" && cabecalho) {
      imagem(cabecalho, UTIL, 90, MARGEM, y - 90);
      y -= 90;
    } else if (t.modelo === "esquerda") {
      const topo = y;
      if (brasao) imagem(brasao, 48, 56, MARGEM, topo - 56);
      const x = MARGEM + (brasao ? 60 : 0);
      y = topo - 6;
      // shortcut: nome e secretaria em uma linha cada; nome enorme passa da margem.
      escrever(limpar(t.nome.toUpperCase()), negrito, 12, false, x);
      escrever(limpar(t.linha2), normal, 10, false, x);
      y = Math.min(y, topo - 56);
    } else {
      if (brasao) {
        imagem(brasao, 48, 56, (LARGURA - 48) / 2, y - 56);
        y -= 60;
      }
      for (const linha of quebrar(t.nome.toUpperCase(), negrito, 12)) escrever(linha, negrito, 12, true);
      for (const linha of quebrar(t.linha2, normal, 10)) escrever(linha, normal, 10, true);
    }
    y -= 28;
  };

  novaPagina();
  for (const linha of quebrar(doc.titulo, negrito, 14)) escrever(linha, negrito, 14, true);
  y -= 16;
  for (const paragrafo of doc.paragrafos) {
    for (const linha of quebrar(paragrafo, normal, 11)) {
      if (y - 16 < piso) novaPagina();
      escrever(linha, normal, 11);
    }
    y -= 8;
  }
  return pdf.save();
}
