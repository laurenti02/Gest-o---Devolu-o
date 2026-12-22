import { redirect } from "next/navigation";
import { getSessao, PERFIS_REFAT_DECISORES, PERFIS_REFATURAMENTO_LEITURA } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { ShellInterno } from "@/components/ShellInterno";
import { anexosDasSolicitacoes } from "@/lib/anexoRefat";
import { ListaAprovacoesRefaturamento } from "./ListaAprovacoesRefaturamento";

export default async function PaginaAprovacoesRefaturamento() {
  const sessao = await getSessao();
  if (!sessao) redirect("/login?redirect=/refaturamento/aprovacoes");
  const somenteLeitura = PERFIS_REFATURAMENTO_LEITURA.includes(sessao.perfil);
  if (!PERFIS_REFAT_DECISORES.includes(sessao.perfil) && !somenteLeitura) redirect("/admin");

  const pendentes = await db
    .select()
    .from(schema.refaturamentos)
    .where(eq(schema.refaturamentos.status, "aguardando_aprovacao"));

  const anexos = await anexosDasSolicitacoes(pendentes.map((p) => p.id));

  return (
    <>
      <ShellInterno nome={sessao.nome} perfil={sessao.perfil} subtitulo="Refaturamento · Aprovações" >
      <div className="ntk-view">
        <h1 className="font-display text-2xl font-bold mb-1">Aprovações de refaturamento</h1>
        <p className="text-sm text-neutral-600 mb-6">
          Ao aprovar, a solicitação segue automaticamente para o Recebimento.
        </p>
        <ListaAprovacoesRefaturamento solicitacoesIniciais={pendentes} somenteLeitura={somenteLeitura} anexos={anexos} />
      </div>
      </ShellInterno>
    </>
  );
}
