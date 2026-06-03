CREATE TABLE IF NOT EXISTS transacoes (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  conexao_id  TEXT REFERENCES conexoes_bancarias(id) ON DELETE SET NULL,
  descricao   TEXT NOT NULL,
  valor       REAL NOT NULL,
  tipo        TEXT NOT NULL CHECK (tipo IN ('entrada','saida')),
  categoria   TEXT,
  data        TEXT NOT NULL,
  revisada    INTEGER NOT NULL DEFAULT 0,
  belvo_id    TEXT UNIQUE,
  criado_em   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_transacoes_user_data ON transacoes(user_id, data);
CREATE INDEX IF NOT EXISTS idx_transacoes_categoria ON transacoes(user_id, categoria);
