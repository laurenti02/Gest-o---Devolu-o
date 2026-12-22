"use client";

import { useState } from "react";
import { SETOR_LABEL } from "@/lib/fluxo";

type Etapa = {
  id: number;
  setor: string;
  status: string;
  responsavel: string | null;
  comentario: string | null;
  prazoLimite: string | null;
  atrasado: boolean;
  solicitacaoId: number;
  solicitacao:
    | { protocolo: string; empresa: string; valor: number; motivo?: string; descricaoMotivo?: string | null; tipoFrete?: string | null; localMercadoria?: string | null }
    | undefined;
};

type Comentario = { usuario: string; acao: string; comentario: string; criadoEm: string };

const COLUNAS = [
  { status: "pendente", label: "Pendente" },
  { status: "em_andamento", label: "Em andamento" },
  { status: "concluido", label: "Concluído" },
];

export function PainelSetorCliente({
  etapasIniciais,
  comentariosIniciais,
  anexos,
}: {
  etapasIniciais: Etapa[];
  comentariosIniciais: Record<number, Comentario[]>;
  anexos: Record<number, { arquivoNome: string; arquivoPath: string }>;
}) {
  const [historico, setHistorico] = useState(comentariosIniciais);
  const [etapas, setEtapas] = useState(etapasIniciais);
  const [comentarios, setComentarios] = useState<Record<number, string>>({});
  const [processando, setProcessando] = useState<number | null>(null);

  async function salvarComentario(e: Etapa) {
    const texto = (comentarios[e.id] || "").trim();
    if (!texto) return;
    setProcessando(e.id);
    try {
      const resp = await fetch("/api/etapas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ etapaId: e.id, acao: "comentar", comentario: texto }),
      });
      if (resp.ok) {
        setHistorico((h) => ({
          ...h,
          [e.solicitacaoId]: [
            ...(h[e.solicitacaoId] || []),
            { usuario: "Você", acao: `Comentário — ${SETOR_LABEL[e.setor] ?? e.setor}`, comentario: texto, criadoEm: new Date().toISOString() },
          ],
        }));
        setComentarios((c) => ({ ...c, [e.id]: "" }));
      }
    } finally {
      setProcessando(null);
    }
  }

  async function retornar(e: Etapa) {
    const texto = (comentarios[e.id] || "").trim();
    if (!texto) {
      alert("Escreva no campo de comentário o que o solicitante precisa corrigir e clique de novo.");
      return;
    }
    if (!confirm("Retornar esta solicitação ao solicitante para correção?")) return;
    setProcessando(e.id);
    try {
      const resp = await fetch("/api/etapas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ etapaId: e.id, acao: "retornar", comentario: texto }),
      });
      if (resp.ok) {
        setEtapas((lista) => lista.filter((x) => x.id !== e.id));
      } else {
        const j = await resp.json().catch(() => ({}));
        alert(j.erro || "Não foi possível retornar.");
      }
    } finally {
      setProcessando(null);
    }
  }

  async function atualizar(etapaId: number, status: string) {
    setProcessando(etapaId);
    try {
      const resp = await fetch("/api/etapas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ etapaId, status, comentario: comentarios[etapaId] || "" }),
      });
      if (resp.ok) {
        const texto = (comentarios[etapaId] || "").trim();
        const alvo = etapas.find((x) => x.id === etapaId);
        if (texto && alvo) {
          setHistorico((h) => ({
            ...h,
            [alvo.solicitacaoId]: [
              ...(h[alvo.solicitacaoId] || []),
              { usuario: "Você", acao: `Etapa ${alvo.setor}: ${status}`, comentario: texto, criadoEm: new Date().toISOString() },
            ],
          }));
          setComentarios((c) => ({ ...c, [etapaId]: "" }));
        }
        setEtapas((lista) => lista.map((e) => (e.id === etapaId ? { ...e, status } : e)));
      }
    } finally {
      setProcessando(null);
    }
  }

  if (etapas.length === 0) {
    return <p className="text-sm text-neutral-500">Nenhuma etapa neste painel no momento.</p>;
  }

  return (
    <div className="grid sm:grid-cols-3 gap-4">
      {COLUNAS.map((coluna) => (
        <div key={coluna.status}>
          <div className="font-mono text-xs uppercase tracking-wide text-neutral-500 mb-2">
            {coluna.label} ({etapas.filter((e) => e.status === coluna.status).length})
          </div>
          <div className="flex flex-col gap-3">
            {etapas
              .filter((e) => e.status === coluna.status)
              .map((e) => (
                <div key={e.id} className="ntk-card p-4">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono text-xs font-bold">{e.solicitacao?.protocolo}</span>
                    {e.atrasado && (
                      <span className="ntk-tag" style={{ color: "var(--ntk-vermelho)" }}>
                        Atrasado
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-medium">{e.solicitacao?.empresa}</p>
                  <p className="text-xs text-neutral-500 mb-2">{SETOR_LABEL[e.setor] ?? e.setor}</p>
                  {e.solicitacao && (e.solicitacao.motivo || e.solicitacao.tipoFrete || e.solicitacao.localMercadoria) && (
                    <div className="text-xs mb-2 rounded border p-2" style={{ borderColor: "var(--ntk-borda)" }}>
                      {e.solicitacao.motivo && <p><span className="font-semibold">Motivo:</span> {e.solicitacao.motivo}</p>}
                      {e.solicitacao.descricaoMotivo && <p className="text-neutral-600">{e.solicitacao.descricaoMotivo}</p>}
                      {e.solicitacao.tipoFrete && <p><span className="font-semibold">Frete:</span> {e.solicitacao.tipoFrete}</p>}
                      {e.solicitacao.localMercadoria && <p><span className="font-semibold">Mercadoria:</span> {e.solicitacao.localMercadoria}</p>}
                    </div>
                  )}
                  {anexos[e.solicitacaoId] && (
                    <a
                      href={anexos[e.solicitacaoId].arquivoPath}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs underline underline-offset-4 font-medium block mb-2"
                      style={{ color: "var(--ntk-laranja-forte)" }}
                    >
                      Ver NF de devolução
                    </a>
                  )}

                  {(historico[e.solicitacaoId] || []).length > 0 && (
                    <div className="mb-2 rounded border p-2 text-xs" style={{ borderColor: "var(--ntk-borda)", background: "#f8fafc" }}>
                      <p className="font-mono uppercase text-neutral-500 mb-1">Comentários do processo</p>
                      <ul className="flex flex-col gap-1.5">
                        {(historico[e.solicitacaoId] || []).map((c, i) => (
                          <li key={i}>
                            <span className="font-semibold">{c.usuario}</span>
                            <span className="text-neutral-500"> · {c.acao.replace(/^Comentário — /, "")} · {new Date(c.criadoEm).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</span>
                            <br />
                            {c.comentario}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {coluna.status !== "concluido" && (
                    <>
                      <label className="block text-xs font-semibold mb-1">Comentário desta etapa</label>
                      <textarea
                        className="ntk-input text-xs mb-2"
                        placeholder="Escreva aqui o que foi feito ou combinado"
                        value={comentarios[e.id] || ""}
                        onChange={(ev) => setComentarios((c) => ({ ...c, [e.id]: ev.target.value }))}
                      />
                      <div className="flex gap-2 flex-wrap">
                        <button
                          disabled={processando === e.id || !(comentarios[e.id] || "").trim()}
                          onClick={() => salvarComentario(e)}
                          className="ntk-btn-outline px-3 py-1.5 text-xs"
                        >
                          Salvar comentário
                        </button>
                        {coluna.status === "pendente" && (
                          <button
                            disabled={processando === e.id}
                            onClick={() => atualizar(e.id, "em_andamento")}
                            className="ntk-btn-outline px-3 py-1.5 text-xs"
                          >
                            Iniciar
                          </button>
                        )}
                        <button
                          disabled={processando === e.id}
                          onClick={() => retornar(e)}
                          className="ntk-btn-outline px-3 py-1.5 text-xs"
                          style={{ borderColor: "var(--ntk-vermelho)", color: "var(--ntk-vermelho)" }}
                        >
                          Retornar ao solicitante
                        </button>
                        <button
                          disabled={processando === e.id}
                          onClick={() => atualizar(e.id, "concluido")}
                          className="ntk-btn-primary px-3 py-1.5 text-xs"
                        >
                          Concluir e liberar próxima etapa
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}
