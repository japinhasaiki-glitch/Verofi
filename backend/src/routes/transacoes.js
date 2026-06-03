const { Router } = require('express');
const { body } = require('express-validator');
const ctrl = require('../controllers/transacoesController');

const router = Router();

function validate(req, res, next) {
  const { validationResult } = require('express-validator');
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(422).json({ errors: errors.array() });
  next();
}

router.get('/', ctrl.listar);
router.post(
  '/',
  [
    body('valor').notEmpty().withMessage('Informe o valor.'),
    body('tipo').isIn(['entrada', 'saida']).withMessage('Tipo deve ser entrada ou saída.'),
    body('data').notEmpty().withMessage('Informe a data.'),
  ],
  validate,
  ctrl.criar
);
router.post('/importar/preview', [body('formato').notEmpty()], validate, ctrl.previewImportar);
router.post('/importar/confirmar', ctrl.confirmarImportar);
router.post('/sugerir-categorias', ctrl.sugerirCategoriasHandler);
router.patch('/:id/categoria', [body('categoria').notEmpty()], validate, ctrl.corrigirCategoria);
router.post('/:id/recategorizar', ctrl.recategorizar);
router.patch('/:id', ctrl.editar);
router.delete('/:id', ctrl.excluir);

module.exports = router;
