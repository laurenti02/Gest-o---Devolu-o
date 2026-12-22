import { redirect } from "next/navigation";
import { getSessao, PERFIS_ADM } from "@/lib/auth";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";
import { garantirTabelaPedidos } from "@/lib/plannerReset";
import { ShellInterno } from "@/components/ShellInterno";
import { ListaSenhasPlanner } from "./ListaSenhasPlanner";

export const dynamic = "force-dynamic";

export default async function PlannerSenhas() {
  const sessao = await getSessao();
  if (!sessao) redirect("/login?redirect=/admin/planner-senhas");
  if (!PERFIS_ADM.includes(sessao.perfil)) redirect("/setor");

  await garantirTabelaPedidos();
  const pedidos = (await db.execute(sql`
    SELECT p.id, u.id AS usuario_id, u.nome, u.email, p.criado_em
    FROM planner_pedidos_senha p JOIN planner_usuarios u ON u.id = p.usuario_id
    WHERE p.atendido_em IS NULL ORDER BY p.criado_em`)) as unknown as { id: number; usuario_id: number; nome: string; email: string; criado_em: string }[];
  const usuarios = (await db.execute(sql`SELECT id, nome, email FROM planner_usuarios ORDER BY nome`)) as unknown as { id: number; nome: string; email: string }[];

  return (
    <ShellInterno nome={sessao.nome} perfil={sessao.perfil} subtitulo="Senhas do Planner">
      <div className="ntk-view">
        <h1 className="font-display text-2xl font-bold mb-1">Senhas do Planner</h1>
        <p className="text-sm text-neutral-600 mb-6">
          Quando alguém clica em &quot;Esqueci minha senha&quot; no Planner, o pedido aparece aqui. Gere uma senha temporária e passe para a pessoa; ela pode trocá-la depois de entrar.
        </p>
        <ListaSenhasPlanner
          pedidos={pedidos.map((p) => ({ usuarioId: p.usuario_id, nome: p.nome, email: p.email, criadoEm: String(p.criado_em) }))}
          usuarios={usuarios.map((u) => ({ id: u.id, nome: u.nome, email: u.email }))}
        />
      </div>
    </ShellInterno>
  );
}
