import { NextRequest, NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, and } from "drizzle-orm";
import { MOTIVOS_REFATURAMENTO } from "@/lib/motivos";
import { validarArquivoNf } from "@/lib/anexoNf";
import { salvarAnexoRefat } from "@/lib/anexoRefat";

// O solicitante corrige o refaturamento retornado e o envia de novo
export async function POST(req: NextRequest, { params }: { params: Promise<{ protocolo: string }> }) {
  try {
    const { protocolo } = await params;
    const r = (await db.select().from(schema.refaturamentos).where(eq(schema.refaturamentos.protocolo, protocolo.toUpperCase())))[0];
    if (!r) return NextResponse.json({ erro: "Protocolo não encontrado." }, { status: 404 });
    if (r.status !== "retornado_solicitante") {
      return NextResponse.json({ erro: "Esta solicitação não está aguardando correção." }, { status: 409 });
    }

    const form = await req.formData();
    const t: Record<string, string> = {};
    for (const campo of ["solicitante", "setorSolicitante", "clienteOriginal", "cnpjOriginal", "notaFiscalOriginal", "valor", "mercadoriaSaiu", "motivo", "descricaoMotivo"]) {
      const v = String(form.get(campo) ?? "").trim();
      if (!v) return NextResponse.json({ erro: `Campo obrigatório não preenchido: ${campo}` }, { status: 400 });
      t[campo] = v;
    }
    const valor = Number(t.valor);
    if (Number.isNaN(valor) || valor <= 0) return NextResponse.json({ erro: "Valor da nota inválido." }, { status: 400 });
    if (!["sim", "nao"].includes(t.mercadoriaSaiu)) return NextResponse.json({ erro: "Valor inválido para 'mercadoria já saiu'." }, { status: 400 });
    if (!(MOTIVOS_REFATURAMENTO as readonly string[]).includes(t.motivo)) return NextResponse.json({ erro: "Motivo inválido." }, { status: 400 });
    const novoDestinatario = String(form.get("novoDestinatario") ?? "").trim() || null;
    const novoCnpj = String(form.get("novoCnpj") ?? "").trim() || null;
    const observacao = String(form.get("observacao") ?? "").trim();

    const arquivo = form.get("arquivo");
    const novoArquivo = arquivo instanceof File && arquivo.size > 0 ? arquivo : null;
    if (novoArquivo) {
      const erroArquivo = validarArquivoNf(novoArquivo);
      if (erroArquivo) return NextResponse.json({ erro: erroArquivo }, { status: 400 });
    }

    const voltaParaEtapa = r.etapaRetorno; // null = volta para a aprovação do ADM
    const agora = new Date().toISOString();
    const dados = {
      solicitante: t.solicitante, setorSolicitante: t.setorSolicitante, clienteOriginal: t.clienteOriginal,
      cnpjOriginal: t.cnpjOriginal, notaFiscalOriginal: t.notaFiscalOriginal, valor, mercadoriaSaiu: t.mercadoriaSaiu,
      novoDestinatario, novoCnpj, motivo: t.motivo, descricaoMotivo: t.descricaoMotivo,
    };
    const atualizado = await db
      .update(schema.refaturamentos)
      .set(
        voltaParaEtapa
          ? { ...dados, status: "aprovado", etapaAtual: voltaParaEtapa, etapaRetorno: null, atualizadoEm: agora }
          : { ...dados, status: "aguardando_aprovacao", etapaAtual: null, etapaRetorno: null, atualizadoEm: agora }
      )
      .where(and(eq(schema.refaturamentos.id, r.id), eq(schema.refaturamentos.status, "retornado_solicitante")))
      .returning({ id: schema.refaturamentos.id });
    if (atualizado.length === 0) return NextResponse.json({ erro: "Não foi possível reenviar." }, { status: 409 });

    if (novoArquivo) await salvarAnexoRefat(r.id, r.protocolo, novoArquivo);

    await db.insert(schema.refaturamentoHistorico).values({
      refaturamentoId: r.id,
      usuario: t.solicitante,
      acao: (novoArquivo ? "Solicitação corrigida e reenviada (NF substituída)" : "Solicitação corrigida e reenviada") + (voltaParaEtapa ? ` — volta para ${voltaParaEtapa}` : ""),
      comentario: observacao || null,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ erro: "Não foi possível reenviar a solicitação." }, { status: 500 });
  }
}
