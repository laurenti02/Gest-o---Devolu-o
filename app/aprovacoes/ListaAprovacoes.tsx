"use client";

import { useState } from "react";

type Decisao = { aprovadorEmail: string; aprovadorNome: string; decisao: string; comentario: string | null };
type Solicitacao = {
  id: number;
  protocolo: string;
  empresa: string;
  cnpj: string;
  nomeSolicitante: string;
  responsavelRegional: string;
  nfOrigem: string;
  valor: number;
  motivo: string;
  descricaoMotivo?: string | null;
  tipoFrete?: string | null;
  localMercadoria?: string | null;
  criadoEm: string;
  decisoes: Decisao[];
  anexo: { arquivoNome: string; arquivoPath: string; inconsistencias: string[] } | null;
};

export function ListaAprovacoes({
  solicitacoesIniciais,
  emailUsuario,
  podeDecidir,
}: {
  solicitacoesIniciais: Solicitacao[];
  emailUsuario: string;
  podeDecidir: boolean;
}) {
  const [lista, setLista] = useState(solicitacoesIniciais);
  const [comentarios, setComentarios] = useState<Record<number, string>>({});
  const [processando, setProcessando] = useState<number | null>(null);
  const [mensagem, setMensagem] = useState<Record<number, string>>({});

  async function decidir(id: number, decisao: "aprovado" | "retornado") {
    if (decisao === "retornado" && !(comentarios[id] || "").trim()) {
      setMensagem((m) => ({ ...m, [id]: "Para retornar ao solicitante, escreva no comentário o que precisa ser corrigido." }));
      return;
    }
    setMensagem((m) => ({ ...m, [id]: "" }));
    setProcessando(id);
    try {
      const resp = await fetch("/api/aprovacoes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ solicitacaoId: id, decisao, comentario: comentarios[id] || "" }),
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
      {lista.map((s) => {
        return (
          <div key={s.id} className="ntk-card p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="font-mono text-sm font-bold">{s.protocolo}</span>
              <span className="font-display font-bold">
                {s.valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
              </span>
            </div>
            <dl className="text-sm grid grid-cols-2 gap-y-1 mb-3">
              <dt className="text-neutral-500">Empresa</dt>
              <dd className="text-right">{s.empresa}</dd>
              <dt className="text-neutral-500">CNPJ</dt>
              <dd className="text-right">{s.cnpj}</dd>
              <dt className="text-neutral-500">Solicitante</dt>
              <dd className="text-right">{s.nomeSolicitante}</dd>
              <dt className="text-neutral-500">Regional</dt>
              <dd className="text-right">{s.responsavelRegional}</dd>
              <dt className="text-neutral-500">NF de origem</dt>
              <dd className="text-right">{s.nfOrigem}</dd>
              {s.tipoFrete && (<><dt className="text-neutral-500">Tipo de frete</dt><dd className="text-right">{s.tipoFrete}</dd></>)}
              {s.localMercadoria && (<><dt className="text-neutral-500">Mercadoria</dt><dd className="text-right">{s.localMercadoria}</dd></>)}
            </dl>
            <div className="text-sm text-neutral-700 border-t pt-2 mb-3" style={{ borderColor: "var(--ntk-borda)" }}>
              <p className="font-medium">{s.motivo}</p>
              {s.descricaoMotivo && <p className="text-neutral-600 mt-1">{s.descricaoMotivo}</p>}
            </div>

            <div className="mb-3 text-sm">
              {s.anexo ? (
                <a href={s.anexo.arquivoPath} target="_blank" rel="noreferrer" className="underline underline-offset-4 font-medium" style={{ color: "var(--ntk-laranja-forte)" }}>
                  Ver NF de devolução anexada ({s.anexo.arquivoNome})
                </a>
              ) : (
                <span className="text-neutral-500">Sem NF anexada.</span>
              )}
              {s.anexo && s.anexo.inconsistencias.length > 0 && (
                <ul className="mt-1 text-xs list-disc pl-5" style={{ color: "var(--ntk-vermelho)" }}>
                  {s.anexo.inconsistencias.map((i, k) => (
                    <li key={k}>{i}</li>
                  ))}
                </ul>
              )}
            </div>

            {!podeDecidir ? (
              <p className="text-xs text-neutral-500">Somente ADM, Diretoria ou Gerência decidem. Você pode acompanhar a fila.</p>
            ) : (
              <>
                <textarea
                  className="ntk-input text-sm mb-2"
                  placeholder="Comentário (obrigatório para retornar ao solicitante)"
                  value={comentarios[s.id] || ""}
                  onChange={(e) => setComentarios((c) => ({ ...c, [s.id]: e.target.value }))}
                />
                {mensagem[s.id] && (
                  <p className="text-xs mb-2" style={{ color: "var(--ntk-vermelho)" }}>
                    {mensagem[s.id]}
                  </p>
                )}
                <div className="flex gap-2">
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
                  >
                    Retornar ao solicitante
                  </button>
                </div>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
