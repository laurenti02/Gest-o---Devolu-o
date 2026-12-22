CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  nome TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  senha_hash TEXT NOT NULL,
  perfil TEXT NOT NULL,
  ativo BOOLEAN NOT NULL DEFAULT true,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS solicitacoes (
  id SERIAL PRIMARY KEY,
  protocolo TEXT NOT NULL UNIQUE,
  empresa TEXT NOT NULL,
  cnpj TEXT NOT NULL,
  nome_solicitante TEXT NOT NULL,
  responsavel_regional TEXT NOT NULL,
  nf_origem TEXT NOT NULL,
  valor DOUBLE PRECISION NOT NULL,
  motivo TEXT NOT NULL,
  descricao_motivo TEXT,
  tipo_frete TEXT,
  local_mercadoria TEXT,
  etapa_retorno TEXT,
  status TEXT NOT NULL DEFAULT 'aguardando_aprovacao',
  etapa_atual TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS aprovacoes (
  id SERIAL PRIMARY KEY,
  solicitacao_id INTEGER NOT NULL REFERENCES solicitacoes(id),
  aprovador_email TEXT NOT NULL,
  aprovador_nome TEXT NOT NULL,
  decisao TEXT NOT NULL,
  comentario TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS etapas (
  id SERIAL PRIMARY KEY,
  solicitacao_id INTEGER NOT NULL REFERENCES solicitacoes(id),
  setor TEXT NOT NULL,
  ordem INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendente',
  responsavel TEXT,
  comentario TEXT,
  prazo_horas_uteis INTEGER NOT NULL,
  prazo_limite TEXT,
  concluido_em TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS anexos_nf (
  id SERIAL PRIMARY KEY,
  solicitacao_id INTEGER NOT NULL REFERENCES solicitacoes(id),
  arquivo_nome TEXT NOT NULL,
  arquivo_path TEXT NOT NULL,
  formato TEXT NOT NULL,
  numero_nota TEXT,
  cliente_lido TEXT,
  cnpj_lido TEXT,
  valor_total_lido DOUBLE PRECISION,
  itens_json TEXT,
  inconsistencias TEXT,
  status TEXT NOT NULL DEFAULT 'processando',
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS historico (
  id SERIAL PRIMARY KEY,
  solicitacao_id INTEGER REFERENCES solicitacoes(id),
  usuario TEXT NOT NULL,
  acao TEXT NOT NULL,
  comentario TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS refat_solicitacoes (
  id SERIAL PRIMARY KEY,
  protocolo TEXT NOT NULL UNIQUE,
  solicitante TEXT NOT NULL,
  setor_solicitante TEXT NOT NULL,
  cliente_original TEXT NOT NULL,
  cnpj_original TEXT NOT NULL,
  nota_fiscal_original TEXT NOT NULL,
  valor DOUBLE PRECISION NOT NULL,
  mercadoria_saiu TEXT NOT NULL,
  novo_destinatario TEXT,
  novo_cnpj TEXT,
  motivo TEXT NOT NULL,
  descricao_motivo TEXT,
  etapa_retorno TEXT,
  status TEXT NOT NULL DEFAULT 'aguardando_aprovacao',
  etapa_atual TEXT,
  aprovador_email TEXT,
  aprovador_nome TEXT,
  decisao_em TEXT,
  log_tipo_regularizacao TEXT,
  log_comentario TEXT,
  log_concluido_em TEXT,
  log_concluido_por TEXT,
  fiscal_chave_nf_entrada TEXT,
  fiscal_precisa_sefaz BOOLEAN NOT NULL DEFAULT false,
  fiscal_protocolo_sefaz TEXT,
  fiscal_chave_nova_nfe TEXT,
  fiscal_comentario TEXT,
  fiscal_concluido_em TEXT,
  fiscal_concluido_por TEXT,
  fin_comentario TEXT,
  fin_concluido_em TEXT,
  fin_concluido_por TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS refat_historico (
  id SERIAL PRIMARY KEY,
  refaturamento_id INTEGER REFERENCES refat_solicitacoes(id),
  usuario TEXT NOT NULL,
  acao TEXT NOT NULL,
  comentario TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS refat_anexos (
  id SERIAL PRIMARY KEY,
  refaturamento_id INTEGER NOT NULL REFERENCES refat_solicitacoes(id),
  arquivo_nome TEXT NOT NULL,
  arquivo_path TEXT NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS planner_usuarios (
  id SERIAL PRIMARY KEY,
  nome TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  senha_hash TEXT NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS planner_dados (
  id SERIAL PRIMARY KEY,
  usuario_id INTEGER NOT NULL UNIQUE REFERENCES planner_usuarios(id) ON DELETE CASCADE,
  dados JSONB NOT NULL,
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_solicitacoes_protocolo ON solicitacoes(protocolo);
CREATE INDEX IF NOT EXISTS idx_etapas_solicitacao ON etapas(solicitacao_id);
CREATE INDEX IF NOT EXISTS idx_aprovacoes_solicitacao ON aprovacoes(solicitacao_id);
CREATE INDEX IF NOT EXISTS idx_refat_protocolo ON refat_solicitacoes(protocolo);
CREATE INDEX IF NOT EXISTS idx_refat_historico ON refat_historico(refaturamento_id);
CREATE INDEX IF NOT EXISTS idx_planner_usuarios_email ON planner_usuarios(email);
