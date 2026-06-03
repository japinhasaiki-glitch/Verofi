const { Router } = require('express');
const ctrl = require('../controllers/alertasController');

const router = Router();

router.get('/', ctrl.listar);
router.post('/analisar', ctrl.analisar);    // roda a análise da IA
router.patch('/:id/lido', ctrl.marcarLido); // id = UUID ou 'todos'

module.exports = router;
