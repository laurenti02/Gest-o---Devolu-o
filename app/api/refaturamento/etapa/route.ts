import { NextRequest, NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { getSessao, PERFIS_ADM } from "@/lib/auth";
import { PERFIL_ETAPA } from "@/lib/refaturamento-fluxo";

export async function POST(req: NextRequest) {
  const sessao = await getSessao();
  if (!sessao) return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });

  const body = await req.json();
  const { id } = body;
  const r = (await db.select().from(schema.refaturamentos).where(eq(schema.refaturamentos.id, Number(id))))[0];
  if (!r) return NextResponse.json({ erro: "Solicitação não encontrada." }, { status: 404 });
  if (r.status !== "aprovado") return NextResponse.json({ erro: "Solicitação ainda não aprovada." }, { status: 409 });

  const minhaEtapa = PERFIL_ETAPA[sessao.perfil];
  const isAdmin = PERFIS_ADM.includes(sessao.perfil);
  const etapaReal = r.etapaAtual === "logistica" ? "recebimento" : r.etapaAtual;
  if (!isAdmin && minhaEtapa !== etapaReal) {
    return NextResponse.json({ erro: "Você não tem acesso a esta etapa." }, { status: 403 });
  }

  const agora = new Date().toISOString();

  // Retornar ao solicitante: ele corrige no mesmo protocolo e a solicitação volta para esta etapa
  if (body.acao === "retornar") {
    const texto = String(body.comentario ?? "").trim();
    if (!texto) return NextResponse.json({ erro: "Explique o que o solicitante precisa corrigir." }, { status: 400 });
    await db.update(schema.refaturamentos).set({
      status: "retornado_solicitante",
      etapaRetorno: etapaReal,
      atualizadoEm: agora,
    }).where(eq(schema.refaturamentos.id, r.id));
    await db.insert(schema.refaturamentoHistorico).values({
      refaturamentoId: r.id, usuario: sessao.nome,
      acao: `Retornada ao solicitante — ${etapaReal}`, comentario: texto,
    });
    return NextResponse.json({ ok: true });
  }

  // Etapas antigas "logistica" (já em andamento) passam a ser tratadas como Recebimento
  if (r.etapaAtual === "logistica" || r.etapaAtual === "recebimento") {
    const { tipoRegularizacao, comentario } = body;
    if (!tipoRegularizacao) return NextResponse.json({ erro: "Informe o tipo de regularização." }, { status: 400 });
    await db.update(schema.refaturamentos).set({
      logTipoRegularizacao: tipoRegularizacao,
      logComentario: comentario || null,
      logConcluidoEm: agora,
      logConcluidoPor: sessao.nome,
      etapaAtual: "fiscal",
      atualizadoEm: agora,
    }).where(eq(schema.refaturamentos.id, r.id));
    await db.insert(schema.refaturamentoHistorico).values({
      refaturamentoId: r.id, usuario: sessao.nome,
      acao: `Recebimento conferido e mercadoria regularizada (${tipoRegularizacao}) — enviado para Fiscal`, comentario: comentario || null,
    });
  } else if (r.etapaAtual === "fiscal") {
    const { chaveNfEntrada, precisaSefaz, protocoloSefaz, chaveNovaNfe, comentario } = body;
    if (!chaveNfEntrada || !chaveNovaNfe) {
      return NextResponse.json({ erro: "Preencha as chaves obrigatórias." }, { status: 400 });
    }
    await db.update(schema.refaturamentos).set({
      fiscalChaveNfEntrada: chaveNfEntrada,
      fiscalPrecisaSefaz: !!precisaSefaz,
      fiscalProtocoloSefaz: protocoloSefaz || null,
      fiscalChaveNovaNfe: chaveNovaNfe,
      fiscalComentario: comentario || null,
      fiscalConcluidoEm: agora,
      fiscalConcluidoPor: sessao.nome,
      etapaAtual: "financeiro",
      atualizadoEm: agora,
    }).where(eq(schema.refaturamentos.id, r.id));
    await db.insert(schema.refaturamentoHistorico).values({
      refaturamentoId: r.id, usuario: sessao.nome,
      acao: "Documentos fiscais emitidos — enviado para Financeiro", comentario: comentario || null,
    });
  } else if (r.etapaAtual === "financeiro") {
    const { comentario } = body;
    await db.update(schema.refaturamentos).set({
      finComentario: comentario || null,
      finConcluidoEm: agora,
      finConcluidoPor: sessao.nome,
      etapaAtual: "concluido",
      atualizadoEm: agora,
    }).where(eq(schema.refaturamentos.id, r.id));
    await db.insert(schema.refaturamentoHistorico).values({
      refaturamentoId: r.id, usuario: sessao.nome,
      acao: "Processo de refaturamento concluído", comentario: comentario || null,
    });
  } else {
    return NextResponse.json({ erro: "Etapa atual não reconhecida." }, { status: 409 });
  }

  return NextResponse.json({ ok: true });
}
