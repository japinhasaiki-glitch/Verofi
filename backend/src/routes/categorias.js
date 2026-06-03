const { Router } = require('express');
const { body } = require('express-validator');
const { randomUUID } = require('crypto');
const db = require('../config/database');

const router = Router();

function validate(req, res, next) {
  const { validationResult } = require('express-validator');
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(422).json({ errors: errors.array() });
  next();
}

// Lista categorias padrão + as do usuário (inclui subcategorias)
router.get('/', async (req, res, next) => {
  try {
    const { rows } = await db.query(
      `SELECT id, nome, cor, tipo, padrao, grupo, categoria_pai
       FROM categorias
       WHERE user_id IS NULL OR user_id = $1
       ORDER BY padrao DESC, nome`,
      [req.user.id]
    );
    res.json({ categorias: rows });
  } catch (err) { next(err); }
});

// Cria subcategoria dentro de uma categoria (Receitas, Estoque e Insumos...).
// categoria_pai = nome da categoria. O tipo é herdado da categoria.
router.post('/',
  [
    body('nome').trim().notEmpty().isLength({ max: 40 }),
    body('cor').matches(/^#[0-9A-Fa-f]{6}$/).withMessage('Cor deve ser hex válido'),
    body('categoria_pai').trim().notEmpty().withMessage('Escolha a categoria'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { nome, cor, categoria_pai } = req.body;

      // A categoria (grupo) precisa existir; o tipo predominante dela vira o tipo da subcategoria.
      // Ignora 'ambos' (ex: Transferência interna) para não enviesar a derivação.
      const cat = await db.query(
        `SELECT tipo, COUNT(*) AS n FROM categorias
         WHERE grupo = $1 AND tipo != 'ambos' AND (user_id IS NULL OR user_id = $2)
         GROUP BY tipo ORDER BY n DESC LIMIT 1`,
        [categoria_pai, req.user.id]
      );
      if (cat.rows.length === 0) {
        return res.status(422).json({ error: 'Categoria não encontrada' });
      }
      const tipo = cat.rows[0].tipo;

      // Evita nome duplicado dentro da mesma categoria
      const existente = await db.query(
        `SELECT id FROM categorias
         WHERE LOWER(nome) = LOWER($1) AND categoria_pai = $2 AND user_id = $3`,
        [nome, categoria_pai, req.user.id]
      );
      if (existente.rows.length > 0) {
        return res.status(409).json({ error: 'Já existe uma subcategoria com esse nome aqui' });
      }

      const id = `cat-u-${randomUUID()}`;
      const { rows } = await db.query(
        `INSERT INTO categorias (id, user_id, nome, cor, tipo, padrao, grupo, categoria_pai)
         VALUES ($1, $2, $3, $4, $5, 0, $6, $7)
         RETURNING id, nome, cor, tipo, padrao, grupo, categoria_pai`,
        [id, req.user.id, nome, cor, tipo, categoria_pai, categoria_pai]
      );
      res.status(201).json({ categoria: rows[0] });
    } catch (err) { next(err); }
  }
);

// Remove uma subcategoria do próprio usuário
router.delete('/:id', async (req, res, next) => {
  try {
    const { rowCount } = await db.query(
      `DELETE FROM categorias WHERE id = $1 AND user_id = $2`,
      [req.params.id, req.user.id]
    );
    if (rowCount === 0) {
      return res.status(404).json({ error: 'Subcategoria não encontrada' });
    }
    res.status(204).end();
  } catch (err) { next(err); }
});

module.exports = router;
