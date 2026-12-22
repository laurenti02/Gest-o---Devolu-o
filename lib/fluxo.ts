// Definição central do fluxo por setor, SLAs e helpers de protocolo/prazo

export const ETAPAS_FLUXO = [
  // A 1ª etapa nasce quando Diretoria ou Gerente aprova: a solicitação vem direto para o ADM.
  { setor: "adm", ordem: 1, label: "ADM — Direcionamento", prazoHorasUteis: 4 },
  { setor: "validacao_nfd", ordem: 2, label: "Validação NFD", prazoHorasUteis: 8 },
  { setor: "retorno_adm", ordem: 3, label: "Retorno ADM", prazoHorasUteis: 4 },
  { setor: "transportes", ordem: 4, label: "Transportes (Coleta/Entrega)", prazoHorasUteis: 24 },
  { setor: "recebimento", ordem: 5, label: "Recebimento", prazoHorasUteis: 24 },
  { setor: "financeiro", ordem: 6, label: "Financeiro", prazoHorasUteis: 24 },
] as const;

// O perfil "coleta" cuida da etapa "transportes"; nos demais, perfil e etapa têm o mesmo nome.
export function setorDoPerfil(perfil: string): string {
  // coleta atua em "transportes"; Entrada NFD (Fiscal) atua na etapa Validação NFD
  if (perfil === "coleta" || perfil === "logistica") return "transportes";
  if (perfil === "entrada_nfd") return "validacao_nfd";
  return perfil;
}

export const SETOR_LABEL: Record<string, string> = {
  adm: "ADM — Direcionamento",
  validacao_nfd: "Validação NFD",
  retorno_adm: "Retorno ADM",
  transportes: "Logística / Transportes",
  recebimento: "Recebimento",
  financeiro: "Financeiro",
  entrada_nfd: "Entrada da NFD",
  admin: "Administrador",
  diretoria: "Diretoria",
  gerente: "Gerente",
  coordenador_fiscal: "Gerente",
  coleta: "Coleta",
};

export const STATUS_LABEL: Record<string, string> = {
  aguardando_aprovacao: "Aguardando aprovação",
  aprovado: "Aprovado",
  reprovado: "Reprovado",
  retornado_solicitante: "Retornada ao solicitante",
  em_andamento: "Em andamento",
  concluido: "Concluído",
};

// Status em que a solicitação ainda NÃO foi aprovada
export const STATUS_NAO_APROVADOS = ["aguardando_aprovacao", "reprovado", "retornado_solicitante"];
// Status "devolvida" (antigo reprovado + novo retorno ao solicitante)
export const STATUS_DEVOLVIDOS = ["reprovado", "retornado_solicitante"];

export function gerarProtocolo(id: number): string {
  const ano = new Date().getFullYear();
  return `DEV-${ano}-${String(id).padStart(6, "0")}`;
}

// Soma horas úteis (seg-sex, 08h-18h) a partir de agora, retorna ISO string do prazo limite
export function calcularPrazoLimite(horasUteis: number, referencia = new Date()): string {
  let restante = horasUteis;
  const data = new Date(referencia);

  // normaliza para dentro do expediente
  const normalizar = (d: Date) => {
    const dia = d.getDay();
    if (dia === 0) { d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0); }
    if (dia === 6) { d.setDate(d.getDate() + 2); d.setHours(8, 0, 0, 0); }
    if (d.getHours() < 8) d.setHours(8, 0, 0, 0);
    if (d.getHours() >= 18) { d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0); }
  };
  normalizar(data);

  while (restante > 0) {
    const fimDoDia = new Date(data);
    fimDoDia.setHours(18, 0, 0, 0);
    const horasDisponiveisHoje = (fimDoDia.getTime() - data.getTime()) / 3600000;

    if (restante <= horasDisponiveisHoje) {
      data.setTime(data.getTime() + restante * 3600000);
      restante = 0;
    } else {
      restante -= horasDisponiveisHoje;
      data.setDate(data.getDate() + 1);
      data.setHours(8, 0, 0, 0);
      normalizar(data);
    }
  }
  return data.toISOString();
}

export function estaAtrasado(prazoLimite: string | null, status: string): boolean {
  if (!prazoLimite || status === "concluido" || status === "bloqueado") return false;
  return new Date(prazoLimite).getTime() < Date.now();
}
