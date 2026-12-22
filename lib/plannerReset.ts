import { db } from "@/lib/db";
import { sql } from "drizzle-orm";

// Pedidos de redefinição de senha do Planner (tabela criada sozinha no primeiro uso)
let pronta = false;
export async function garantirTabelaPedidos() {
  if (pronta) return;
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS planner_pedidos_senha (
      id SERIAL PRIMARY KEY,
      usuario_id INTEGER NOT NULL REFERENCES planner_usuarios(id) ON DELETE CASCADE,
      criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
      atendido_em TIMESTAMPTZ,
      atendido_por TEXT
    )`);
  pronta = true;
}

// Senha temporária legível (sem caracteres que se confundem: 0/O, 1/l/I)
export function gerarSenhaTemporaria(): string {
  const alfabeto = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = require("crypto").randomBytes(8) as Buffer;
  let s = "";
  for (const b of bytes) s += alfabeto[b % alfabeto.length];
  return s;
}
