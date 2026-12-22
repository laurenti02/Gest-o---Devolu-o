import { pgTable, serial, text, integer, boolean, doublePrecision, timestamp, jsonb } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// Usuários do sistema (ADM, Diretoria, Gerente, setores)
export const usuarios = pgTable("usuarios", {
  id: serial("id").primaryKey(),
  nome: text("nome").notNull(),
  email: text("email").notNull().unique(),
  senhaHash: text("senha_hash").notNull(),
  perfil: text("perfil").notNull(),
  // perfil: admin | diretoria | gerente | coordenador_fiscal | validacao_nfd | coleta | recebimento | entrada_nfd | financeiro | logistica
  ativo: boolean("ativo").notNull().default(true),
  criadoEm: timestamp("criado_em", { mode: "string" }).notNull().default(sql`now()`),
});

// Solicitação de devolução (formulário público)
export const solicitacoes = pgTable("solicitacoes", {
  id: serial("id").primaryKey(),
  protocolo: text("protocolo").notNull().unique(),
  empresa: text("empresa").notNull(),
  cnpj: text("cnpj").notNull(),
  nomeSolicitante: text("nome_solicitante").notNull(),
  responsavelRegional: text("responsavel_regional").notNull(),
  nfOrigem: text("nf_origem").notNull(),
  valor: doublePrecision("valor").notNull(),
  motivo: text("motivo").notNull(),
  descricaoMotivo: text("descricao_motivo"),
  tipoFrete: text("tipo_frete"), // CIF | FOB
  localMercadoria: text("local_mercadoria"), // No cliente | Na NAUTIKA
  etapaRetorno: text("etapa_retorno"), // setor que devolveu ao solicitante (null = devolvida na aprovação)
  // status: aguardando_aprovacao | aprovado | retornado_solicitante | reprovado (antigo) | em_andamento | concluido
  status: text("status").notNull().default("aguardando_aprovacao"),
  etapaAtual: text("etapa_atual"),
  // aguarda_nfd | validacao_nfd | transportes | recebimento | financeiro | concluido
  criadoEm: timestamp("criado_em", { mode: "string" }).notNull().default(sql`now()`),
  atualizadoEm: timestamp("atualizado_em", { mode: "string" }).notNull().default(sql`now()`),
});

// Aprovações iniciais (Diretoria / Gerente / ADM)
export const aprovacoes = pgTable("aprovacoes", {
  id: serial("id").primaryKey(),
  solicitacaoId: integer("solicitacao_id").notNull().references(() => solicitacoes.id),
  aprovadorEmail: text("aprovador_email").notNull(),
  aprovadorNome: text("aprovador_nome").notNull(),
  decisao: text("decisao").notNull(), // aprovado | retornado (reprovado = antigo)
  comentario: text("comentario"),
  criadoEm: timestamp("criado_em", { mode: "string" }).notNull().default(sql`now()`),
});

// Etapas operacionais por setor (checklist com SLA)
export const etapas = pgTable("etapas", {
  id: serial("id").primaryKey(),
  solicitacaoId: integer("solicitacao_id").notNull().references(() => solicitacoes.id),
  setor: text("setor").notNull(),
  // validacao_nfd | retorno_adm | transportes | recebimento | financeiro
  ordem: integer("ordem").notNull(),
  status: text("status").notNull().default("pendente"),
  // pendente | em_andamento | concluido | bloqueado
  responsavel: text("responsavel"),
  comentario: text("comentario"),
  prazoHorasUteis: integer("prazo_horas_uteis").notNull(),
  prazoLimite: text("prazo_limite"),
  concluidoEm: text("concluido_em"),
  criadoEm: timestamp("criado_em", { mode: "string" }).notNull().default(sql`now()`),
});

// Anexo da NF de devolução + leitura inteligente
export const anexosNf = pgTable("anexos_nf", {
  id: serial("id").primaryKey(),
  solicitacaoId: integer("solicitacao_id").notNull().references(() => solicitacoes.id),
  arquivoNome: text("arquivo_nome").notNull(),
  arquivoPath: text("arquivo_path").notNull(),
  formato: text("formato").notNull(), // pdf | xml | imagem
  numeroNota: text("numero_nota"),
  clienteLido: text("cliente_lido"),
  cnpjLido: text("cnpj_lido"),
  valorTotalLido: doublePrecision("valor_total_lido"),
  itensJson: text("itens_json"), // JSON: [{codigo,descricao,quantidade,valorUnitario,valorTotal}]
  inconsistencias: text("inconsistencias"), // JSON com lista de alertas
  status: text("status").notNull().default("processando"),
  // processando | conferido | inconsistente
  criadoEm: timestamp("criado_em", { mode: "string" }).notNull().default(sql`now()`),
});

// Histórico / auditoria por protocolo
export const historico = pgTable("historico", {
  id: serial("id").primaryKey(),
  solicitacaoId: integer("solicitacao_id").references(() => solicitacoes.id), // null = snapshot geral (ex.: relatório)
  usuario: text("usuario").notNull(),
  acao: text("acao").notNull(),
  comentario: text("comentario"),
  criadoEm: timestamp("criado_em", { mode: "string" }).notNull().default(sql`now()`),
});

