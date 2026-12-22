import { redirect } from "next/navigation";
import { getSessao, PERFIS_ADM, PERFIS_REFATURAMENTO_LEITURA } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { inArray } from "drizzle-orm";
import { PERFIL_ETAPA, ETAPA_LABEL, STATUS_LABEL } from "@/lib/refaturamento-fluxo";
import { ShellInterno } from "@/components/ShellInterno";
import { StatusPill } from "@/components/StatusPill";
import Link from "next/link";
import { anexosDasSolicitacoes } from "@/lib/anexoRefat";
import { PainelRefaturamentoCliente } from "./PainelRefaturamentoCliente";

// Status que aparece na tabela: depois de aprovado, vira "em andamento" até concluir.
function statusExibido(status: string, etapaAtual: string | null) {
  if (status !== "aprovado") return status;
  return !etapaAtual || etapaAtual === "concluido" ? "concluido" : "em_andamento";
}

export default async function PainelRefaturamento() {
  const sessao = await getSessao();
  if (!sessao) redirect("/login?redirect=/refaturamento/painel");

  const isAdmin = PERFIS_ADM.includes(sessao.perfil);
  const soLeitura = PERFIS_REFATURAMENTO_LEITURA.includes(sessao.perfil);
  const verTudo = isAdmin || soLeitura;
  const minhaEtapa = PERFIL_ETAPA[sessao.perfil];
  if (!verTudo && !minhaEtapa) redirect("/admin");

  const todas = await db.select().from(schema.refaturamentos);
  const visiveis = verTudo
    ? todas
    : todas.filter((r) => r.status === "aprovado" && r.etapaAtual === minhaEtapa);

  // Comentários de cada solicitação (aprovação, Logística, Fiscal, Financeiro)
  const ids = visiveis.map((r) => r.id);
  const linhas = ids.length
    ? await db.select().from(schema.refaturamentoHistorico).where(inArray(schema.refaturamentoHistorico.refaturamentoId, ids))
    : [];
  const comentarios: Record<number, { usuario: string; acao: string; comentario: string; criadoEm: string }[]> = {};
  for (const h of linhas.sort((a, b) => a.id - b.id)) {
    if (!h.comentario || h.refaturamentoId == null) continue;
    (comentarios[h.refaturamentoId] ||= []).push({
      usuario: h.usuario,
      acao: h.acao,
      comentario: h.comentario,
      criadoEm: String(h.criadoEm),
    });
  }

  const anexos = await anexosDasSolicitacoes(ids);

  const aguardando = visiveis.filter((r) => r.status === "aguardando_aprovacao");
  const emAndamento = visiveis.filter((r) => statusExibido(r.status, r.etapaAtual) === "em_andamento");
  const concluidos = visiveis.filter((r) => statusExibido(r.status, r.etapaAtual) === "concluido");

  // Fila de ações (só para quem pode agir): aprovadas e ainda em andamento
  const fila = emAndamento
    .filter((r) => isAdmin || r.etapaAtual === minhaEtapa)
    .map((r) => ({ ...r, etapaAtual: r.etapaAtual ?? "concluido" }));

  const titulo = verTudo ? "Todas as etapas" : ETAPA_LABEL[minhaEtapa];

  return (
    <>
      <ShellInterno nome={sessao.nome} perfil={sessao.perfil} subtitulo={`Refaturamento · ${titulo}`}>
        <div className="ntk-view">
          <h1 className="font-display text-2xl font-bold mb-1">Visão geral</h1>
          <p className="text-sm text-neutral-600 mb-6">
            Acompanhamento completo do refaturamento: Aprovação ADM → Recebimento → Fiscal → Financeiro.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-8">
            <Indicador rotulo="Total" valor={visiveis.length} />
            <Indicador rotulo="Aguardando aprovação" valor={aguardando.length} cor="var(--ntk-laranja-forte)" />
            <Indicador rotulo="Em andamento" valor={emAndamento.length} cor="var(--ntk-azul)" />
            <Indicador rotulo="Concluídos" valor={concluidos.length} cor="var(--ntk-verde)" />
            <Indicador rotulo="Retornadas" valor={visiveis.filter((r) => r.status === "retornado_solicitante").length} cor="var(--ntk-vermelho)" />
          </div>

          {isAdmin && (
            <div className="ntk-card p-4 mb-6 flex items-center justify-between">
              <div>
                <p className="font-display font-bold">Aprovações de refaturamento</p>
                <p className="text-xs text-neutral-500">Solicitações novas aguardando decisão do ADM</p>
              </div>
              <Link href="/refaturamento/aprovacoes" className="ntk-btn-outline px-3 py-1.5 text-xs">
                Aprovações
              </Link>
            </div>
          )}

          <div className="ntk-card overflow-x-auto mb-8">
            <table className="ntk-table w-full text-sm">
              <thead>
                <tr className="border-b text-left" style={{ borderColor: "var(--ntk-borda)" }}>
                  <th className="p-3 font-mono text-xs uppercase text-neutral-500">Protocolo</th>
                  <th className="p-3 font-mono text-xs uppercase text-neutral-500">Cliente</th>
                  <th className="p-3 font-mono text-xs uppercase text-neutral-500">Status</th>
                  <th className="p-3 font-mono text-xs uppercase text-neutral-500">Etapa atual</th>
                  <th className="p-3 font-mono text-xs uppercase text-neutral-500">Valor</th>
                  <th className="p-3 font-mono text-xs uppercase text-neutral-500">NF origem</th>
                  <th className="p-3 font-mono text-xs uppercase text-neutral-500">Comentários</th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map((r) => {
                  const st = statusExibido(r.status, r.etapaAtual);
                  return (
                    <tr key={r.id} className="border-b last:border-0" style={{ borderColor: "var(--ntk-borda)" }}>
                      <td className="p-3 font-mono">{r.protocolo}</td>
                      <td className="p-3">{r.clienteOriginal}</td>
                      <td className="p-3">
                        <StatusPill status={st} rotulo={st === "em_andamento" ? "Em andamento" : st === "concluido" ? "Concluído" : STATUS_LABEL[st] ?? st} />
                      </td>
                      <td className="p-3">{r.status === "aprovado" ? ETAPA_LABEL[r.etapaAtual ?? "concluido"] ?? r.etapaAtual : "—"}</td>
                      <td className="p-3">{r.valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
                      <td className="p-3 text-xs align-top">
                        {anexos[r.id] ? (
                          <a href={anexos[r.id].url} target="_blank" rel="noreferrer" className="underline font-medium">Ver NF</a>
                        ) : (
                          <span className="text-neutral-400">—</span>
                        )}
                      </td>
                      <td className="p-3 text-xs align-top">
                        {(comentarios[r.id] || []).length === 0 ? (
                          <span className="text-neutral-400">—</span>
                        ) : (
                          <details>
                            <summary className="cursor-pointer font-semibold">{(comentarios[r.id] || []).length} comentário(s)</summary>
                            <ul className="mt-1 flex flex-col gap-1.5">
                              {(comentarios[r.id] || []).map((c, i) => (
                                <li key={i}>
                                  <span className="font-semibold">{c.usuario}</span>
                                  <span className="text-neutral-500"> · {c.acao.replace(/^Comentário — /, "")}</span>
                                  <br />
                                  {c.comentario}
                                </li>
                              ))}
                            </ul>
                          </details>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {visiveis.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-neutral-500">
                      Nenhuma solicitação registrada ainda.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {!soLeitura && (
            <>
              <h2 className="font-display text-lg font-bold mb-1">Para você agir</h2>
              <p className="text-sm text-neutral-600 mb-4">Solicitações aprovadas que estão na sua etapa.</p>
              <PainelRefaturamentoCliente listaInicial={fila} perfil={sessao.perfil} isAdmin={isAdmin} comentariosIniciais={comentarios} anexos={anexos} />
            </>
          )}
        </div>
      </ShellInterno>
    </>
  );
}

function Indicador({ rotulo, valor, cor }: { rotulo: string; valor: number; cor?: string }) {
  return (
    <div className="ntk-card ntk-kpi">
      <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500 mb-2">{rotulo}</p>
      <p className="ntk-kpi-valor" style={{ color: cor || "var(--ntk-preto)" }}>
        {valor}
      </p>
    </div>
  );
}
