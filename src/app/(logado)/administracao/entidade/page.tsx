import type { Metadata } from "next";
import { exigirPapel } from "@/lib/acesso/sessao";
import { salvarDadosPublicos } from "@/lib/transparencia/acoes";
import { removerAnexo } from "@/lib/anexos/acoes";
import { regraDe, tamanhoLegivel } from "@/lib/anexos/regras";
import { dataHora } from "@/lib/auditoria/auditoria";
import { emitirTesteTimbrado } from "@/lib/documentos/acoes";
import { salvarEntidade } from "@/lib/entidade/acoes";
import { hoje, type Modelo } from "@/lib/entidade/regras";
import { clienteSessao } from "@/lib/supabase/servidor";
import { Campo } from "@/ui/Campo";
import { EnvioArquivo } from "@/ui/EnvioArquivo";
import { Formulario } from "@/ui/Formulario";
import { Historico } from "@/ui/Historico";
import { Painel } from "@/ui/Painel";
import { Timbrado } from "./Timbrado";

export const metadata: Metadata = { title: "Dados da entidade · FROTTA" };

const TIPOS = { P: "Prefeitura", C: "Câmara Municipal" } as const;
const GRADE = "grid gap-4 min-[700px]:grid-cols-2";

export default async function DadosDaEntidade() {
  const pessoa = await exigirPapel("administrador");
  const id = pessoa.entidadeId!;
  const supabase = (await clienteSessao())!;
  const [entidade, dados, timbrado, anexos, documentos, publico] = await Promise.all([
    supabase.from("entidades").select("nome, cnpj, tipo, municipios(nome)").eq("id", id).single(),
    supabase.from("entidade_dados").select("*").eq("entidade_id", id).maybeSingle(),
    supabase.from("entidade_timbrado").select("id, modelo, linha2, rodape").eq("entidade_id", id).maybeSingle(),
    supabase
      .from("anexos")
      .select("id, categoria, nome_arquivo, tipo, tamanho, criado_em, removido_em")
      .eq("dono_id", id)
      .order("criado_em", { ascending: false }),
    supabase
      .from("documentos")
      .select("id, protocolo, versao, codigo, caminho, criado_em")
      .eq("dono_id", id)
      .order("criado_em", { ascending: false }),
    supabase.from("entidade_publico").select("*").eq("entidade_id", id).maybeSingle(),
  ]);
  if (entidade.error || dados.error || timbrado.error || anexos.error || documentos.error || publico.error) {
    throw new Error("Não foi possível carregar os dados da entidade.");
  }
  const e = entidade.data;
  const d = dados.data;
  // Sem o tipo gerado do banco, o cliente acha que a relação é uma lista.
  const municipio = (e.municipios as unknown as { nome: string }).nome;
  const ativos = anexos.data.filter((a) => !a.removido_em);
  const atual = (categoria: string) => ativos.find((a) => a.categoria === categoria);
  const envio = (categoria: string, dica?: string) => (
    <EnvioArquivo
      rotulo={regraDe("entidade", categoria)!.rotulo}
      donoId={id}
      categoria={categoria}
      atual={categoria === "outro" ? undefined : atual(categoria)}
      dica={dica}
    />
  );
  const historico = [id, d?.id, timbrado.data?.id, ...anexos.data.map((a) => a.id), ...documentos.data.map((x) => x.id)].filter(Boolean) as string[];

  return (
    <>
      <header className="grid gap-1">
        <h1 className="text-[32px] leading-10 max-[561px]:text-[26px] max-[561px]:leading-8">Dados da entidade</h1>
        <p className="text-muted">Quem é a entidade e quem responde pelo envio ao SIM.</p>
      </header>

      <Formulario acao={salvarEntidade} botao="Salvar dados">
        <Painel aria-labelledby="t-entidade" className="grid gap-4 p-5">
          <h2 id="t-entidade" className="text-lg">Entidade</h2>
          <p className="text-[13px] text-muted">
            {TIPOS[e.tipo as keyof typeof TIPOS]} · Município de {municipio}. Para mudar o tipo ou o município, fale com o
            suporte FROTTA.
          </p>
          <div className={GRADE}>
            <Campo rotulo="Nome" name="nome" required maxLength={200} defaultValue={e.nome} className="min-[700px]:col-span-2" />
            <Campo rotulo="CNPJ" name="cnpj" required inputMode="numeric" defaultValue={e.cnpj} />
            <Campo
              rotulo="Código da entidade no SIM"
              name="codigo_sim"
              required
              inputMode="numeric"
              maxLength={4}
              defaultValue={d?.codigo_sim}
              dica="Quatro números, como no SIMWEB."
            />
          </div>
        </Painel>

        <Painel aria-labelledby="t-responsavel" className="grid gap-4 p-5">
          <h2 id="t-responsavel" className="text-lg">Responsável pelo envio</h2>
          <p className="text-[13px] text-muted">Quem assina a remessa. Prefeitura: o Prefeito. Câmara: o Presidente.</p>
          <div className={GRADE}>
            <Campo rotulo="Nome do responsável" name="responsavel_nome" required maxLength={60} defaultValue={d?.responsavel_nome} />
            <Campo rotulo="Cargo" name="responsavel_cargo" required maxLength={40} defaultValue={d?.responsavel_cargo} />
            <Campo rotulo="CPF" name="responsavel_cpf" required inputMode="numeric" defaultValue={d?.responsavel_cpf} />
            <Campo rotulo="E-mail" name="responsavel_email" type="email" required defaultValue={d?.responsavel_email} />
            <Campo rotulo="Telefone" name="responsavel_telefone" required inputMode="tel" defaultValue={d?.responsavel_telefone} />
            <Campo rotulo="Portaria de designação (número)" name="portaria_numero" required maxLength={20} defaultValue={d?.portaria_numero} />
            <Campo rotulo="Data da portaria" name="portaria_data" type="date" required max={hoje()} defaultValue={d?.portaria_data} />
            {envio("portaria", "PDF ou imagem.")}
          </div>
        </Painel>

        <Painel aria-labelledby="t-timbrado" className="grid gap-4 p-5">
          <h2 id="t-timbrado" className="text-lg">Papel timbrado e brasão</h2>
          <p className="text-[13px] text-muted">
            Os documentos saem com este cabeçalho e rodapé. Se a entidade já tem um timbrado pronto, envie as imagens dele.
          </p>
          <Timbrado
            nome={e.nome}
            inicial={{
              modelo: (timbrado.data?.modelo ?? "centro") as Modelo,
              linha2: timbrado.data?.linha2 ?? "",
              rodape: timbrado.data?.rodape ?? "",
            }}
            imagens={{ brasao: atual("brasao")?.id, cabecalho: atual("cabecalho")?.id, rodape: atual("rodape")?.id }}
            envios={{
              brasao: envio("brasao", "PNG ou JPG."),
              cabecalho: envio("cabecalho", "PNG ou JPG."),
              rodape: envio("rodape", "Opcional."),
              modelo: envio("modelo", "Opcional: um ofício ou requisição de hoje, para ajustar o modelo ao de vocês."),
            }}
          />
        </Painel>
      </Formulario>

      <Painel aria-labelledby="t-publico" className="grid gap-3 p-5">
        <h2 id="t-publico" className="text-lg">
          Portal, recurso e assinatura
        </h2>
        {!publico.data?.ato_assinatura_numero && (
          <p role="note" className="text-[13px] font-semibold">
            Falta o ato (decreto ou portaria) que aceita a assinatura com senha. Sem ele, a validade das assinaturas pode ser questionada.
          </p>
        )}
        <Formulario key={JSON.stringify(publico.data)} acao={salvarDadosPublicos} botao="Salvar estes dados" variante="normal">
          <div className="grid gap-4 min-[700px]:grid-cols-2">
            <Campo rotulo="Portal oficial do município" name="site" type="url" maxLength={208} placeholder="https://" defaultValue={publico.data?.site_oficial ?? ""} />
            <Campo rotulo="Autoridade que julga recurso da LAI" name="autoridade" maxLength={120} defaultValue={publico.data?.autoridade_recurso ?? ""} />
            <Campo rotulo="Número do ato da assinatura com senha" name="ato_numero" maxLength={40} defaultValue={publico.data?.ato_assinatura_numero ?? ""} />
            <Campo rotulo="Data do ato" name="ato_data" type="date" max={hoje()} defaultValue={publico.data?.ato_assinatura_data ?? ""} />
          </div>
        </Formulario>
      </Painel>
      <Painel aria-labelledby="t-anexos" className="grid gap-4 p-5">
        <h2 id="t-anexos" className="text-lg">Anexos</h2>
        <div className="max-w-[480px]">{envio("outro", "PDF ou imagem.")}</div>
        {ativos.length === 0 ? (
          <p className="text-muted">Nenhum anexo.</p>
        ) : (
          <ul className="grid gap-2">
            {ativos.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border pt-2 text-[13px]">
                <a href={`/anexos/${a.id}`} target="_blank" className="min-w-0 break-all text-accent-text underline">
                  {a.nome_arquivo}
                </a>
                <span className="text-muted">
                  {regraDe("entidade", a.categoria)?.rotulo} · {tamanhoLegivel(a.tamanho)} · {dataHora(a.criado_em)}
                </span>
                <details className="ml-auto">
                  <summary className="cursor-pointer" aria-label={`Remover ${a.nome_arquivo}`}>
                    Remover
                  </summary>
                  <Formulario acao={removerAnexo} botao="Confirmar remoção" variante="normal">
                    <input type="hidden" name="id" value={a.id} />
                    <Campo rotulo="Motivo" name="motivo" required minLength={3} maxLength={500} autoComplete="off" />
                  </Formulario>
                </details>
              </li>
            ))}
          </ul>
        )}
      </Painel>

      <Painel aria-labelledby="t-documentos" className="grid gap-4 p-5">
        <h2 id="t-documentos" className="text-lg">Documentos</h2>
        <p className="text-[13px] text-muted">Gere um PDF para conferir o papel timbrado salvo.</p>
        <div className="max-w-[280px]">
          <Formulario acao={emitirTesteTimbrado} botao="Gerar PDF de teste" variante="normal">
            {null}
          </Formulario>
        </div>
        <ul className="grid gap-2">
          {documentos.data
            .filter((x) => x.caminho)
            // shortcut: últimos 10; a lista completa vem com a tela de documentos.
            .slice(0, 10)
            .map((x) => (
              <li key={x.id} className="flex flex-wrap items-center gap-x-3 border-t border-border pt-2 text-[13px]">
                <a href={`/documentos/${x.id}`} target="_blank" className="text-accent-text underline">
                  {x.protocolo} · versão {x.versao}
                </a>
                <span className="text-muted">
                  {dataHora(x.criado_em)} · código {x.codigo}
                </span>
              </li>
            ))}
        </ul>
      </Painel>

      <Historico ids={historico} />
    </>
  );
}
