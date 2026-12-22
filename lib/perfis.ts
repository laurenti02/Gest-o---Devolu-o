export const PERFIS_ADM = ["admin"];
// coordenador_fiscal = gerente; só lê o Refaturamento
export const PERFIS_APROVACAO = ["admin", "diretoria", "gerente", "coordenador_fiscal"];
// Quem decide (aprova ou retorna) as solicitações: basta UM deles
export const PERFIS_DECISORES = [
  "admin",
  "diretoria",
  "gerente",
  "coordenador_fiscal",
  "validacao_nfd",
  "coleta",
  "logistica",
  "recebimento",
  "entrada_nfd",
  "financeiro",
];
// Quem enxerga a fila de aprovações (decisores + quem já acompanha)
export const PERFIS_VER_APROVACOES = [...new Set([...PERFIS_APROVACAO, ...PERFIS_DECISORES])];
// Refaturamento: quem aprova/retorna na aprovação (ADM + setores do fluxo)
export const PERFIS_REFAT_DECISORES = ["admin", "recebimento", "entrada_nfd", "validacao_nfd", "financeiro"];
export const PERFIS_REFATURAMENTO_LEITURA = ["coordenador_fiscal"];
export const PERFIS_SETOR = [
  "validacao_nfd",
  "coleta",
  "logistica",
  "recebimento",
  "entrada_nfd",
  "financeiro",
];
