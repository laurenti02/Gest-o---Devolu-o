import { NextRequest, NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { gerarProtocolo } from "@/lib/fluxo";
import { eq } from "drizzle-orm";
import { validarCampos } from "@/lib/solicitacao";
import { validarArquivoNf, salvarAnexoNf } from "@/lib/anexoNf";

// Cadastro da solicitação JÁ COM a NF de devolução anexada (formulário multipart)
export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const arquivo = form.get("arquivo");

    const campos = validarCampos((n) => (form.get(n) as string | null));
    if ("erro" in campos) return NextResponse.json({ erro: campos.erro }, { status: 400 });
    const d = campos.dados;

    if (!(arquivo instanceof File) || arquivo.size === 0) {
      return NextResponse.json({ erro: "Anexe a NF de devolução (PDF, XML ou imagem)." }, { status: 400 });
    }
    const erroArquivo = validarArquivoNf(arquivo);
    if (erroArquivo) return NextResponse.json({ erro: erroArquivo }, { status: 400 });

    const inserted = await db
      .insert(schema.solicitacoes)
      .values({ protocolo: "TEMP", ...d, status: "aguardando_aprovacao" })
      .returning({ id: schema.solicitacoes.id });

    const id = Number(inserted[0].id);
    const protocolo = gerarProtocolo(id);

    try {
      await salvarAnexoNf({ id, protocolo, cnpj: d.cnpj }, arquivo);
    } catch (e) {
      // não deixa solicitação sem NF
      await db.delete(schema.solicitacoes).where(eq(schema.solicitacoes.id, id));
      console.error(e);
      return NextResponse.json({ erro: "Não foi possível salvar a NF. Tente novamente." }, { status: 500 });
    }

    await db.update(schema.solicitacoes).set({ protocolo }).where(eq(schema.solicitacoes.id, id));
    await db.insert(schema.historico).values({
      solicitacaoId: id,
      usuario: d.nomeSolicitante,
      acao: "Solicitação cadastrada com NF de devolução anexada",
      comentario: null,
    });

    return NextResponse.json({ protocolo }, { status: 201 });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { erro: "Não foi possível registrar a solicitação. Tente novamente." },
      { status: 500 }
    );
  }
}
