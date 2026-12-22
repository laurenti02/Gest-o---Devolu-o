import { NextRequest, NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, desc, and, like } from "drizzle-orm";
import { STATUS_LABEL, ETAPA_LABEL } from "@/lib/refaturamento-fluxo";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ protocolo: string }> }
) {
  const { protocolo } = await params;

  const r = (
    await db.select().from(schema.refaturamentos).where(eq(schema.refaturamentos.protocolo, protocolo.toUpperCase()))
  )[0];

  if (!r) {
    return NextResponse.json({ erro: "Protocolo não encontrado." }, { status: 404 });
  }

  const retornada = r.status === "retornado_solicitante";
  let motivoRetorno: string | null = null;
  if (retornada) {
    const h = (
      await db
        .select()
        .from(schema.refaturamentoHistorico)
        .where(and(eq(schema.refaturamentoHistorico.refaturamentoId, r.id), like(schema.refaturamentoHistorico.acao, "Retornada ao solicitante%")))
        .orderBy(desc(schema.refaturamentoHistorico.id))
        .limit(1)
    )[0];
    motivoRetorno = h?.comentario ?? null;
  }

  // Visão pública: sem e-mails de aprovador, chaves fiscais ou comentários internos
  return NextResponse.json({
    protocolo: r.protocolo,
    clienteOriginal: r.clienteOriginal,
    valor: r.valor,
    status: r.status,
    statusLabel: STATUS_LABEL[r.status] ?? r.status,
    etapaAtual: r.etapaAtual,
    etapaLabel: r.etapaAtual ? ETAPA_LABEL[r.etapaAtual] ?? r.etapaAtual : null,
    criadoEm: r.criadoEm,
    retornada,
    motivoRetorno,
    retornoEtapa: retornada && r.etapaRetorno ? ETAPA_LABEL[r.etapaRetorno] ?? r.etapaRetorno : null,
    dadosParaCorrecao: retornada
      ? {
          solicitante: r.solicitante,
          setorSolicitante: r.setorSolicitante,
          clienteOriginal: r.clienteOriginal,
          cnpjOriginal: r.cnpjOriginal,
          notaFiscalOriginal: r.notaFiscalOriginal,
          valor: String(r.valor),
          mercadoriaSaiu: r.mercadoriaSaiu,
          novoDestinatario: r.novoDestinatario ?? "",
          novoCnpj: r.novoCnpj ?? "",
          motivo: r.motivo,
          descricaoMotivo: r.descricaoMotivo ?? "",
        }
      : null,
  });
}
