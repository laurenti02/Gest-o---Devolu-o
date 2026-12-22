import { db } from "@/lib/db";
import { sql } from "drizzle-orm";

// Colunas novas em bancos já existentes (idempotente; roda quando o servidor sobe)
export async function migrar() {
  await db.execute(sql`ALTER TABLE solicitacoes ADD COLUMN IF NOT EXISTS tipo_frete TEXT`);
  await db.execute(sql`ALTER TABLE solicitacoes ADD COLUMN IF NOT EXISTS local_mercadoria TEXT`);
  await db.execute(sql`ALTER TABLE solicitacoes ADD COLUMN IF NOT EXISTS descricao_motivo TEXT`);
  await db.execute(sql`ALTER TABLE solicitacoes ADD COLUMN IF NOT EXISTS etapa_retorno TEXT`);
  await db.execute(sql`ALTER TABLE refat_solicitacoes ADD COLUMN IF NOT EXISTS descricao_motivo TEXT`);
  await db.execute(sql`ALTER TABLE refat_solicitacoes ADD COLUMN IF NOT EXISTS etapa_retorno TEXT`);
}
