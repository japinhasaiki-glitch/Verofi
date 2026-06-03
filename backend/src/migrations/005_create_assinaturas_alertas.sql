CREATE TABLE IF NOT EXISTS assinaturas (
  id                TEXT PRIMARY KEY,
  user_id           TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plano             TEXT NOT NULL,
  status            TEXT NOT NULL CHECK (status IN ('ativo','cancelado','inadimplente','trial')),
  valor             REAL NOT NULL,
  proximo_pagamento TEXT,
  gateway_id        TEXT,
  criado_em         TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS alertas (
  id        TEXT PRIMARY KEY,
  user_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tipo      TEXT NOT NULL,
  mensagem  TEXT NOT NULL,
  lido      INTEGER NOT NULL DEFAULT 0,
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_alertas_user ON alertas(user_id, lido);
