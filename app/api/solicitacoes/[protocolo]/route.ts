import { NextRequest, NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, desc, and, like } from "drizzle-orm";
import { STATUS_LABEL, SETOR_LABEL } from "@/lib/fluxo";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ protocolo: string }> }
) {
  const { protocolo } = await params;

  const solicitacao = (
    await db
      .select()
      .from(schema.solicitacoes)
      .where(eq(schema.solicitacoes.protocolo, protocolo.toUpperCase()))
  )[0];

  if (!solicitacao) {
    return NextResponse.json({ erro: "Protocolo não encontrado." }, { status: 404 });
  }

  const anexo = (
    await db
      .select()
      .from(schema.anexosNf)
      .where(eq(schema.anexosNf.solicitacaoId, solicitacao.id))
  )[0];

  const retornada = solicitacao.status === "retornado_solicitante";
  let motivoRetorno: string | null = null;
  if (retornada && solicitacao.etapaRetorno) {
    // devolvida por um setor: o motivo está no histórico
    const h = (
      await db
        .select()
        .from(schema.historico)
        .where(and(eq(schema.historico.solicitacaoId, solicitacao.id), like(schema.historico.acao, "Retornada ao solicitante%")))
        .orderBy(desc(schema.historico.id))
        .limit(1)
    )[0];
    motivoRetorno = h?.comentario ?? null;
  } else if (retornada) {
    const decisoes = await db.select().from(schema.aprovacoes).where(eq(schema.aprovacoes.solicitacaoId, solicitacao.id));
    motivoRetorno = decisoes.filter((d) => d.decisao === "retornado").slice(-1)[0]?.comentario ?? null;
  }

  // Visão pública: sem nomes de aprovadores, comentários internos, setores ou indicadores.
  // Só quando a solicitação volta para correção é que os dados editáveis e o motivo do retorno aparecem.
  return NextResponse.json({
    protocolo: solicitacao.protocolo,
    empresa: solicitacao.empresa,
    valor: solicitacao.valor,
    status: solicitacao.status,
    statusLabel: STATUS_LABEL[solicitacao.status] ?? solicitacao.status,
    criadoEm: solicitacao.criadoEm,
    etapaAtual:
      solicitacao.status === "aguardando_aprovacao"
        ? "Em aprovação"
        : solicitacao.status === "concluido" || solicitacao.etapaAtual === "concluido"
          ? "Concluída"
          : solicitacao.status === "reprovado"
            ? "Encerrada"
            : solicitacao.status === "retornado_solicitante"
              ? "Aguardando correção do solicitante"
              : (SETOR_LABEL[solicitacao.etapaAtual ?? ""] ?? null),
    etapaDesde: new Date(solicitacao.atualizadoEm.replace(" ", "T").replace(/Z?$/, "Z")).toISOString(),
    nfJaAnexada: Boolean(anexo),
    retornada,
    motivoRetorno,
    retornoSetor: retornada && solicitacao.etapaRetorno ? (SETOR_LABEL[solicitacao.etapaRetorno] ?? solicitacao.etapaRetorno) : null,
    dadosParaCorrecao: retornada
      ? {
          empresa: solicitacao.empresa,
          cnpj: solicitacao.cnpj,
          nomeSolicitante: solicitacao.nomeSolicitante,
          responsavelRegional: solicitacao.responsavelRegional,
          nfOrigem: solicitacao.nfOrigem,
          valor: String(solicitacao.valor),
          motivo: solicitacao.motivo,
          descricaoMotivo: solicitacao.descricaoMotivo ?? "",
          tipoFrete: solicitacao.tipoFrete ?? "",
          localMercadoria: solicitacao.localMercadoria ?? "",
        }
      : null,
  });
}
