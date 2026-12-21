import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { lerXmlNfe, lerTextoPdf, resultadoManual } from "@/lib/leituraNf";
import { put } from "@vercel/blob";
import fs from "fs";
import path from "path";

export const TAMANHO_MAX_MB = 15;

const FORMATOS: Record<string, "pdf" | "xml" | "imagem"> = {
  pdf: "pdf",
  xml: "xml",
  png: "imagem",
  jpg: "imagem",
  jpeg: "imagem",
};

// Confere tamanho e formato ANTES de gravar qualquer coisa
export function validarArquivoNf(arquivo: File): string | null {
  if (arquivo.size / (1024 * 1024) > TAMANHO_MAX_MB) {
    return `Arquivo excede o tamanho máximo de ${TAMANHO_MAX_MB}MB.`;
  }
  const extensao = (arquivo.name.split(".").pop() || "").toLowerCase();
  if (!FORMATOS[extensao]) return "Formato inválido. Envie PDF, XML ou imagem (PNG/JPG).";
  return null;
}

// Grava a NF de devolução da solicitação (substitui a anterior, se houver) e lê os dados dela
export async function salvarAnexoNf(
  solicitacao: { id: number; protocolo: string; cnpj: string },
  arquivo: File
): Promise<{ status: "conferido" | "inconsistente"; inconsistencias: string[] }> {
  const extensao = (arquivo.name.split(".").pop() || "").toLowerCase();
  const formato = FORMATOS[extensao];
  const bytes = Buffer.from(await arquivo.arrayBuffer());
  const nomeArquivo = `${solicitacao.protocolo}-${Date.now()}.${extensao}`;

  // Em produção (Vercel) usa o Vercel Blob; em dev local grava em public/uploads
  let caminhoAnexo: string;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(`uploads/${nomeArquivo}`, bytes, { access: "public" });
    caminhoAnexo = blob.url;
  } else {
    const dir = path.join(process.cwd(), "public", "uploads");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, nomeArquivo), bytes);
    caminhoAnexo = `/uploads/${nomeArquivo}`;
  }

  let leitura;
  if (formato === "xml") {
    leitura = lerXmlNfe(bytes.toString("utf-8"));
  } else if (formato === "pdf") {
    try {
      const { PDFParse } = await import("pdf-parse");
      const parser = new PDFParse({ data: bytes });
      const parsed = await parser.getText();
      await parser.destroy();
      leitura = lerTextoPdf(parsed.text);
    } catch {
      leitura = resultadoManual();
    }
  } else {
    leitura = resultadoManual();
  }

  const inconsistencias = [...leitura.inconsistencias];
  if (leitura.cnpj && leitura.cnpj.replace(/\D/g, "") !== solicitacao.cnpj.replace(/\D/g, "")) {
    inconsistencias.push("CNPJ da NF de devolução diverge do CNPJ informado na solicitação.");
  }

  await db.delete(schema.anexosNf).where(eq(schema.anexosNf.solicitacaoId, solicitacao.id));
  await db.insert(schema.anexosNf).values({
    solicitacaoId: solicitacao.id,
    arquivoNome: arquivo.name,
    arquivoPath: caminhoAnexo,
    formato,
    numeroNota: leitura.numeroNota,
    clienteLido: leitura.cliente,
    cnpjLido: leitura.cnpj,
    valorTotalLido: leitura.valorTotal,
    itensJson: JSON.stringify(leitura.itens),
    inconsistencias: JSON.stringify(inconsistencias),
    status: inconsistencias.length > 0 ? "inconsistente" : "conferido",
  });

  return { status: inconsistencias.length > 0 ? "inconsistente" : "conferido", inconsistencias };
}
