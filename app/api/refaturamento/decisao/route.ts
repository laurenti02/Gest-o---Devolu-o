import { NextRequest, NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { getSessao, PERFIS_REFAT_DECISORES } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const sessao = await getSessao();
  if (!sessao || !PERFIS_REFAT_DECISORES.includes(sessao.perfil)) {
    return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
  }

  const { id, decisao, comentario } = await req.json();
  if (!["aprovado", "retornado"].includes(decisao)) {
    return NextResponse.json({ erro: "Decisão inválida." }, { status: 400 });
  }
  if (decisao === "retornado" && !String(comentario ?? "").trim()) {
    return NextResponse.json({ erro: "Explique o que o solicitante precisa corrigir." }, { status: 400 });
  }

  const r = (await db.select().from(schema.refaturamentos).where(eq(schema.refaturamentos.id, Number(id))))[0];
  if (!r) return NextResponse.json({ erro: "Solicitação não encontrada." }, { status: 404 });
  if (r.status !== "aguardando_aprovacao") {
    return NextResponse.json({ erro: "Solicitação já foi decidida." }, { status: 409 });
  }

  await db.update(schema.refaturamentos)
    .set({
      status: decisao === "aprovado" ? "aprovado" : "retornado_solicitante",
      etapaAtual: decisao === "aprovado" ? "recebimento" : null,
      etapaRetorno: null,
      aprovadorEmail: sessao.email,
      aprovadorNome: sessao.nome,
      decisaoEm: new Date().toISOString(),
      atualizadoEm: new Date().toISOString(),
    })
    .where(eq(schema.refaturamentos.id, r.id));

  await db.insert(schema.refaturamentoHistorico).values({
    refaturamentoId: r.id,
    usuario: sessao.nome,
    acao: decisao === "aprovado" ? "Solicitação aprovada pelo ADM" : "Retornada ao solicitante — ADM",
    comentario: String(comentario ?? "").trim() || null,
  });

  return NextResponse.json({ ok: true, statusFinal: decisao });
}
