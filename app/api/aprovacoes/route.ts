import { NextRequest, NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, and } from "drizzle-orm";
import { getSessao, PERFIS_APROVACAO, PERFIS_DECISORES } from "@/lib/auth";
import { ETAPAS_FLUXO, calcularPrazoLimite } from "@/lib/fluxo";

export async function GET() {
  const sessao = await getSessao();
  if (!sessao || !PERFIS_APROVACAO.includes(sessao.perfil)) {
    return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
  }

  const pendentes = await db
    .select()
    .from(schema.solicitacoes)
    .where(eq(schema.solicitacoes.status, "aguardando_aprovacao"));

  const comAprovacoes = await Promise.all(
    pendentes.map(async (s) => {
      const decisoes = await db
        .select()
        .from(schema.aprovacoes)
        .where(eq(schema.aprovacoes.solicitacaoId, s.id));
      return { ...s, decisoes };
    })
  );

  return NextResponse.json({ solicitacoes: comAprovacoes });
}

export async function POST(req: NextRequest) {
  const sessao = await getSessao();
  if (!sessao || !PERFIS_DECISORES.includes(sessao.perfil)) {
    return NextResponse.json({ erro: "Somente ADM, Diretoria ou Gerência podem decidir." }, { status: 401 });
  }

  const { solicitacaoId, decisao, comentario } = await req.json();
  if (!["aprovado", "retornado"].includes(decisao)) {
    return NextResponse.json({ erro: "Decisão inválida." }, { status: 400 });
  }
  const texto = String(comentario ?? "").trim();
  if (decisao === "retornado" && !texto) {
    return NextResponse.json({ erro: "Explique o que o solicitante precisa corrigir." }, { status: 400 });
  }

  const solicitacao = (
    await db.select().from(schema.solicitacoes).where(eq(schema.solicitacoes.id, Number(solicitacaoId)))
  )[0];
  if (!solicitacao) {
    return NextResponse.json({ erro: "Solicitação não encontrada." }, { status: 404 });
  }

  // Basta UMA decisão: quem decidir primeiro encerra a análise (a atualização só vale se ainda estiver pendente)
  const novoStatus = decisao === "aprovado" ? "aprovado" : "retornado_solicitante";
  const travado = await db
    .update(schema.solicitacoes)
    .set({
      status: novoStatus,
      etapaAtual: decisao === "aprovado" ? "adm" : null,
      atualizadoEm: new Date().toISOString(),
    })
    .where(and(eq(schema.solicitacoes.id, solicitacao.id), eq(schema.solicitacoes.status, "aguardando_aprovacao")))
    .returning({ id: schema.solicitacoes.id });
  if (travado.length === 0) {
    return NextResponse.json({ erro: "Esta solicitação já foi decidida por outro responsável." }, { status: 409 });
  }

  await db.insert(schema.aprovacoes).values({
    solicitacaoId: solicitacao.id,
    aprovadorEmail: sessao.email,
    aprovadorNome: sessao.nome,
    decisao,
    comentario: texto || null,
  });

  await db.insert(schema.historico).values({
    solicitacaoId: solicitacao.id,
    usuario: sessao.nome,
    acao: decisao === "aprovado" ? "Aprovada — segue direto para o ADM" : "Retornada ao solicitante para correção",
    comentario: texto || null,
  });

  if (decisao === "aprovado") {
    const adm = ETAPAS_FLUXO[0];
    await db.insert(schema.etapas).values({
      solicitacaoId: solicitacao.id,
      setor: adm.setor,
      ordem: adm.ordem,
      status: "pendente",
      prazoHorasUteis: adm.prazoHorasUteis,
      prazoLimite: calcularPrazoLimite(adm.prazoHorasUteis),
    });
  }

  return NextResponse.json({ ok: true, statusFinal: novoStatus });
}
