import { NextRequest, NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { getSessao, PERFIS_SETOR, PERFIS_ADM } from "@/lib/auth";
import { ETAPAS_FLUXO, SETOR_LABEL, calcularPrazoLimite, setorDoPerfil } from "@/lib/fluxo";

// GET: lista etapas do setor do usuário logado (ou todas, se admin)
export async function GET(req: NextRequest) {
  const sessao = await getSessao();
  if (!sessao) return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const setorParam = searchParams.get("setor");

  let setor = setorDoPerfil(sessao.perfil);
  if (PERFIS_ADM.includes(sessao.perfil) && setorParam) {
    setor = setorParam;
  } else if (!PERFIS_SETOR.includes(sessao.perfil) && !PERFIS_ADM.includes(sessao.perfil)) {
    return NextResponse.json({ erro: "Perfil sem painel de setor." }, { status: 403 });
  }

  const linhaFluxo = ETAPAS_FLUXO.find((e) => e.setor === setor);
  if (!linhaFluxo && !PERFIS_ADM.includes(sessao.perfil)) {
    return NextResponse.json({ erro: "Setor inválido." }, { status: 400 });
  }

  const etapasSetor = setor
    ? await db.select().from(schema.etapas).where(eq(schema.etapas.setor, setor))
    : await db.select().from(schema.etapas);

  const comSolicitacao = await Promise.all(
    etapasSetor.map(async (e) => {
      const solicitacao = (
        await db
          .select()
          .from(schema.solicitacoes)
          .where(eq(schema.solicitacoes.id, e.solicitacaoId))
      )[0];
      return { ...e, solicitacao };
    })
  );

  return NextResponse.json({ etapas: comSolicitacao });
}

// POST: atualiza status/comentário de uma etapa e, se concluída, libera a próxima
export async function POST(req: NextRequest) {
  const sessao = await getSessao();
  if (!sessao) return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });

  const { etapaId, status, comentario, acao } = await req.json();
  const soComentar = acao === "comentar";
  const retornar = acao === "retornar";
  if (!soComentar && !retornar && !["em_andamento", "concluido", "bloqueado"].includes(status)) {
    return NextResponse.json({ erro: "Status inválido." }, { status: 400 });
  }
  if (soComentar && !String(comentario ?? "").trim()) {
    return NextResponse.json({ erro: "Escreva o comentário." }, { status: 400 });
  }

  const etapa = (
    await db.select().from(schema.etapas).where(eq(schema.etapas.id, Number(etapaId)))
  )[0];
  if (!etapa) return NextResponse.json({ erro: "Etapa não encontrada." }, { status: 404 });

  if (!PERFIS_ADM.includes(sessao.perfil) && setorDoPerfil(sessao.perfil) !== etapa.setor) {
    return NextResponse.json({ erro: "Você não tem acesso a esta etapa." }, { status: 403 });
  }

  // Retornar ao solicitante: ele corrige no mesmo protocolo e a solicitação volta para este setor
  if (retornar) {
    const texto = String(comentario ?? "").trim();
    if (!texto) return NextResponse.json({ erro: "Explique o que o solicitante precisa corrigir." }, { status: 400 });
    if (etapa.status === "concluido" || etapa.status === "bloqueado") {
      return NextResponse.json({ erro: "Esta etapa não pode ser retornada." }, { status: 409 });
    }
    await db.update(schema.etapas).set({ status: "bloqueado", comentario: texto, responsavel: sessao.nome }).where(eq(schema.etapas.id, etapa.id));
    await db
      .update(schema.solicitacoes)
      .set({ status: "retornado_solicitante", etapaRetorno: etapa.setor, atualizadoEm: new Date().toISOString() })
      .where(eq(schema.solicitacoes.id, etapa.solicitacaoId));
    await db.insert(schema.historico).values({
      solicitacaoId: etapa.solicitacaoId,
      usuario: sessao.nome,
      acao: `Retornada ao solicitante — ${SETOR_LABEL[etapa.setor] ?? etapa.setor}`,
      comentario: texto,
    });
    return NextResponse.json({ ok: true });
  }

  // Só registrar um comentário, sem mudar a etapa
  if (soComentar) {
    const texto = String(comentario).trim();
    await db.update(schema.etapas).set({ comentario: texto }).where(eq(schema.etapas.id, etapa.id));
    await db.insert(schema.historico).values({
      solicitacaoId: etapa.solicitacaoId,
      usuario: sessao.nome,
      acao: `Comentário — ${SETOR_LABEL[etapa.setor] ?? etapa.setor}`,
      comentario: texto,
    });
    return NextResponse.json({ ok: true });
  }

  await db.update(schema.etapas)
    .set({
      status,
      comentario: comentario ?? etapa.comentario,
      responsavel: sessao.nome,
      concluidoEm: status === "concluido" ? new Date().toISOString() : etapa.concluidoEm,
    })
    .where(eq(schema.etapas.id, etapa.id));

  await db.insert(schema.historico)
    .values({
      solicitacaoId: etapa.solicitacaoId,
      usuario: sessao.nome,
      acao: `Etapa ${etapa.setor}: ${status}`,
      comentario: comentario || null,
    });

  if (status === "concluido") {
    const proxima = ETAPAS_FLUXO.find((e) => e.ordem === etapa.ordem + 1);
    if (proxima) {
      await db.insert(schema.etapas)
        .values({
          solicitacaoId: etapa.solicitacaoId,
          setor: proxima.setor,
          ordem: proxima.ordem,
          status: "pendente",
          prazoHorasUteis: proxima.prazoHorasUteis,
          prazoLimite: calcularPrazoLimite(proxima.prazoHorasUteis),
        });
      await db.update(schema.solicitacoes)
        .set({ status: "em_andamento", etapaAtual: proxima.setor, atualizadoEm: new Date().toISOString() })
        .where(eq(schema.solicitacoes.id, etapa.solicitacaoId));
    } else {
      await db.update(schema.solicitacoes)
        .set({ status: "concluido", etapaAtual: "concluido", atualizadoEm: new Date().toISOString() })
        .where(eq(schema.solicitacoes.id, etapa.solicitacaoId));
    }
  }

  return NextResponse.json({ ok: true });
}
