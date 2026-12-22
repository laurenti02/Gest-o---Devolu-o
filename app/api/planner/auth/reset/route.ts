import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";
import { garantirTabelaReset, hashToken } from "@/lib/plannerReset";

export async function POST(req: NextRequest) {
  try {
    const { token, newPassword } = await req.json();
    if (!token || !newPassword || String(newPassword).length < 6) {
      return NextResponse.json({ error: "A nova senha deve ter pelo menos 6 caracteres." }, { status: 400 });
    }
    await garantirTabelaReset();
    const h = hashToken(String(token));
    const linhas = (await db.execute(sql`SELECT id, usuario_id FROM planner_reset_senha WHERE token_hash = ${h} AND usado_em IS NULL AND expira_em > now()`)) as unknown as { id: number; usuario_id: number }[];
    const t = linhas[0];
    if (!t) return NextResponse.json({ error: "Este link expirou ou já foi usado. Peça um novo em \"Esqueci minha senha\"." }, { status: 400 });

    const senhaHash = await bcrypt.hash(String(newPassword), 10);
    await db.execute(sql`UPDATE planner_usuarios SET senha_hash = ${senhaHash} WHERE id = ${t.usuario_id}`);
    await db.execute(sql`UPDATE planner_reset_senha SET usado_em = now() WHERE usuario_id = ${t.usuario_id} AND usado_em IS NULL`);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Erro ao redefinir a senha." }, { status: 500 });
  }
}
