"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Pedido = { usuarioId: number; nome: string; email: string; criadoEm: string };
type Usuario = { id: number; nome: string; email: string };

export function ListaSenhasPlanner({ pedidos, usuarios }: { pedidos: Pedido[]; usuarios: Usuario[] }) {
  const router = useRouter();
  const [gerada, setGerada] = useState<{ nome: string; email: string; senha: string } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState<number | null>(null);
  const [busca, setBusca] = useState("");

  async function gerar(usuarioId: number) {
    if (!confirm("Gerar uma nova senha temporária? A senha atual da pessoa deixa de funcionar.")) return;
    setErro(null);
    setCarregando(usuarioId);
    try {
      const r = await fetch("/api/admin/planner-senha", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ usuarioId }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.erro || "Erro ao gerar a senha.");
      setGerada({ nome: j.nome, email: j.email, senha: j.senha });
      router.refresh();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao gerar a senha.");
    } finally {
      setCarregando(null);
    }
  }

  const filtrados = usuarios.filter((u) => (u.nome + " " + u.email).toLowerCase().includes(busca.toLowerCase()));

  return (
    <div className="flex flex-col gap-8">
      {gerada && (
        <div className="ntk-card p-4" style={{ border: "2px solid var(--ntk-laranja-forte)" }}>
          <p className="text-sm mb-1">Senha temporária de <strong>{gerada.nome}</strong> ({gerada.email}):</p>
          <p className="font-mono text-2xl font-bold tracking-wider my-2 select-all">{gerada.senha}</p>
          <p className="text-xs text-neutral-600 mb-2">Ela só aparece agora. Passe para a pessoa e peça para trocar depois de entrar.</p>
          <button className="ntk-btn-outline" onClick={() => navigator.clipboard?.writeText(gerada.senha)}>Copiar senha</button>
        </div>
      )}
      {erro && <p className="text-sm" style={{ color: "var(--ntk-vermelho)" }}>{erro}</p>}

      <section>
        <h2 className="font-display text-lg font-bold mb-2">Pedidos pendentes ({pedidos.length})</h2>
        {pedidos.length === 0 ? (
          <p className="text-sm text-neutral-600">Nenhum pedido no momento.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {pedidos.map((p) => (
              <div key={p.usuarioId} className="ntk-card p-3 flex items-center justify-between gap-3">
                <div>
                  <div className="font-medium">{p.nome}</div>
                  <div className="text-xs text-neutral-600">{p.email} · pedido em {new Date(p.criadoEm).toLocaleString("pt-BR")}</div>
                </div>
                <button className="ntk-btn-primary" disabled={carregando === p.usuarioId} onClick={() => gerar(p.usuarioId)}>
                  {carregando === p.usuarioId ? "Gerando…" : "Gerar senha temporária"}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="font-display text-lg font-bold mb-2">Todos os planners ({usuarios.length})</h2>
        <input className="ntk-input mb-3" placeholder="Buscar por nome ou e-mail" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <div className="flex flex-col gap-2">
          {filtrados.map((u) => (
            <div key={u.id} className="ntk-card p-3 flex items-center justify-between gap-3">
              <div>
                <div className="font-medium">{u.nome}</div>
                <div className="text-xs text-neutral-600">{u.email}</div>
              </div>
              <button className="ntk-btn-outline" disabled={carregando === u.id} onClick={() => gerar(u.id)}>
                Redefinir senha
              </button>
            </div>
          ))}
          {filtrados.length === 0 && <p className="text-sm text-neutral-600">Ninguém encontrado.</p>}
        </div>
      </section>
    </div>
  );
}
