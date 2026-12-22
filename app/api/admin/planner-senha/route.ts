import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";
import { getSessao, PERFIS_ADM } from "@/lib/auth";
import { garantirTabelaPedidos, gerarSenhaTemporaria } from "@/lib/plannerReset";

export async function POST(req: NextRequest) {
  try {
    const sessao = await getSessao();
    if (!sessao || !PERFIS_ADM.includes(sessao.perfil)) return NextResponse.json({ erro: "Sem permissão." }, { status: 403 });
    const { usuarioId } = await req.json();
    const id = Number(usuarioId);
    if (!id) return NextResponse.json({ erro: "Usuário inválido." }, { status: 400 });

    await garantirTabelaPedidos();
    const u = (await db.execute(sql`SELECT id, nome, email FROM planner_usuarios WHERE id = ${id}`)) as unknown as { id: number; nome: string; email: string }[];
    if (!u[0]) return NextResponse.json({ erro: "Usuário não encontrado." }, { status: 404 });

    const senha = gerarSenhaTemporaria();
    const hash = await bcrypt.hash(senha, 10);
    await db.execute(sql`UPDATE planner_usuarios SET senha_hash = ${hash} WHERE id = ${id}`);
    await db.execute(sql`UPDATE planner_pedidos_senha SET atendido_em = now(), atendido_por = ${sessao.nome} WHERE usuario_id = ${id} AND atendido_em IS NULL`);
    return NextResponse.json({ ok: true, nome: u[0].nome, email: u[0].email, senha });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ erro: "Erro ao gerar a senha." }, { status: 500 });
  }
}
