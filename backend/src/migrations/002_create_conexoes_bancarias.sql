CREATE TABLE IF NOT EXISTS conexoes_bancarias (
  id              TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  banco_nome      TEXT,
  belvo_link_id   TEXT,
  belvo_token_enc TEXT,
  ultimo_sync     TEXT,
  ativa           INTEGER NOT NULL DEFAULT 1,
  criado_em       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_conexoes_user ON conexoes_bancarias(user_id);
