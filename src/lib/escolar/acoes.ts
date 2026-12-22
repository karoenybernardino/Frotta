"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirPapel } from "@/lib/acesso/sessao";
import { primeiroErro } from "@/lib/frota/comum";
import { chamar, type Estado } from "@/lib/uso/rpc";
import { esquemaAluno, esquemaRota, esquemaTfd, PAPEIS_ALUNOS } from "./regras";

const SEM_PERMISSAO = "Seu perfil não cuida desta rota, ou o módulo está desligado.";

// Quem confere módulo, papel e unidade é o banco. Nome de aluno não vai para log nem para erro.
async function executar(nome: string, args: Record<string, unknown>, ok: string): Promise<Estado> {
  const r = await chamar(nome, args, SEM_PERMISSAO);
  if (r.erro) return r.erro;
  revalidatePath("/escolar", "layout");
  return { ok };
}

export async function salvarRota(_: Estado, f: FormData) {
  await exigirPapel(...PAPEIS_ALUNOS);
  const d = esquemaRota.safeParse(Object.fromEntries(f));
  if (!d.success) return primeiroErro(d.error);
  const v = d.data;
  return executar("salvar_rota_escolar", {
    p_id: v.id || null, p_unidade: v.unidade_id, p_nome: v.nome, p_escola: v.escola, p_turno: v.turno, p_veiculo: v.veiculo_id,
    p_condutor: v.condutor_id, p_km_dia: v.km_dia, p_fonte: v.fonte, p_paradas: v.paradas, p_ativa: f.get("ativa") !== "nao",
  }, v.id ? "Rota atualizada." : "Rota criada. Falta ligar os alunos.");
}

export async function incluirAluno(_: Estado, f: FormData) {
  await exigirPapel(...PAPEIS_ALUNOS);
  const d = esquemaAluno.safeParse(Object.fromEntries(f));
  if (!d.success) return primeiroErro(d.error);
  const v = d.data;
  return executar("incluir_aluno", { p_rota: v.rota_id, p_nome: v.nome, p_serie: v.serie, p_parada: v.parada }, "Aluno incluído.");
}

export async function retirarAluno(_: Estado, f: FormData) {
  await exigirPapel(...PAPEIS_ALUNOS);
  return executar("retirar_aluno", { p_id: String(f.get("id") ?? "") }, "Aluno retirado da rota.");
}

export async function definirFimAnoLetivo(_: Estado, f: FormData) {
  await exigirPapel("gestor_geral");
  const fim = z.iso.date().safeParse(f.get("fim"));
  if (!fim.success) return { erro: "Informe a data do fim do ano letivo." };
  return executar("definir_fim_ano_letivo", { p_fim: fim.data }, "Data salva.");
}

export async function agendarTfd(_: Estado, f: FormData) {
  await exigirPapel(...PAPEIS_ALUNOS);
  const d = esquemaTfd.safeParse(Object.fromEntries(f));
  if (!d.success) return primeiroErro(d.error);
  const v = d.data;
  return executar("agendar_tfd", {
    p_unidade: v.unidade_id, p_veiculo: v.veiculo_id, p_data: v.data, p_hora: v.hora, p_destino: v.destino,
    p_unidade_saude: v.unidade_saude, p_codigos: v.codigos, p_acompanhantes: v.acompanhantes,
  }, "Viagem agendada.");
}

export async function cancelarTfd(_: Estado, f: FormData) {
  await exigirPapel(...PAPEIS_ALUNOS);
  return executar("cancelar_tfd", { p_id: String(f.get("id") ?? "") }, "Viagem cancelada.");
}
