import { NextRequest, NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { getSessao, PERFIS_ADM } from "@/lib/auth";
import { PERFIL_ETAPA, ETAPA_LABEL } from "@/lib/refaturamento-fluxo";

// Registra um comentário na etapa atual do refaturamento, sem concluir a etapa.
export async function POST(req: NextRequest) {
  const sessao = await getSessao();
  if (!sessao) return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });

  const { id, comentario } = await req.json();
  const texto = String(comentario ?? "").trim();
  if (!texto) return NextResponse.json({ erro: "Escreva o comentário." }, { status: 400 });

  const r = (await db.select().from(schema.refaturamentos).where(eq(schema.refaturamentos.id, Number(id))))[0];
  if (!r) return NextResponse.json({ erro: "Solicitação não encontrada." }, { status: 404 });
  if (r.status !== "aprovado" || !r.etapaAtual || r.etapaAtual === "concluido") {
    return NextResponse.json({ erro: "Esta solicitação não está em uma etapa aberta." }, { status: 409 });
  }

  const isAdmin = PERFIS_ADM.includes(sessao.perfil);
  if (!isAdmin && PERFIL_ETAPA[sessao.perfil] !== (r.etapaAtual === "logistica" ? "recebimento" : r.etapaAtual)) {
    return NextResponse.json({ erro: "Você não tem acesso a esta etapa." }, { status: 403 });
  }

  await db.insert(schema.refaturamentoHistorico).values({
    refaturamentoId: r.id,
    usuario: sessao.nome,
    acao: `Comentário — ${ETAPA_LABEL[r.etapaAtual] ?? r.etapaAtual}`,
    comentario: texto,
  });

  return NextResponse.json({ ok: true });
}
