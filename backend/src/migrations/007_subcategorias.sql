-- Subcategorias: uma categoria do usuário pode ser filha de uma categoria existente.
-- categoria_pai guarda o NOME da categoria pai (as 47 padrão).
ALTER TABLE categorias ADD COLUMN categoria_pai TEXT;

CREATE INDEX IF NOT EXISTS idx_categorias_pai ON categorias(categoria_pai);
