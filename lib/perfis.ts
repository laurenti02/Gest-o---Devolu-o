export const PERFIS_ADM = ["admin"];
// coordenador_fiscal = gerente; só lê o Refaturamento
export const PERFIS_APROVACAO = ["admin", "diretoria", "gerente", "coordenador_fiscal"];
// Quem decide (aprova ou retorna) as solicitações: basta UM deles
export const PERFIS_DECISORES = ["admin", "diretoria", "gerente", "coordenador_fiscal"];
export const PERFIS_REFATURAMENTO_LEITURA = ["coordenador_fiscal"];
export const PERFIS_SETOR = [
  "validacao_nfd",
  "coleta",
  "logistica",
  "recebimento",
  "entrada_nfd",
  "financeiro",
];
