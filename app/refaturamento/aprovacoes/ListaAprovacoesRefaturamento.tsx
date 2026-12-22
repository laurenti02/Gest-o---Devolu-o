"use client";

import { useState } from "react";

type Solicitacao = {
  id: number;
  protocolo: string;
  clienteOriginal: string;
  cnpjOriginal: string;
  solicitante: string;
  setorSolicitante: string;
  notaFiscalOriginal: string;
  valor: number;
  mercadoriaSaiu: string;
  motivo: string;
  descricaoMotivo?: string | null;
  criadoEm: string;
};

export function ListaAprovacoesRefaturamento({
  solicitacoesIniciais,
  somenteLeitura = false,
  anexos = {},
}: {
  solicitacoesIniciais: Solicitacao[];
  somenteLeitura?: boolean;
  anexos?: Record<number, { nome: string; url: string }>;
}) {
  const [lista, setLista] = useState(solicitacoesIniciais);
  const [processando, setProcessando] = useState<number | null>(null);
  const [mensagem, setMensagem] = useState<Record<number, string>>({});
  const [comentarios, setComentarios] = useState<Record<number, string>>({});

  async function decidir(id: number, decisao: "aprovado" | "retornado") {
    if (decisao === "retornado" && !(comentarios[id] || "").trim()) {
      setMensagem((m) => ({ ...m, [id]: "Escreva no campo de comentário o que o solicitante precisa corrigir." }));
      return;
    }
    setProcessando(id);
    try {
      const resp = await fetch("/api/refaturamento/decisao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, decisao, comentario: comentarios[id] || "" }),
      });
      const json = await resp.json();
      if (!resp.ok) {
        setMensagem((m) => ({ ...m, [id]: json.erro }));
        return;
      }
      setLista((l) => l.filter((s) => s.id !== id));
    } finally {
      setProcessando(null);
    }
  }

  if (lista.length === 0) {
    return <p className="text-sm text-neutral-500">Nenhuma solicitação pendente no momento.</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      {lista.map((s) => (
        <div key={s.id} className="ntk-card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="font-mono text-sm font-bold">{s.protocolo}</span>
            <span className="font-display font-bold">
              {s.valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
            </span>
          </div>
          <dl className="text-sm grid grid-cols-2 gap-y-1 mb-3">
            <dt className="text-neutral-500">Cliente</dt>
            <dd className="text-right">{s.clienteOriginal}</dd>
            <dt className="text-neutral-500">CNPJ</dt>
            <dd className="text-right">{s.cnpjOriginal}</dd>
            <dt className="text-neutral-500">Solicitante</dt>
            <dd className="text-right">{s.solicitante} · {s.setorSolicitante}</dd>
            <dt className="text-neutral-500">NF original</dt>
            <dd className="text-right">{s.notaFiscalOriginal}</dd>
            <dt className="text-neutral-500">NF de origem (anexo)</dt>
            <dd className="text-right">
              {anexos[s.id] ? (
                <a href={anexos[s.id].url} target="_blank" rel="noreferrer" className="underline font-medium">Ver NF de origem</a>
              ) : (
                <span className="text-neutral-400">—</span>
              )}
            </dd>
            <dt className="text-neutral-500">Mercadoria saiu?</dt>
            <dd className="text-right">{s.mercadoriaSaiu === "sim" ? "Sim" : "Não"}</dd>
          </dl>
          <div className="text-sm text-neutral-700 border-t pt-2 mb-3" style={{ borderColor: "var(--ntk-borda)" }}>
            <p className="font-medium">{s.motivo}</p>
            {s.descricaoMotivo && <p className="text-neutral-600 mt-1">{s.descricaoMotivo}</p>}
          </div>

          {!somenteLeitura && (
            <>
              <label className="block text-xs font-semibold mb-1">Comentário (obrigatório para retornar ao solicitante)</label>
              <textarea
                className="ntk-input text-sm mb-3"
                placeholder="Motivo da decisão ou orientação para o Recebimento"
                value={comentarios[s.id] || ""}
                onChange={(e) => setComentarios((c) => ({ ...c, [s.id]: e.target.value }))}
              />
            </>
          )}

          {mensagem[s.id] && (
            <p className="text-xs mb-2" style={{ color: "var(--ntk-vermelho)" }}>{mensagem[s.id]}</p>
          )}
          {!somenteLeitura && <div className="flex gap-2">
            <button
              disabled={processando === s.id}
              onClick={() => decidir(s.id, "aprovado")}
              className="ntk-btn-primary px-4 py-2 text-sm"
            >
              Aprovar
            </button>
            <button
              disabled={processando === s.id}
              onClick={() => decidir(s.id, "retornado")}
              className="ntk-btn-outline px-4 py-2 text-sm"
              style={{ borderColor: "var(--ntk-vermelho)", color: "var(--ntk-vermelho)" }}
            >
              Retornar ao solicitante
            </button>
          </div>}
        </div>
      ))}
    </div>
  );
}
