import { redirect } from "next/navigation";
import { getSessao, PERFIS_SETOR, PERFIS_ADM } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { eq, inArray } from "drizzle-orm";
import { SETOR_LABEL, estaAtrasado, setorDoPerfil } from "@/lib/fluxo";
import { ShellInterno } from "@/components/ShellInterno";
import { PainelSetorCliente } from "./PainelSetorCliente";

export default async function PainelSetor() {
  const sessao = await getSessao();
  if (!sessao) redirect("/login?redirect=/setor");
  if (!PERFIS_SETOR.includes(sessao.perfil) && !PERFIS_ADM.includes(sessao.perfil)) redirect("/admin");

  const setor = PERFIS_ADM.includes(sessao.perfil) ? null : setorDoPerfil(sessao.perfil);

  const etapasSetor = setor
    ? await db.select().from(schema.etapas).where(eq(schema.etapas.setor, setor))
    : await db.select().from(schema.etapas);

  const comSolicitacao = await Promise.all(
    etapasSetor.map(async (e) => {
      const solicitacao = (
        await db.select().from(schema.solicitacoes).where(eq(schema.solicitacoes.id, e.solicitacaoId))
      )[0];
      return { ...e, solicitacao, atrasado: estaAtrasado(e.prazoLimite, e.status) };
    })
  );

  // Comentários de todas as etapas de cada solicitação (para o setor ler o que os anteriores escreveram)
  const ids = Array.from(new Set(etapasSetor.map((e) => e.solicitacaoId)));
  const linhas = ids.length
    ? await db.select().from(schema.historico).where(inArray(schema.historico.solicitacaoId, ids))
    : [];
  const anexosLinhas = ids.length ? await db.select().from(schema.anexosNf).where(inArray(schema.anexosNf.solicitacaoId, ids)) : [];
  const anexos: Record<number, { arquivoNome: string; arquivoPath: string }> = {};
  for (const a of anexosLinhas) anexos[a.solicitacaoId] = { arquivoNome: a.arquivoNome, arquivoPath: a.arquivoPath };

  const comentarios: Record<number, { usuario: string; acao: string; comentario: string; criadoEm: string }[]> = {};
  for (const h of linhas.sort((a, b) => a.id - b.id)) {
    if (!h.comentario || h.solicitacaoId == null) continue;
    (comentarios[h.solicitacaoId] ||= []).push({
      usuario: h.usuario,
      acao: h.acao,
      comentario: h.comentario,
      criadoEm: String(h.criadoEm),
    });
  }

  return (
    <>
      <ShellInterno nome={sessao.nome} perfil={sessao.perfil} subtitulo={setor ? SETOR_LABEL[setor] : "Todos os setores"} >
      <div className="ntk-view">
        <h1 className="font-display text-2xl font-bold mb-1">
          {setor ? `Painel — ${SETOR_LABEL[setor]}` : "Painel — todos os setores"}
        </h1>
        <p className="text-sm text-neutral-600 mb-6">
          Pendências, prazos e liberação da próxima etapa do fluxo de devolução.
        </p>
        <PainelSetorCliente etapasIniciais={comSolicitacao} comentariosIniciais={comentarios} anexos={anexos} />
      </div>
      </ShellInterno>
    </>
  );
}
