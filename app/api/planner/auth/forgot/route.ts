import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";
import { garantirTabelaReset, hashToken, enviarEmail } from "@/lib/plannerReset";

const RESPOSTA_OK = { ok: true, mensagem: "Se este e-mail estiver cadastrado, enviamos um link para criar uma nova senha. Ele vale por 1 hora." };

export async function POST(req: NextRequest) {
  try {
    const { email } = await req.json();
    const emailNorm = String(email || "").trim().toLowerCase();
    if (!emailNorm) return NextResponse.json({ error: "Informe o e-mail." }, { status: 400 });

    if (!process.env.RESEND_API_KEY) {
      console.error("Recuperação de senha: RESEND_API_KEY não configurada");
      return NextResponse.json({ error: "O envio de e-mail ainda não foi configurado. Fale com o administrador." }, { status: 503 });
    }

    await garantirTabelaReset();
    const usuarios = (await db.execute(sql`SELECT id, nome, email FROM planner_usuarios WHERE email = ${emailNorm}`)) as unknown as { id: number; nome: string; email: string }[];
    const user = usuarios[0];
    if (!user) return NextResponse.json(RESPOSTA_OK); // não revela se o e-mail existe

    // no máximo 3 pedidos por hora por usuário
    const recentes = (await db.execute(sql`SELECT count(*)::int AS n FROM planner_reset_senha WHERE usuario_id = ${user.id} AND criado_em > now() - interval '1 hour'`)) as unknown as { n: number }[];
    if ((recentes[0]?.n ?? 0) >= 3) return NextResponse.json(RESPOSTA_OK);

    const token = crypto.randomBytes(32).toString("hex");
    await db.execute(sql`INSERT INTO planner_reset_senha (usuario_id, token_hash, expira_em) VALUES (${user.id}, ${hashToken(token)}, now() + interval '1 hour')`);

    const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
    const base = process.env.APP_URL || `https://${host}`;
    const link = `${base}/planner?reset=${token}`;
    await enviarEmail(
      user.email,
      "Redefinir sua senha — Planner Nautika",
      `<div style="font-family:Arial,sans-serif;max-width:480px">
        <h2>Olá, ${user.nome.replace(/[<>&]/g, "")}!</h2>
        <p>Recebemos um pedido para criar uma nova senha no Planner Administrativo Comercial.</p>
        <p><a href="${link}" style="display:inline-block;background:#f26b1d;color:#1a0d02;padding:12px 20px;border-radius:8px;font-weight:bold;text-decoration:none">Criar nova senha</a></p>
        <p style="color:#666;font-size:13px">O link vale por 1 hora. Se você não pediu, ignore este e-mail: sua senha continua a mesma.</p>
      </div>`
    );
    return NextResponse.json(RESPOSTA_OK);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Não foi possível enviar o e-mail agora. Tente novamente em instantes." }, { status: 500 });
  }
}
