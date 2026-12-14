// Peças de validação dos cadastros da frota. Sem banco.
import { z } from "zod";

export const texto = (min: number, max: number, falta: string) =>
  z.string().trim().min(min, falta).max(max, `Use até ${max} caracteres.`);

export const opcional = (max: number) => z.string().trim().max(max, `Use até ${max} caracteres.`).default("");

/** Tira pontuação e confere só os números. */
export const numeros = (regra: RegExp, erro: string) =>
  z
    .string()
    .transform((v) => v.replace(/[.\-/()\s]/g, ""))
    .pipe(z.string().regex(regra, erro));

export const data = (falta = "Informe a data.") => z.iso.date(falta);

const DECIMAL = { 2: /^\d{1,9}(\.\d{1,2})?$/, 3: /^\d{1,9}(\.\d{1,3})?$/ };

// "1.234,56" ou "1234.56" vira texto decimal; dinheiro nunca passa por number.
export const decimal = (casas: 2 | 3, erro: string) =>
  z
    .string()
    .trim()
    .transform((v) => (v.includes(",") ? v.replace(/\./g, "").replace(",", ".") : v))
    .pipe(z.string().regex(DECIMAL[casas], erro))
    .refine((v) => Number(v) > 0, erro);

export const inteiro = (max: number, erro: string) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, erro)
    .transform(Number)
    .refine((n) => n <= max, erro);

/** 2026-03-01 -> 01/03/2026 */
export const br = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");

export const primeiroErro = (e: { issues: { message: string }[] }) => ({ erro: e.issues[0]!.message });

/** Relação de "no máximo um": o PostgREST manda lista quando a chave estrangeira é composta. */
export const um = <T>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);
