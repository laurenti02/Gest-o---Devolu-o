"use client";

import { useState, FormEvent } from "react";
import Link from "next/link";
import { MarcaNTK } from "@/components/MarcaNTK";

const CAMPOS_INICIAIS = {
  empresa: "",
  cnpj: "",
  nomeSolicitante: "",
  responsavelRegional: "",
  nfOrigem: "",
  valor: "",
  motivo: "",
};

const MOTIVOS = [
  "Acordo Comercial",
  "Arrependimento",
  "Envio Incorreto",
  "Faturamento Incorreto - Fiscal",
  "Item Faltante",
  "Pedido Incorreto",
  "Produto Avariado",
  "Refaturamento - Dados Cadastrais Incorretos",
  "Retorno Transportadora - Falha na entrega",
];

export default function PaginaInicial() {
  const [campos, setCampos] = useState(CAMPOS_INICIAIS);
  const [motivoOutro, setMotivoOutro] = useState(false);
  const [motivoOutroTexto, setMotivoOutroTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [protocolo, setProtocolo] = useState<string | null>(null);
  const [buscaProtocolo, setBuscaProtocolo] = useState("");
  const [arquivoNf, setArquivoNf] = useState<File | null>(null);
  const [inputKey, setInputKey] = useState(0);

  function atualizar(campo: keyof typeof CAMPOS_INICIAIS, valor: string) {
    setCampos((c) => ({ ...c, [campo]: valor }));
    setErro(null);
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    if (!campos.motivo.trim()) {
      setErro("Escolha o motivo da devolução.");
      return;
    }
    if (!arquivoNf) {
      setErro("Anexe a NF de devolução (PDF, XML ou imagem) no início do formulário.");
      return;
    }
    setEnviando(true);
    try {
      const corpo = new FormData();
      for (const [k, v] of Object.entries(campos)) corpo.append(k, v);
      corpo.append("arquivo", arquivoNf);
      const resp = await fetch("/api/solicitacoes", { method: "POST", body: corpo });
      const dados = await resp.json();
      if (!resp.ok) {
        setErro(dados.erro || "Não foi possível registrar a solicitação.");
        return;
      }
      setProtocolo(dados.protocolo);
      setCampos(CAMPOS_INICIAIS);
      setArquivoNf(null);
      setInputKey((k) => k + 1);
      setMotivoOutro(false);
      setMotivoOutroTexto("");
    } catch {
      setErro("Falha de conexão. Verifique sua internet e tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  if (protocolo) {
    return (
      <main className="flex-1 flex items-center justify-center px-4">
        <div className="ntk-card p-8 max-w-md w-full text-center">
          <MarcaNTK subtitulo="Controle de Devoluções" />
          <div className="mt-6 mb-2 text-sm uppercase tracking-wide font-mono" style={{ color: "var(--ntk-verde)" }}>
            Solicitação registrada
          </div>
          <div className="font-display text-3xl font-bold mb-1">{protocolo}</div>
          <p className="text-sm text-neutral-600 mt-3">
            Guarde este número de protocolo. Ele será usado para consultar o andamento. Se a
            solicitação precisar de correção, ela voltará para você neste mesmo protocolo.
          </p>
          <div className="flex flex-col gap-2 mt-6">
            <Link href={`/protocolo/${protocolo}`} className="ntk-btn-primary py-2.5 px-4 text-sm text-center">
              Acompanhar este protocolo
            </Link>
            <button onClick={() => setProtocolo(null)} className="ntk-btn-outline py-2.5 px-4 text-sm">
              Registrar nova solicitação
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 px-4 py-8">
      <div className="max-w-xl mx-auto">
        <div className="flex flex-col gap-3 mb-5">
          <MarcaNTK subtitulo="Controle de Devoluções" />
          <div className="flex items-center justify-end flex-wrap gap-x-5 gap-y-1">
            <Link
              href="/refaturamento"
              className="text-sm font-medium underline underline-offset-4"
              style={{ color: "var(--ntk-laranja-forte)" }}
            >
              Solicitar refaturamento
            </Link>
            <Link
              href="/ja-solicitei"
              className="text-sm font-medium underline underline-offset-4"
              style={{ color: "var(--ntk-laranja-forte)" }}
            >
              Já solicitei
            </Link>
            <Link
              href="/planner"
              className="text-sm font-medium underline underline-offset-4"
              style={{ color: "var(--ntk-preto)" }}
            >
              Planner
            </Link>
            <Link
              href="/login"
              className="text-sm font-medium underline underline-offset-4"
              style={{ color: "var(--ntk-preto)" }}
            >
              Acesso interno
            </Link>
          </div>
        </div>

        <div className="ntk-hero mb-5">
          <span className="ntk-hero-pill">Atendimento Nautika</span>
          <h2>Solicite sua devolução.</h2>
          <p>Registre a solicitação, receba o protocolo e acompanhe cada etapa.</p>
        </div>

        <div className="ntk-card p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold mb-1">Solicitar devolução</h1>
          <p className="text-sm text-neutral-600 mb-6">
            Preencha os dados abaixo para registrar a solicitação e gerar o protocolo.
          </p>

          <form onSubmit={enviar} className="flex flex-col gap-4">
            <div>
              <label className="text-sm font-medium block mb-1">
                NF de devolução (PDF, XML ou imagem) <span style={{ color: "var(--ntk-vermelho)" }}>*</span>
              </label>
              <input
                key={inputKey}
                type="file"
                accept=".pdf,.xml,.png,.jpg,.jpeg"
                className="ntk-input"
                onChange={(e) => {
                  setArquivoNf(e.target.files?.[0] || null);
                  setErro(null);
                }}
              />
              <p className="text-xs text-neutral-500 mt-1">Anexe a nota logo aqui, junto com a solicitação. Tamanho máximo: 15 MB.</p>
            </div>
            <Campo label="Nome da empresa" valor={campos.empresa} onChange={(v) => atualizar("empresa", v)} />
            <Campo label="CNPJ" valor={campos.cnpj} onChange={(v) => atualizar("cnpj", v)} placeholder="00.000.000/0000-00" />
            <Campo label="Nome do solicitante" valor={campos.nomeSolicitante} onChange={(v) => atualizar("nomeSolicitante", v)} />
            <Campo label="Responsável regional" valor={campos.responsavelRegional} onChange={(v) => atualizar("responsavelRegional", v)} />
            <Campo label="NF de origem" valor={campos.nfOrigem} onChange={(v) => atualizar("nfOrigem", v)} />
            <Campo
              label="Valor da nota de devolução (R$)"
              valor={campos.valor}
              onChange={(v) => atualizar("valor", v)}
              tipo="number"
            />
            <fieldset>
              <legend className="text-sm font-medium mb-2">
                Motivo da devolução <span style={{ color: "var(--ntk-vermelho)" }}>*</span>
              </legend>
              <div className="flex flex-col gap-2">
                {MOTIVOS.map((m) => (
                  <label key={m} className="flex items-center gap-3 text-sm cursor-pointer">
                    <input
                      type="radio"
                      name="motivo"
                      className="accent-[var(--ntk-laranja)] w-4 h-4"
                      checked={!motivoOutro && campos.motivo === m}
                      onChange={() => {
                        setMotivoOutro(false);
                        atualizar("motivo", m);
                      }}
                    />
                    {m}
                  </label>
                ))}
                <label className="flex items-center gap-3 text-sm cursor-pointer">
                  <input
                    type="radio"
                    name="motivo"
                    className="accent-[var(--ntk-laranja)] w-4 h-4"
                    checked={motivoOutro}
                    onChange={() => {
                      setMotivoOutro(true);
                      atualizar("motivo", motivoOutroTexto.trim() ? `Outro: ${motivoOutroTexto.trim()}` : "");
                    }}
                  />
                  Outro
                </label>
                {motivoOutro && (
                  <input
                    className="ntk-input"
                    placeholder="Descreva o motivo"
                    value={motivoOutroTexto}
                    onChange={(e) => {
                      setMotivoOutroTexto(e.target.value);
                      atualizar("motivo", e.target.value.trim() ? `Outro: ${e.target.value.trim()}` : "");
                    }}
                    autoFocus
                  />
                )}
              </div>
            </fieldset>

            {erro && (
              <div
                className="text-sm px-3 py-2 rounded"
                style={{ background: "var(--ntk-bad-bg)", color: "var(--ntk-vermelho)" }}
              >
                {erro}
              </div>
            )}

            <button type="submit" disabled={enviando} className="ntk-btn-primary py-3 mt-2 text-sm">
              {enviando ? "Enviando..." : "Registrar solicitação"}
            </button>
          </form>
        </div>

        <div className="ntk-card p-5 mt-4">
          <p className="text-xs text-neutral-500 mb-2">Já tem um protocolo?</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (buscaProtocolo.trim()) window.location.href = `/protocolo/${buscaProtocolo.trim().toUpperCase()}`;
            }}
            className="flex gap-2"
          >
            <input
              className="ntk-input"
              placeholder="DEV-2026-000123"
              value={buscaProtocolo}
              onChange={(e) => setBuscaProtocolo(e.target.value)}
            />
            <button className="ntk-btn-outline px-4 text-sm whitespace-nowrap">Consultar</button>
          </form>
        </div>
      </div>
    </main>
  );
}

function Campo({
  label,
  valor,
  onChange,
  placeholder,
  tipo = "text",
}: {
  label: string;
  valor: string;
  onChange: (v: string) => void;
  placeholder?: string;
  tipo?: string;
}) {
  return (
    <div>
      <label className="text-sm font-medium block mb-1">{label}</label>
      <input
        className="ntk-input"
        type={tipo}
        step={tipo === "number" ? "0.01" : undefined}
        min={tipo === "number" ? "0" : undefined}
        value={valor}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        required
      />
    </div>
  );
}
