import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";
import { garantirTabelaPedidos } from "@/lib/plannerReset";

const RESPOSTA = { ok: true, mensagem: "Pedido enviado ao administrador. Ele vai te passar uma senha temporária; depois de entrar, você pode trocá-la no menu do Planner." };

export async function POST(req: NextRequest) {
  try {
    const { email } = await req.json();
    const emailNorm = String(email || "").trim().toLowerCase();
    if (!emailNorm) return NextResponse.json({ error: "Informe o e-mail." }, { status: 400 });

    await garantirTabelaPedidos();
    const u = (await db.execute(sql`SELECT id FROM planner_usuarios WHERE email = ${emailNorm}`)) as unknown as { id: number }[];
    if (u[0]) {
      const aberto = (await db.execute(sql`SELECT id FROM planner_pedidos_senha WHERE usuario_id = ${u[0].id} AND atendido_em IS NULL`)) as unknown as { id: number }[];
      if (!aberto[0]) await db.execute(sql`INSERT INTO planner_pedidos_senha (usuario_id) VALUES (${u[0].id})`);
    }
    return NextResponse.json(RESPOSTA); // mesma resposta exista ou não o e-mail
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Não foi possível registrar o pedido agora. Tente novamente." }, { status: 500 });
  }
}
