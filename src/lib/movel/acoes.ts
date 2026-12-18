"use server";

import { exigirPapel } from "@/lib/acesso/sessao";
import { chamar } from "@/lib/uso/rpc";
import { z } from "zod";
import { esquemaOcorrencia, type Ocorrencia } from "./fila";

export type Resultado = { ok: true } | { ok: false; erro: string; definitivo: boolean };

/** Chamada pela fila do aparelho. `definitivo`: o servidor entendeu e recusou; repetir não adianta. */
export async function enviarOcorrencia(o: Ocorrencia): Promise<Resultado> {
  await exigirPapel("motorista");
  const d = esquemaOcorrencia.safeParse(o);
  if (!d.success) return { ok: false, erro: d.error.issues[0]?.message ?? "Dados inválidos.", definitivo: true };
  const { erro } = await chamar(
    "registrar_ocorrencia",
    { p_chave: d.data.chave, p_veiculo: d.data.veiculo, p_tipo: d.data.tipo, p_descricao: d.data.descricao, p_ocorreu_em: d.data.ocorreu_em },
    "Só motorista com cadastro registra ocorrência.",
  );
  if (erro) return { ok: false, erro: erro.erro ?? "Não foi possível enviar.", definitivo: !erro.erro?.startsWith("Não foi possível") };
  return { ok: true };
}

const esquemaPresenca = z.object({
  posto: z.guid("Escolha um posto da lista."),
  posicao: z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180), precisao: z.number().min(0).max(100000) }).nullable(),
});

export type PresencaResultado = { ok: true; situacao: "dentro" | "fora" | "sem_posicao"; distancia: number | null } | { ok: false; erro: string };

/** Só o resultado fica guardado: a latitude e a longitude do motorista não são gravadas (RIPD do GPS). */
export async function registrarPresenca(entrada: z.input<typeof esquemaPresenca>): Promise<PresencaResultado> {
  await exigirPapel("motorista");
  const d = esquemaPresenca.safeParse(entrada);
  if (!d.success) return { ok: false, erro: d.error.issues[0]?.message ?? "Dados inválidos." };
  const { data, erro } = await chamar(
    "registrar_presenca_posto",
    { p_fornecedor: d.data.posto, p_latitude: d.data.posicao?.latitude ?? null, p_longitude: d.data.posicao?.longitude ?? null, p_precisao: d.data.posicao?.precisao ?? null },
    "Só motorista com cadastro registra presença.",
  );
  if (erro) return { ok: false, erro: erro.erro ?? "Não foi possível registrar." };
  const linha = ((data ?? []) as { situacao: "dentro" | "fora" | "sem_posicao"; distancia_m: number | null }[])[0];
  return linha ? { ok: true, situacao: linha.situacao, distancia: linha.distancia_m } : { ok: false, erro: "Não foi possível registrar." };
}

const esquemaPosicao = z.object({
  chave: z.guid(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  precisao: z.number().min(0).max(100000).nullable(),
  velocidade: z.number().min(0).max(400).nullable(),
  direcao: z.number().min(0).max(360).nullable(),
  registrada_em: z.iso.datetime(),
});
export type PosicaoViagem = z.input<typeof esquemaPosicao>;

/** Envia uma posição da viagem em curso (Frota ao vivo). `definitivo`: o servidor recusou, repetir não adianta (ex.: a viagem acabou). */
export async function enviarPosicao(p: PosicaoViagem): Promise<Resultado> {
  await exigirPapel("motorista");
  const d = esquemaPosicao.safeParse(p);
  if (!d.success) return { ok: false, erro: "Posição inválida.", definitivo: true };
  const { erro } = await chamar(
    "enviar_posicao",
    { p_chave: d.data.chave, p_latitude: d.data.latitude, p_longitude: d.data.longitude, p_precisao: d.data.precisao, p_velocidade: d.data.velocidade, p_direcao: d.data.direcao, p_registrada_em: d.data.registrada_em },
    "Só motorista com cadastro envia a posição.",
  );
  if (erro) return { ok: false, erro: erro.erro ?? "Não foi possível enviar.", definitivo: !erro.erro?.startsWith("Não foi possível") };
  return { ok: true };
}
