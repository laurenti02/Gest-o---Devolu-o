"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { MarcaNTK } from "@/components/MarcaNTK";
import { MOTIVOS_REFATURAMENTO } from "@/lib/motivos";

type StatusPublico = {
  protocolo: string;
  clienteOriginal: string;
  valor: number;
  status: string;
  statusLabel: string;
  etapaAtual: string | null;
  etapaLabel: string | null;
  criadoEm: string;
  retornada: boolean;
  motivoRetorno: string | null;
  retornoEtapa: string | null;
  dadosParaCorrecao: Record<string, string> | null;
};

const ETAPAS_ORDEM = ["recebimento", "fiscal", "financeiro", "concluido"];

export default function StatusProtocoloRefaturamento() {
  const params = useParams<{ protocolo: string }>();
  const [dados, setDados] = useState<StatusPublico | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const [edicao, setEdicao] = useState<Record<string, string>>({});
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [observacao, setObservacao] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  function carregar() {
    fetch(`/api/refaturamento/${params.protocolo}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.erro || "Não encontrado.");
        setDados(j);
        if (j.dadosParaCorrecao) setEdicao(j.dadosParaCorrecao);
      })
      .catch((e) => setErro(e.message));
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
      const resp = await fetch(`/api/refaturamento/${params.protocolo}/reenviar`, { method: "POST", body: form });
      const json = await resp.json();
      if (!resp.ok) {
        setMsg({ tipo: "erro", texto: json.erro || "Não foi possível reenviar." });
        return;
      }
      setMsg({ tipo: "ok", texto: "Solicitação corrigida e reenviada." });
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
    <main className="flex-1 flex items-center justify-center px-4 py-10">
      <div className="ntk-card p-8 max-w-lg w-full">
        <MarcaNTK subtitulo="Refaturamento" />
        {erro && (
          <div className="mt-6 text-sm px-3 py-2 rounded" style={{ background: "var(--ntk-bad-bg)", color: "var(--ntk-vermelho)" }}>
            {erro}
          </div>
        )}
        {dados && (
          <>
            <div className="mt-6 mb-1 font-mono text-sm text-neutral-500">{dados.protocolo}</div>
            <h1 className="font-display text-2xl font-bold mb-4">{dados.clienteOriginal}</h1>

            <div className="flex items-center gap-2 mb-5">
              <span className="ntk-tag" style={{ color: dados.status === "reprovado" ? "var(--ntk-vermelho)" : "var(--ntk-laranja-forte)" }}>
                {dados.statusLabel}
              </span>
              {dados.etapaLabel && <span className="ntk-tag" style={{ color: "var(--ntk-preto)" }}>{dados.etapaLabel}</span>}
            </div>

            {dados.status === "aprovado" && (
              <div className="flex items-center gap-1 mb-6">
                {ETAPAS_ORDEM.map((et, i) => {
                  const idxAtual = ETAPAS_ORDEM.indexOf(dados.etapaAtual || "");
                  const feito = i < idxAtual || dados.etapaAtual === "concluido";
                  const atual = et === dados.etapaAtual;
                  return (
                    <div key={et} className="flex-1 flex flex-col items-center gap-1">
                      <div
                        className="w-full h-1.5 rounded-full"
                        style={{ background: feito || atual ? "var(--ntk-laranja)" : "var(--ntk-borda)" }}
                      />
                      <span className="text-[10px] uppercase font-mono text-neutral-500">{et}</span>
                    </div>
                  );
                })}
              </div>
            )}

            <dl className="text-sm grid grid-cols-2 gap-y-1">
              <dt className="text-neutral-500">Valor</dt>
              <dd className="text-right">{dados.valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</dd>
              <dt className="text-neutral-500">Aberta em</dt>
              <dd className="text-right">{new Date(dados.criadoEm).toLocaleDateString("pt-BR")}</dd>
            </dl>

            {dados.retornada && dados.dadosParaCorrecao && (
              <form onSubmit={reenviar} className="mt-5 flex flex-col gap-3">
                <div className="text-sm px-3 py-3 rounded" style={{ background: "var(--ntk-warn-bg, #fce3d2)", color: "var(--ntk-laranja-forte)" }}>
                  <p className="font-semibold mb-1">Solicitação retornada para correção{dados.retornoEtapa ? ` (${dados.retornoEtapa})` : ""}</p>
                  <p style={{ color: "var(--ntk-preto)" }}>{dados.motivoRetorno || "Revise os dados e a NF e reenvie."}</p>
                </div>

                {[
                  ["solicitante", "Solicitante"],
                  ["setorSolicitante", "Regional Responsável"],
                  ["clienteOriginal", "Cliente (nota original)"],
                  ["cnpjOriginal", "CNPJ (nota original)"],
                  ["notaFiscalOriginal", "Nota fiscal original"],
                  ["valor", "Valor da nota (R$)"],
                ].map(([campo, rotulo]) => (
                  <div key={campo}>
                    <label className="text-sm font-medium block mb-1">{rotulo}</label>
                    <input className="ntk-input" value={edicao[campo] ?? ""} onChange={(e) => setEdicao((d) => ({ ...d, [campo]: e.target.value }))} required />
                  </div>
                ))}
                <div>
                  <label className="text-sm font-medium block mb-1">A mercadoria já saiu da empresa?</label>
                  <div className="flex gap-5">
                    {[["nao", "Não"], ["sim", "Sim"]].map(([v, r]) => (
                      <label key={v} className="flex items-center gap-2 text-sm">
                        <input type="radio" name="mercadoriaSaiu" checked={edicao.mercadoriaSaiu === v} onChange={() => setEdicao((d) => ({ ...d, mercadoriaSaiu: v }))} /> {r}
                      </label>
                    ))}
                  </div>
                </div>
                {[["novoDestinatario", "Novo destinatário (se houver troca)"], ["novoCnpj", "Novo CNPJ (se houver troca)"]].map(([campo, rotulo]) => (
                  <div key={campo}>
                    <label className="text-sm font-medium block mb-1">{rotulo}</label>
                    <input className="ntk-input" value={edicao[campo] ?? ""} onChange={(e) => setEdicao((d) => ({ ...d, [campo]: e.target.value }))} />
                  </div>
                ))}
                <div>
                  <label className="text-sm font-medium block mb-1">Motivo do refaturamento</label>
                  <select className="ntk-input" value={edicao.motivo ?? ""} onChange={(e) => setEdicao((d) => ({ ...d, motivo: e.target.value }))} required>
                    <option value="">Selecione</option>
                    {MOTIVOS_REFATURAMENTO.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">Descrição do Motivo</label>
                  <textarea className="ntk-input" rows={3} value={edicao.descricaoMotivo ?? ""} onChange={(e) => setEdicao((d) => ({ ...d, descricaoMotivo: e.target.value }))} required />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">Trocar a Nota Fiscal de origem (opcional)</label>
                  <input type="file" accept=".pdf,.xml,.png,.jpg,.jpeg" className="ntk-input" onChange={(e) => setArquivo(e.target.files?.[0] || null)} />
                  <p className="text-xs text-neutral-500 mt-1">Se não enviar um arquivo novo, a NF anterior é mantida. Máximo: 4 MB.</p>
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">Mensagem para quem vai analisar (opcional)</label>
                  <textarea className="ntk-input" value={observacao} onChange={(e) => setObservacao(e.target.value)} />
                </div>
                {msg && (
                  <p className="text-sm px-3 py-2 rounded" style={{ background: msg.tipo === "ok" ? "var(--ntk-ok-bg)" : "var(--ntk-bad-bg)", color: msg.tipo === "ok" ? "var(--ntk-verde)" : "var(--ntk-vermelho)" }}>
                    {msg.texto}
                  </p>
                )}
                <button type="submit" disabled={enviando} className="ntk-btn-primary py-3 text-sm">
                  {enviando ? "Enviando..." : dados.retornoEtapa ? `Reenviar para ${dados.retornoEtapa}` : "Reenviar para aprovação"}
                </button>
              </form>
            )}

            <Link href="/refaturamento" className="text-sm underline underline-offset-4 mt-6 inline-block" style={{ color: "var(--ntk-laranja-forte)" }}>
              ← Nova solicitação
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
