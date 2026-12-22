import { db } from "@/lib/db";
import { sql } from "drizzle-orm";
import { put } from "@vercel/blob";
import fs from "fs";
import path from "path";

const TIPOS: Record<string, string> = {
  pdf: "application/pdf",
  xml: "application/xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
};

let tabelaPronta = false;
async function garantirTabela() {
  if (tabelaPronta) return;
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS arquivos (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      nome TEXT NOT NULL,
      tipo TEXT NOT NULL,
      dados BYTEA NOT NULL,
      criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);
  tabelaPronta = true;
}

// Guarda o arquivo e devolve o endereço para abri-lo.
// 1) Vercel Blob, se estiver configurado; 2) no próprio banco (funciona na Vercel sem configurar nada);
// 3) pasta public/uploads só em desenvolvimento local.
export async function salvarArquivo(nomeArquivo: string, bytes: Buffer): Promise<string> {
  const extensao = (nomeArquivo.split(".").pop() || "").toLowerCase();
  const tipo = TIPOS[extensao] || "application/octet-stream";

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(`uploads/${nomeArquivo}`, bytes, { access: "public", contentType: tipo });
    return blob.url;
  }
  if (process.env.VERCEL || process.env.ARQUIVOS_NO_BANCO) {
    await garantirTabela();
    const linhas = (await db.execute(
      sql`INSERT INTO arquivos (nome, tipo, dados) VALUES (${nomeArquivo}, ${tipo}, ${bytes}) RETURNING id`
    )) as unknown as { id: string }[];
    return `/api/arquivos/${linhas[0].id}`;
  }
  const dir = path.join(process.cwd(), "public", "uploads");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, nomeArquivo), bytes);
  return `/uploads/${nomeArquivo}`;
}

export async function lerArquivo(id: string): Promise<{ nome: string; tipo: string; dados: Buffer } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  await garantirTabela();
  const linhas = (await db.execute(sql`SELECT nome, tipo, dados FROM arquivos WHERE id = ${id}`)) as unknown as { nome: string; tipo: string; dados: Buffer }[];
  return linhas[0] ?? null;
}
