import { NextRequest, NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, and } from "drizzle-orm";
import { ETAPAS_FLUXO, SETOR_LABEL, calcularPrazoLimite } from "@/lib/fluxo";
import { validarCampos } from "@/lib/solicitacao";
import { validarArquivoNf, salvarAnexoNf } from "@/lib/anexoNf";

// O solicitante corrige a solicitação que foi retornada e a envia de novo para aprovação
export async function POST(req: NextRequest, { params }: { params: Promise<{ protocolo: string }> }) {
  try {
    const { protocolo } = await params;
    const solicitacao = (
      await db.select().from(schema.solicitacoes).where(eq(schema.solicitacoes.protocolo, protocolo.toUpperCase()))
    )[0];
    if (!solicitacao) return NextResponse.json({ erro: "Protocolo não encontrado." }, { status: 404 });
    if (solicitacao.status !== "retornado_solicitante") {
      return NextResponse.json({ erro: "Esta solicitação não está aguardando correção." }, { status: 409 });
    }

    const form = await req.formData();
    const campos = validarCampos((n) => (form.get(n) as string | null));
    if ("erro" in campos) return NextResponse.json({ erro: campos.erro }, { status: 400 });
    const d = campos.dados;
    const observacao = String(form.get("observacao") ?? "").trim();

    const arquivo = form.get("arquivo");
    const novoArquivo = arquivo instanceof File && arquivo.size > 0 ? arquivo : null;
    if (novoArquivo) {
      const erroArquivo = validarArquivoNf(novoArquivo);
      if (erroArquivo) return NextResponse.json({ erro: erroArquivo }, { status: 400 });
    }

    const voltaParaSetor = solicitacao.etapaRetorno; // null = volta para a aprovação
    const agora = new Date().toISOString();

    // Garante que só uma correção é processada
    const atualizado = await db
      .update(schema.solicitacoes)
      .set(
        voltaParaSetor
          ? { ...d, status: "em_andamento", etapaAtual: voltaParaSetor, etapaRetorno: null, atualizadoEm: agora }
          : { ...d, status: "aguardando_aprovacao", etapaAtual: null, etapaRetorno: null, atualizadoEm: agora }
      )
      .where(and(eq(schema.solicitacoes.id, solicitacao.id), eq(schema.solicitacoes.status, "retornado_solicitante")))
      .returning({ id: schema.solicitacoes.id });
    if (atualizado.length === 0) return NextResponse.json({ erro: "Não foi possível reenviar." }, { status: 409 });

    if (novoArquivo) {
      await salvarAnexoNf({ id: solicitacao.id, protocolo: solicitacao.protocolo, cnpj: d.cnpj }, novoArquivo);
    }

    if (voltaParaSetor) {
      // reabre a etapa do setor que devolveu, com prazo novo
      const linha = ETAPAS_FLUXO.find((e) => e.setor === voltaParaSetor);
      await db
        .update(schema.etapas)
        .set({
          status: "pendente",
          prazoLimite: linha ? calcularPrazoLimite(linha.prazoHorasUteis) : null,
        })
        .where(and(eq(schema.etapas.solicitacaoId, solicitacao.id), eq(schema.etapas.setor, voltaParaSetor)));
    } else {
      // As decisões antigas ficam no histórico; os aprovadores podem decidir de novo
      await db.delete(schema.aprovacoes).where(eq(schema.aprovacoes.solicitacaoId, solicitacao.id));
    }
    await db.insert(schema.historico).values({
      solicitacaoId: solicitacao.id,
      usuario: d.nomeSolicitante,
      acao:
        (novoArquivo ? "Solicitação corrigida e reenviada (NF substituída)" : "Solicitação corrigida e reenviada") +
        (voltaParaSetor ? ` — volta para ${SETOR_LABEL[voltaParaSetor] ?? voltaParaSetor}` : ""),
      comentario: observacao || null,
    });

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ erro: "Não foi possível reenviar a solicitação." }, { status: 500 });
  }
}
