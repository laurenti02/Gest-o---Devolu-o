// Validação dos campos do formulário de devolução (usada no cadastro e no reenvio)
export const CAMPOS_SOLICITACAO = [
  "empresa",
  "cnpj",
  "nomeSolicitante",
  "responsavelRegional",
  "nfOrigem",
  "valor",
  "motivo",
] as const;

export type DadosSolicitacao = {
  empresa: string;
  cnpj: string;
  nomeSolicitante: string;
  responsavelRegional: string;
  nfOrigem: string;
  valor: number;
  motivo: string;
};

export function validarCampos(
  lerCampo: (nome: string) => string | null | undefined
): { erro: string } | { dados: DadosSolicitacao } {
  const t: Record<string, string> = {};
  for (const campo of CAMPOS_SOLICITACAO) {
    const v = lerCampo(campo);
    if (v === undefined || v === null || String(v).trim() === "") {
      return { erro: `Campo obrigatório não preenchido: ${campo}` };
    }
    t[campo] = String(v).trim();
  }
  const valor = Number(t.valor);
  if (Number.isNaN(valor) || valor <= 0) return { erro: "Valor da nota inválido." };
  return {
    dados: {
      empresa: t.empresa,
      cnpj: t.cnpj,
      nomeSolicitante: t.nomeSolicitante,
      responsavelRegional: t.responsavelRegional,
      nfOrigem: t.nfOrigem,
      valor,
      motivo: t.motivo,
    },
  };
}
