"use client";

import { useState, FormEvent } from "react";
import Link from "next/link";
import { MarcaNTK } from "@/components/MarcaNTK";
import { MOTIVOS_REFATURAMENTO } from "@/lib/motivos";

const TAMANHO_MAX_MB = 4;

const CAMPOS_INICIAIS = {
  solicitante: "",
  setorSolicitante: "",
  clienteOriginal: "",
  cnpjOriginal: "",
  notaFiscalOriginal: "",
  valor: "",
  mercadoriaSaiu: "",
  novoDestinatario: "",
  novoCnpj: "",
  motivo: "",
  descricaoMotivo: "",
};

export default function PaginaRefaturamento() {
  const [campos, setCampos] = useState(CAMPOS_INICIAIS);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [protocolo, setProtocolo] = useState<string | null>(null);
  const [arquivoNf, setArquivoNf] = useState<File | null>(null);
  const [inputKey, setInputKey] = useState(0);
  const [buscaProtocolo, setBuscaProtocolo] = useState("");

  function atualizar(campo: keyof typeof CAMPOS_INICIAIS, valor: string) {
    setCampos((c) => ({ ...c, [campo]: valor }));
  }

  const arquivoGrande = !!arquivoNf && arquivoNf.size > TAMANHO_MAX_MB * 1024 * 1024;
  // Só libera o envio com tudo preenchido (novo destinatário/CNPJ só quando há troca)
  const { novoDestinatario: _nd, novoCnpj: _nc, ...obrigatorios } = campos;
  void _nd; void _nc;
  const completo = Object.values(obrigatorios).every((v) => v.trim() !== "") && !!arquivoNf && !arquivoGrande;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    if (!completo || !arquivoNf) {
      setErro("Preencha todas as informações e anexe a Nota Fiscal de origem.");
      return;
    }
    setEnviando(true);
    try {
      const corpo = new FormData();
      for (const [k, v] of Object.entries(campos)) corpo.append(k, v);
      corpo.append("arquivo", arquivoNf);
      const resp = await fetch("/api/refaturamento", { method: "POST", body: corpo });
      const dados = await resp.json();
      if (!resp.ok) {
        setErro(dados.erro || "Não foi possível registrar a solicitação.");
        return;
      }
      setProtocolo(dados.protocolo);
      setCampos(CAMPOS_INICIAIS);
      setArquivoNf(null);
      setInputKey((k) => k + 1);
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
          <MarcaNTK subtitulo="Refaturamento" />
          <div className="mt-6 mb-2 text-sm uppercase tracking-wide font-mono" style={{ color: "var(--ntk-verde)" }}>
            Solicitação registrada
          </div>
          <div className="font-display text-3xl font-bold mb-1">{protocolo}</div>
          <p className="text-sm text-neutral-600 mt-3">
            Guarde este número de protocolo. Ele será usado para consultar o andamento pelas
            etapas: ADM → Recebimento → Fiscal → Financeiro.
          </p>
          <div className="flex flex-col gap-2 mt-6">
            <Link href={`/refaturamento/protocolo/${protocolo}`} className="ntk-btn-primary py-2.5 px-4 text-sm text-center">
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
          <MarcaNTK subtitulo="Refaturamento" />
          <div className="flex items-center justify-end flex-wrap gap-x-5 gap-y-1">
            <Link
              href="/"
              className="text-sm font-medium underline underline-offset-4"
              style={{ color: "var(--ntk-laranja-forte)" }}
            >
              Solicitar devolução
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
          <h2>Solicite seu refaturamento.</h2>
          <p>A solicitação passa pela aprovação do ADM e segue por Recebimento, Fiscal e Financeiro.</p>
        </div>

        <div className="ntk-card p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold mb-1">Solicitar refaturamento</h1>
          <p className="text-sm text-neutral-600 mb-6">
            Preencha os dados da nota original. A solicitação passa pela aprovação do ADM e
            depois segue por Recebimento, Fiscal e Financeiro até a emissão da nova nota.
          </p>

          <form onSubmit={enviar} className="flex flex-col gap-4">
            <Campo label="Solicitante" valor={campos.solicitante} onChange={(v) => atualizar("solicitante", v)} />
            <Campo label="Regional Responsável" valor={campos.setorSolicitante} onChange={(v) => atualizar("setorSolicitante", v)} placeholder="Ex.: Regional Sul" />
            <Campo label="Cliente (nota original)" valor={campos.clienteOriginal} onChange={(v) => atualizar("clienteOriginal", v)} />
            <Campo label="CNPJ (nota original)" valor={campos.cnpjOriginal} onChange={(v) => atualizar("cnpjOriginal", v)} placeholder="00.000.000/0000-00" />
            <Campo label="Nota fiscal original" valor={campos.notaFiscalOriginal} onChange={(v) => atualizar("notaFiscalOriginal", v)} />
            <Campo label="Valor da nota (R$)" valor={campos.valor} onChange={(v) => atualizar("valor", v)} tipo="number" />

            <div>
              <label className="text-sm font-medium block mb-1">A mercadoria já saiu da empresa?</label>
              <div className="flex gap-5 mt-1">
                <label className="flex items-center gap-2 text-sm">
                  <input type="radio" name="mercadoriaSaiu" value="nao" checked={campos.mercadoriaSaiu === "nao"} onChange={() => atualizar("mercadoriaSaiu", "nao")} required /> Não
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="radio" name="mercadoriaSaiu" value="sim" checked={campos.mercadoriaSaiu === "sim"} onChange={() => atualizar("mercadoriaSaiu", "sim")} /> Sim
                </label>
              </div>
              <p className="text-xs text-neutral-500 mt-1">Define se será cancelamento direto ou recusa/devolução registrada.</p>
            </div>

            <Campo label="Novo destinatário (se houver troca)" valor={campos.novoDestinatario} onChange={(v) => atualizar("novoDestinatario", v)} placeholder="Deixe em branco se não muda" obrigatorio={false} />
            <Campo label="Novo CNPJ (se houver troca)" valor={campos.novoCnpj} onChange={(v) => atualizar("novoCnpj", v)} placeholder="Deixe em branco se não muda" obrigatorio={false} />

            <fieldset>
              <legend className="text-sm font-medium mb-2">
                Motivo do refaturamento <span style={{ color: "var(--ntk-vermelho)" }}>*</span>
              </legend>
              <div className="flex flex-col gap-2">
                {MOTIVOS_REFATURAMENTO.map((m) => (
                  <label key={m} className="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="radio" name="motivo" checked={campos.motivo === m} onChange={() => atualizar("motivo", m)} /> {m}
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <label className="text-sm font-medium block mb-1">
                Descrição do Motivo <span style={{ color: "var(--ntk-vermelho)" }}>*</span>
              </label>
              <textarea
                className="ntk-input min-h-[100px]"
                value={campos.descricaoMotivo}
                onChange={(e) => atualizar("descricaoMotivo", e.target.value)}
                placeholder="Explique o que aconteceu e o que precisa ser corrigido na nota"
              />
            </div>

            <div>
              <label className="text-sm font-medium block mb-1">
                Nota Fiscal de origem (PDF, XML ou imagem) <span style={{ color: "var(--ntk-vermelho)" }}>*</span>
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
              <p className="text-xs text-neutral-500 mt-1">Tamanho máximo: {TAMANHO_MAX_MB} MB.</p>
              {arquivoGrande && (
                <p className="text-xs mt-1" style={{ color: "var(--ntk-vermelho)" }}>
                  Este arquivo passa de {TAMANHO_MAX_MB} MB. Reduza o PDF (ou envie o XML) e tente de novo.
                </p>
              )}
            </div>

            {erro && (
              <div className="text-sm px-3 py-2 rounded" style={{ background: "var(--ntk-bad-bg)", color: "var(--ntk-vermelho)" }}>
                {erro}
              </div>
            )}

            {!completo && (
              <p className="text-xs text-neutral-500 text-center">Preencha todos os campos obrigatórios e anexe a NF para liberar o envio.</p>
            )}
            <button type="submit" disabled={enviando || !completo} className="ntk-btn-primary py-3 mt-2 text-sm" style={!completo ? { opacity: 0.5, cursor: "not-allowed" } : undefined}>
              {enviando ? "Enviando..." : "Registrar solicitação"}
            </button>
          </form>
        </div>

        <div className="ntk-card p-5 mt-4">
          <p className="text-xs text-neutral-500 mb-2">Já tem um protocolo?</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (buscaProtocolo.trim()) window.location.href = `/refaturamento/protocolo/${buscaProtocolo.trim().toUpperCase()}`;
            }}
            className="flex gap-2"
          >
            <input
              className="ntk-input"
              placeholder="REF-2026-000123"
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
  obrigatorio = true,
}: {
  label: string;
  valor: string;
  onChange: (v: string) => void;
  placeholder?: string;
  tipo?: string;
  obrigatorio?: boolean;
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
        required={obrigatorio}
      />
    </div>
  );
}
