CREATE TABLE IF NOT EXISTS categorias (
  id       TEXT PRIMARY KEY,
  user_id  TEXT REFERENCES users(id) ON DELETE CASCADE,
  nome     TEXT NOT NULL,
  cor      TEXT,
  tipo     TEXT NOT NULL CHECK (tipo IN ('entrada','saida','ambos')),
  padrao   INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_categorias_user ON categorias(user_id);

INSERT OR IGNORE INTO categorias (id, nome, cor, tipo, padrao) VALUES
  ('cat-01','Receita de vendas',    '#22c55e','entrada',1),
  ('cat-02','Receita delivery',     '#16a34a','entrada',1),
  ('cat-03','Receita Ceilândia',    '#15803d','entrada',1),
  ('cat-04','Outros recebimentos',  '#4ade80','entrada',1),
  ('cat-05','Ingredientes',         '#ef4444','saida',  1),
  ('cat-06','Embalagem',            '#f97316','saida',  1),
  ('cat-07','Aluguel',              '#eab308','saida',  1),
  ('cat-08','Funcionário CLT',      '#a855f7','saida',  1),
  ('cat-09','Funcionário diária',   '#c084fc','saida',  1),
  ('cat-10','Motoboy',              '#3b82f6','saida',  1),
  ('cat-11','Delivery (taxa iFood)','#f43f5e','saida',  1),
  ('cat-12','Marketing',            '#06b6d4','saida',  1),
  ('cat-13','Contabilidade',        '#64748b','saida',  1),
  ('cat-14','Combustível',          '#78716c','saida',  1),
  ('cat-15','Gás cozinha',          '#f59e0b','saida',  1),
  ('cat-16','Internet',             '#0ea5e9','saida',  1),
  ('cat-17','Sistema PDV',          '#8b5cf6','saida',  1),
  ('cat-18','Pró-labore',           '#ec4899','saida',  1),
  ('cat-19','Transferência interna','#94a3b8','ambos',  1),
  ('cat-20','Outros custos',        '#6b7280','saida',  1);