// ============================================================
// REFATURAMENTO — mesmo banco, tabelas próprias (prefixo refat_)
// Fluxo: ADM aprova → Logística → Fiscal → Financeiro
// ============================================================
export const refaturamentos = pgTable("refat_solicitacoes", {
  id: serial("id").primaryKey(),
  protocolo: text("protocolo").notNull().unique(),

  solicitante: text("solicitante").notNull(),
  setorSolicitante: text("setor_solicitante").notNull(),
  clienteOriginal: text("cliente_original").notNull(),
  cnpjOriginal: text("cnpj_original").notNull(),
  notaFiscalOriginal: text("nota_fiscal_original").notNull(),
  valor: doublePrecision("valor").notNull(),
  mercadoriaSaiu: text("mercadoria_saiu").notNull(), // 'sim' | 'nao'
  novoDestinatario: text("novo_destinatario"),
  novoCnpj: text("novo_cnpj"),
  motivo: text("motivo").notNull(),
  descricaoMotivo: text("descricao_motivo"),
  etapaRetorno: text("etapa_retorno"), // etapa que devolveu ao solicitante (null = devolvida pelo ADM na aprovação)

  // status: aguardando_aprovacao | aprovado | retornado_solicitante | reprovado (antigo)
  status: text("status").notNull().default("aguardando_aprovacao"),
  // etapaAtual: logistica | fiscal | financeiro | concluido (null enquanto pendente)
  etapaAtual: text("etapa_atual"),
  aprovadorEmail: text("aprovador_email"),
  aprovadorNome: text("aprovador_nome"),
  decisaoEm: text("decisao_em"),

  logTipoRegularizacao: text("log_tipo_regularizacao"), // 'Cancelamento' | 'Recusa registrada'
  logComentario: text("log_comentario"),
  logConcluidoEm: text("log_concluido_em"),
  logConcluidoPor: text("log_concluido_por"),

  fiscalChaveNfEntrada: text("fiscal_chave_nf_entrada"),
  fiscalPrecisaSefaz: boolean("fiscal_precisa_sefaz").notNull().default(false),
  fiscalProtocoloSefaz: text("fiscal_protocolo_sefaz"),
  fiscalChaveNovaNfe: text("fiscal_chave_nova_nfe"),
  fiscalComentario: text("fiscal_comentario"),
  fiscalConcluidoEm: text("fiscal_concluido_em"),
  fiscalConcluidoPor: text("fiscal_concluido_por"),

  finComentario: text("fin_comentario"),
  finConcluidoEm: text("fin_concluido_em"),
  finConcluidoPor: text("fin_concluido_por"),

  criadoEm: timestamp("criado_em", { mode: "string" }).notNull().default(sql`now()`),
  atualizadoEm: timestamp("atualizado_em", { mode: "string" }).notNull().default(sql`now()`),
});

export const refaturamentoHistorico = pgTable("refat_historico", {
  id: serial("id").primaryKey(),
  refaturamentoId: integer("refaturamento_id").references(() => refaturamentos.id),
  usuario: text("usuario").notNull(),
  acao: text("acao").notNull(),
  comentario: text("comentario"),
  criadoEm: timestamp("criado_em", { mode: "string" }).notNull().default(sql`now()`),
});

// Anexo da NF de origem do Refaturamento (tabela própria; criada sozinha no primeiro uso)
export const refatAnexos = pgTable("refat_anexos", {
  id: serial("id").primaryKey(),
  refaturamentoId: integer("refaturamento_id").notNull().references(() => refaturamentos.id),
  arquivoNome: text("arquivo_nome").notNull(),
  arquivoPath: text("arquivo_path").notNull(),
  criadoEm: timestamp("criado_em", { mode: "string" }).notNull().default(sql`now()`),
});

// ============================================================
// PLANNER — mesmo banco, login totalmente separado (conta própria,
// sem perfil fixo). Tabelas com prefixo planner_ para nunca colidir
// com as tabelas de usuarios/solicitacoes da Devolução/Refaturamento.
// ============================================================
export const plannerUsuarios = pgTable("planner_usuarios", {
  id: serial("id").primaryKey(),
  nome: text("nome").notNull(),
  email: text("email").notNull().unique(),
  senhaHash: text("senha_hash").notNull(),
  criadoEm: timestamp("criado_em", { mode: "string" }).notNull().default(sql`now()`),
});

export const plannerDados = pgTable("planner_dados", {
  id: serial("id").primaryKey(),
  usuarioId: integer("usuario_id").notNull().unique().references(() => plannerUsuarios.id, { onDelete: "cascade" }),
  dados: jsonb("dados").notNull(),
  atualizadoEm: timestamp("atualizado_em", { mode: "string" }).notNull().default(sql`now()`),
});
