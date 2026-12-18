import "server-only";
import QRCode from "qrcode";

/** QR em SVG, gerado aqui no servidor: nenhum serviço de fora recebe o código. Preto sobre branco, que é o que os leitores pedem. */
export const qrSvg = (texto: string) => QRCode.toString(texto, { type: "svg", margin: 2, errorCorrectionLevel: "M" });
