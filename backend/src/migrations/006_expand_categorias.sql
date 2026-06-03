-- Adiciona coluna grupo para organização visual
ALTER TABLE categorias ADD COLUMN grupo TEXT;

-- Atualiza grupo das categorias existentes
UPDATE categorias SET grupo = 'Receitas'             WHERE id IN ('cat-01','cat-02','cat-03','cat-04');
UPDATE categorias SET grupo = 'Estoque e Insumos'    WHERE id IN ('cat-05','cat-06');
UPDATE categorias SET grupo = 'Infraestrutura'       WHERE id IN ('cat-07','cat-15','cat-16');
UPDATE categorias SET grupo = 'Pessoal'              WHERE id IN ('cat-08','cat-09','cat-18');
UPDATE categorias SET grupo = 'Entregas'             WHERE id IN ('cat-10');
UPDATE categorias SET grupo = 'Taxas e Comissões'    WHERE id IN ('cat-11');
UPDATE categorias SET grupo = 'Marketing e Vendas'   WHERE id IN ('cat-12');
UPDATE categorias SET grupo = 'Gestão'               WHERE id IN ('cat-13','cat-17');
UPDATE categorias SET grupo = 'Transporte'           WHERE id IN ('cat-14');
UPDATE categorias SET grupo = 'Financeiro'           WHERE id IN ('cat-19');
UPDATE categorias SET grupo = 'Outros'               WHERE id IN ('cat-20');

-- Novas categorias de Receitas
INSERT OR IGNORE INTO categorias (id, nome, cor, tipo, padrao, grupo) VALUES
  ('cat-21','Venda de serviços',           '#34d399','entrada',1,'Receitas'),
  ('cat-22','Receita online / e-commerce', '#10b981','entrada',1,'Receitas'),
  ('cat-23','Receita marketplace',         '#059669','entrada',1,'Receitas'),
  ('cat-24','Antecipação de recebíveis',   '#6ee7b7','entrada',1,'Receitas'),
  ('cat-25','Empréstimo recebido',         '#a7f3d0','entrada',1,'Receitas');

-- Novas categorias de Estoque e Insumos
INSERT OR IGNORE INTO categorias (id, nome, cor, tipo, padrao, grupo) VALUES
  ('cat-26','Mercadoria / Estoque',        '#dc2626','saida',  1,'Estoque e Insumos'),
  ('cat-27','Matéria-prima',               '#b91c1c','saida',  1,'Estoque e Insumos');

-- Novas categorias de Pessoal
INSERT OR IGNORE INTO categorias (id, nome, cor, tipo, padrao, grupo) VALUES
  ('cat-28','Férias e 13º',                '#9333ea','saida',  1,'Pessoal'),
  ('cat-29','Encargos trabalhistas',        '#7c3aed','saida',  1,'Pessoal'),
  ('cat-30','Terceirizado / PJ',            '#d8b4fe','saida',  1,'Pessoal');

-- Novas categorias de Infraestrutura
INSERT OR IGNORE INTO categorias (id, nome, cor, tipo, padrao, grupo) VALUES
  ('cat-31','Energia elétrica',            '#fbbf24','saida',  1,'Infraestrutura'),
  ('cat-32','Água e esgoto',               '#7dd3fc','saida',  1,'Infraestrutura'),
  ('cat-33','Condomínio / IPTU',           '#fde68a','saida',  1,'Infraestrutura'),
  ('cat-34','Manutenção / Reparos',        '#d97706','saida',  1,'Infraestrutura'),
  ('cat-35','Material de limpeza',         '#a3e635','saida',  1,'Infraestrutura');

-- Novas categorias de Taxas e Comissões
INSERT OR IGNORE INTO categorias (id, nome, cor, tipo, padrao, grupo) VALUES
  ('cat-36','Taxa cartão / Maquininha',    '#fb7185','saida',  1,'Taxas e Comissões'),
  ('cat-37','Taxa marketplace',            '#fda4af','saida',  1,'Taxas e Comissões'),
  ('cat-38','Taxa bancária',               '#fecdd3','saida',  1,'Taxas e Comissões');

-- Novas categorias de Impostos
INSERT OR IGNORE INTO categorias (id, nome, cor, tipo, padrao, grupo) VALUES
  ('cat-39','DAS / Simples Nacional',      '#991b1b','saida',  1,'Impostos'),
  ('cat-40','Outros impostos',             '#7f1d1d','saida',  1,'Impostos');

-- Novas categorias de Gestão
INSERT OR IGNORE INTO categorias (id, nome, cor, tipo, padrao, grupo) VALUES
  ('cat-41','Assinatura / Software',       '#a78bfa','saida',  1,'Gestão'),
  ('cat-42','Material de escritório',      '#60a5fa','saida',  1,'Gestão'),
  ('cat-43','Serviços profissionais',      '#475569','saida',  1,'Gestão');

-- Novas categorias de Transporte
INSERT OR IGNORE INTO categorias (id, nome, cor, tipo, padrao, grupo) VALUES
  ('cat-44','Frete / Logística',           '#92400e','saida',  1,'Transporte'),
  ('cat-45','Transporte próprio',          '#a8a29e','saida',  1,'Transporte');

-- Novas categorias Financeiro
INSERT OR IGNORE INTO categorias (id, nome, cor, tipo, padrao, grupo) VALUES
  ('cat-46','Parcela empréstimo',          '#334155','saida',  1,'Financeiro'),
  ('cat-47','Juros e tarifas',             '#4b5563','saida',  1,'Financeiro');
