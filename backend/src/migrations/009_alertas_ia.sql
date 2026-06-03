-- Enriquece os alertas para suportar insights gerados por IA.
ALTER TABLE alertas ADD COLUMN titulo TEXT;
ALTER TABLE alertas ADD COLUMN origem TEXT NOT NULL DEFAULT 'regra'; -- 'regra' | 'ia'

CREATE INDEX IF NOT EXISTS idx_alertas_origem ON alertas(user_id, origem);
