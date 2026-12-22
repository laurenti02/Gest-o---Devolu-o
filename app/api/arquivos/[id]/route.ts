import { NextRequest, NextResponse } from "next/server";
import { lerArquivo } from "@/lib/arquivos";

// Abre um anexo guardado no banco (o endereço tem um código aleatório difícil de adivinhar)
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const arq = await lerArquivo(id);
  if (!arq) return NextResponse.json({ erro: "Arquivo não encontrado." }, { status: 404 });
  return new NextResponse(new Uint8Array(arq.dados), {
    headers: {
      "Content-Type": arq.tipo,
      "Content-Disposition": `inline; filename="${encodeURIComponent(arq.nome)}"`,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
