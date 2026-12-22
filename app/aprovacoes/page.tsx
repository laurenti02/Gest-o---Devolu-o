import { redirect } from "next/navigation";
import { getSessao, PERFIS_VER_APROVACOES, PERFIS_DECISORES } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { ShellInterno } from "@/components/ShellInterno";
import { ListaAprovacoes } from "./ListaAprovacoes";

export default async function PaginaAprovacoes() {
  const sessao = await getSessao();
  if (!sessao) redirect("/login?redirect=/aprovacoes");
  if (!PERFIS_VER_APROVACOES.includes(sessao.perfil)) redirect("/admin");

  const pendentes = await db
    .select()
    .from(schema.solicitacoes)
    .where(eq(schema.solicitacoes.status, "aguardando_aprovacao"));

  const comDecisoes = await Promise.all(
    pendentes.map(async (s) => {
      const decisoes = await db.select().from(schema.aprovacoes).where(eq(schema.aprovacoes.solicitacaoId, s.id));
      const nf = (await db.select().from(schema.anexosNf).where(eq(schema.anexosNf.solicitacaoId, s.id)))[0];
      let inconsistencias: string[] = [];
      try { inconsistencias = nf?.inconsistencias ? JSON.parse(nf.inconsistencias) : []; } catch { /* ignora */ }
      return {
        ...s,
        decisoes,
        anexo: nf ? { arquivoNome: nf.arquivoNome, arquivoPath: nf.arquivoPath, inconsistencias } : null,
      };
    })
  );

  return (
    <>
      <ShellInterno nome={sessao.nome} perfil={sessao.perfil} subtitulo="Aprovações" >
      <div className="ntk-view">
        <h1 className="font-display text-2xl font-bold mb-1">Fila de aprovações</h1>
        <p className="text-sm text-neutral-600 mb-6">
          Basta a decisão de um responsável (qualquer setor, Diretoria ou Gerência): aprovando, a solicitação segue direto para o ADM; se faltar algo, retorne ao solicitante.
        </p>
        <ListaAprovacoes solicitacoesIniciais={comDecisoes} emailUsuario={sessao.email} podeDecidir={PERFIS_DECISORES.includes(sessao.perfil)} />
      </div>
      </ShellInterno>
    </>
  );
}
