"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { MarcaNTK } from "@/components/MarcaNTK";
import { MOTIVOS_DEVOLUCAO, FRETES, LOCAIS_MERCADORIA } from "@/lib/motivos";

type StatusProtocolo = {
  protocolo: string;
  empresa: string;
  valor: number;
  status: string;
  statusLabel: string;
  criadoEm: string;
  etapaAtual: string | null;
  etapaDesde: string;
  nfJaAnexada: boolean;
  retornada: boolean;
  motivoRetorno: string | null;
  retornoSetor: string | null;
  dadosParaCorrecao: Record<string, string> | null;
};

const CORES_STATUS: Record<string, string> = {
  aguardando_aprovacao: "var(--ntk-laranja-forte)",
  aprovado: "var(--ntk-verde)",
  reprovado: "var(--ntk-vermelho)",
  retornado_solicitante: "var(--ntk-laranja-forte)",
  em_andamento: "var(--ntk-verde)",
  concluido: "var(--ntk-verde)",
};

export default function PaginaProtocolo() {
  const params = useParams<{ protocolo: string }>();
  const [dados, setDados] = useState<StatusProtocolo | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [edicao, setEdicao] = useState<Record<string, string>>({});
  const [observacao, setObservacao] = useState("");

  async function carregar() {
    setCarregando(true);
    setErro(null);
    try {
      const resp = await fetch(`/api/solicitacoes/${params.protocolo}`);
      const json = await resp.json();
      if (!resp.ok) {
        setErro(json.erro || "Protocolo não encontrado.");
        return;
      }
      setDados(json);
      if (json.dadosParaCorrecao) setEdicao(json.dadosParaCorrecao);
    } catch {
      setErro("Falha ao consultar o protocolo.");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.protocolo]);

  async function reenviar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setMsg(null);
    try {
      const form = new FormData();
      for (const [k, v] of Object.entries(edicao)) form.append(k, v);
      form.append("observacao", observacao);
      if (arquivo) form.append("arquivo", arquivo);
      const resp = await fetch(`/api/solicitacoes/${params.protocolo}/reenviar`, { method: "POST", body: form });
      const json = await resp.json();
      if (!resp.ok) {
        setMsg({ tipo: "erro", texto: json.erro || "Não foi possível reenviar." });
        return;
      }
      setMsg({ tipo: "ok", texto: "Solicitação corrigida e reenviada para aprovação." });
      setArquivo(null);
      setObservacao("");
      carregar();
    } catch {
      setMsg({ tipo: "erro", texto: "Falha de conexão ao reenviar." });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="flex-1 px-4 py-8">
      <div className="max-w-xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <MarcaNTK subtitulo="Controle de Devoluções" />
          <Link href="/" className="text-sm underline underline-offset-4" style={{ color: "var(--ntk-laranja-forte)" }}>
            Nova solicitação
          </Link>
        </div>

        <div className="ntk-card p-6 sm:p-8">
          {carregando && <p className="text-sm text-neutral-500">Consultando protocolo...</p>}

          {!carregando && erro && (
            <div>
              <p className="text-sm px-3 py-2 rounded" style={{ background: "var(--ntk-bad-bg)", color: "var(--ntk-vermelho)" }}>
                {erro}
              </p>
              <Link href="/ja-solicitei" className="text-sm underline underline-offset-4 mt-4 inline-block">
                Tentar outro protocolo
              </Link>
            </div>
          )}

          {!carregando && dados && (
            <>
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs uppercase tracking-wide text-neutral-500">Protocolo</span>
                <span
                  className="ntk-tag"
                  style={{ color: CORES_STATUS[dados.status] || "var(--ntk-preto)" }}
                >
                  {dados.statusLabel}
                </span>
              </div>
              <div className="font-display text-2xl font-bold mt-1 mb-4">{dados.protocolo}</div>

              <dl className="text-sm grid grid-cols-2 gap-y-2 border-t pt-4" style={{ borderColor: "var(--ntk-borda)" }}>
                <dt className="text-neutral-500">Empresa</dt>
                <dd className="text-right font-medium">{dados.empresa}</dd>
                <dt className="text-neutral-500">Valor</dt>
                <dd className="text-right font-medium">
                  {dados.valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                </dd>
                {dados.etapaAtual && (
                  <>
                    <dt className="text-neutral-500">Etapa atual</dt>
                    <dd className="text-right font-semibold" style={{ color: "var(--ntk-laranja-forte)" }}>{dados.etapaAtual}</dd>
                    <dt className="text-neutral-500">Nesta etapa desde</dt>
                    <dd className="text-right font-medium">
                      {new Date(dados.etapaDesde).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}
                    </dd>
                  </>
                )}
                <dt className="text-neutral-500">Registrado em</dt>
                <dd className="text-right font-medium">
                  {new Date(dados.criadoEm).toLocaleDateString("pt-BR")}
                </dd>
              </dl>

              {dados.status === "aguardando_aprovacao" && (
                <p className="text-sm text-neutral-600 mt-5">
                  Sua solicitação e a NF de devolução foram recebidas e estão em análise pelo ADM, Diretoria ou Gerência.
                  Acompanhe o andamento por esta página.
                </p>
              )}

              {dados.status === "reprovado" && (
                <p className="text-sm mt-5" style={{ color: "var(--ntk-vermelho)" }}>
                  Esta solicitação foi encerrada. Entre em contato com seu responsável regional para mais informações.
                </p>
              )}

              {dados.status !== "aguardando_aprovacao" && dados.status !== "reprovado" && !dados.retornada && (
                <p className="text-sm text-neutral-600 mt-5">
                  Sua solicitação foi aprovada e está em andamento. Acompanhe com seu contato interno.
                </p>
              )}

              {dados.retornada && dados.dadosParaCorrecao && (
                <form onSubmit={reenviar} className="mt-5 flex flex-col gap-3">
                  <div className="text-sm px-3 py-3 rounded" style={{ background: "var(--ntk-warn-bg, #fce3d2)", color: "var(--ntk-laranja-forte)" }}>
                    <p className="font-semibold mb-1">Solicitação retornada para correção{dados.retornoSetor ? ` (${dados.retornoSetor})` : ""}</p>
                    <p style={{ color: "var(--ntk-preto)" }}>{dados.motivoRetorno || "Revise os dados e a NF e reenvie."}</p>
                  </div>

                  {[
                    ["empresa", "Nome da empresa"],
                    ["cnpj", "CNPJ"],
                    ["nomeSolicitante", "Nome do solicitante"],
                    ["responsavelRegional", "Responsável regional"],
                    ["nfOrigem", "NF de origem"],
                    ["valor", "Valor da nota de devolução (R$)"],
                  ].map(([campo, rotulo]) => (
                    <div key={campo}>
                      <label className="text-sm font-medium block mb-1">{rotulo}</label>
                      <input
                        className="ntk-input"
                        value={edicao[campo] ?? ""}
                        onChange={(e) => setEdicao((d) => ({ ...d, [campo]: e.target.value }))}
                        required
                      />
                    </div>
                  ))}

                  <div>
                    <label className="text-sm font-medium block mb-1">Tipo de frete</label>
                    <div className="flex gap-3">
                      {FRETES.map((f) => (
                        <label key={f} className="flex items-center gap-2 text-sm cursor-pointer">
                          <input type="radio" name="tipoFrete" checked={edicao.tipoFrete === f} onChange={() => setEdicao((d) => ({ ...d, tipoFrete: f }))} /> {f}
                        </label>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium block mb-1">Onde está a mercadoria?</label>
                    <div className="flex gap-3 flex-wrap">
                      {LOCAIS_MERCADORIA.map((l) => (
                        <label key={l} className="flex items-center gap-2 text-sm cursor-pointer">
                          <input type="radio" name="localMercadoria" checked={edicao.localMercadoria === l} onChange={() => setEdicao((d) => ({ ...d, localMercadoria: l }))} /> {l}
                        </label>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium block mb-1">Motivo da devolução</label>
                    <select className="ntk-input" value={edicao.motivo ?? ""} onChange={(e) => setEdicao((d) => ({ ...d, motivo: e.target.value }))} required>
                      <option value="">Selecione</option>
                      {MOTIVOS_DEVOLUCAO.map((m) => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-sm font-medium block mb-1">Descrição do Motivo</label>
                    <textarea className="ntk-input" rows={3} value={edicao.descricaoMotivo ?? ""} onChange={(e) => setEdicao((d) => ({ ...d, descricaoMotivo: e.target.value }))} required />
                  </div>

                  <div>
                    <label className="text-sm font-medium block mb-1">Trocar a NF de devolução (opcional)</label>
                    <input
                      type="file"
                      accept=".pdf,.xml,.png,.jpg,.jpeg"
                      onChange={(e) => setArquivo(e.target.files?.[0] || null)}
                      className="ntk-input"
                    />
                    <p className="text-xs text-neutral-500 mt-1">Se não enviar um arquivo novo, a NF anterior é mantida.</p>
                  </div>

                  <div>
                    <label className="text-sm font-medium block mb-1">Mensagem para quem vai analisar (opcional)</label>
                    <textarea className="ntk-input" value={observacao} onChange={(e) => setObservacao(e.target.value)} />
                  </div>

                  {msg && (
                    <p
                      className="text-sm px-3 py-2 rounded"
                      style={{
                        background: msg.tipo === "ok" ? "var(--ntk-ok-bg)" : "var(--ntk-bad-bg)",
                        color: msg.tipo === "ok" ? "var(--ntk-verde)" : "var(--ntk-vermelho)",
                      }}
                    >
                      {msg.texto}
                    </p>
                  )}
                  <button type="submit" disabled={enviando} className="ntk-btn-primary py-3 text-sm">
                    {enviando ? "Enviando..." : dados.retornoSetor ? `Reenviar para ${dados.retornoSetor}` : "Reenviar para aprovação"}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
