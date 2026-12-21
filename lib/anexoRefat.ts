import { db, schema } from "@/lib/db";
import { eq, inArray, sql } from "drizzle-orm";
import { put } from "@vercel/blob";
import fs from "fs";
import path from "path";

// A tabela é criada sozinha no primeiro uso (não depende de rodar o seed)
let tabelaPronta = false;
async function garantirTabela() {
  if (tabelaPronta) return;
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS refat_anexos (
      id SERIAL PRIMARY KEY,
      refaturamento_id INTEGER NOT NULL REFERENCES refat_solicitacoes(id),
      arquivo_nome TEXT NOT NULL,
      arquivo_path TEXT NOT NULL,
      criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);
  tabelaPronta = true;
}

export async function salvarAnexoRefat(refaturamentoId: number, protocolo: string, arquivo: File) {
  await garantirTabela();
  const extensao = (arquivo.name.split(".").pop() || "").toLowerCase();
  const bytes = Buffer.from(await arquivo.arrayBuffer());
  const nomeArquivo = `${protocolo}-origem-${Date.now()}.${extensao}`;

  let caminho: string;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(`uploads/${nomeArquivo}`, bytes, { access: "public" });
    caminho = blob.url;
  } else {
    const dir = path.join(process.cwd(), "public", "uploads");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, nomeArquivo), bytes);
    caminho = `/uploads/${nomeArquivo}`;
  }

  await db.delete(schema.refatAnexos).where(eq(schema.refatAnexos.refaturamentoId, refaturamentoId));
  await db.insert(schema.refatAnexos).values({ refaturamentoId, arquivoNome: arquivo.name, arquivoPath: caminho });
}

// { idDaSolicitacao: { nome, url } } — para mostrar o link "Ver NF de origem"
export async function anexosDasSolicitacoes(ids: number[]): Promise<Record<number, { nome: string; url: string }>> {
  if (ids.length === 0) return {};
  await garantirTabela();
  const linhas = await db.select().from(schema.refatAnexos).where(inArray(schema.refatAnexos.refaturamentoId, ids));
  const mapa: Record<number, { nome: string; url: string }> = {};
  for (const l of linhas) mapa[l.refaturamentoId] = { nome: l.arquivoNome, url: l.arquivoPath };
  return mapa;
}
