const { Router } = require('express');
const ctrl = require('../controllers/resumoController');

const router = Router();

router.get('/mes', ctrl.resumoMes);
router.get('/evolucao', ctrl.evolucao);
router.get('/relatorio', ctrl.relatorio);

module.exports = router;
