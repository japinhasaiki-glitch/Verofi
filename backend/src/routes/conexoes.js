const { Router } = require('express');
const { body } = require('express-validator');
const ctrl = require('../controllers/conexoesController');

const router = Router();

function validate(req, res, next) {
  const { validationResult } = require('express-validator');
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(422).json({ errors: errors.array() });
  next();
}

router.get('/', ctrl.listar);
router.post('/widget-token', ctrl.widgetToken);
router.post('/registrar', [body('link_id').notEmpty()], validate, ctrl.registrar);
router.post('/', [body('instituicao').notEmpty()], validate, ctrl.criar);
router.post('/:id/sincronizar', ctrl.sincronizar);
router.delete('/:id', ctrl.remover);

module.exports = router;
