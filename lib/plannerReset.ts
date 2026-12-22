import { db } from "@/lib/db";
import { sql } from "drizzle-orm";
import crypto from "crypto";

// Tabela criada sozinha no primeiro uso (não depende de rodar o seed)
let pronta = false;
export async function garantirTabelaReset() {
  if (pronta) return;
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS planner_reset_senha (
      id SERIAL PRIMARY KEY,
      usuario_id INTEGER NOT NULL REFERENCES planner_usuarios(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expira_em TIMESTAMPTZ NOT NULL,
      usado_em TIMESTAMPTZ,
      criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);
  pronta = true;
}

export const hashToken = (t: string) => crypto.createHash("sha256").update(t).digest("hex");

export async function enviarEmail(para: string, assunto: string, html: string) {
  const chave = process.env.RESEND_API_KEY;
  if (!chave) throw new Error("RESEND_API_KEY não configurada");
  const de = process.env.EMAIL_FROM || "Planner Nautika <onboarding@resend.dev>";
  const r = await fetch(process.env.RESEND_API_URL || "https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: de, to: [para], subject: assunto, html }),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${await r.text()}`);
}
