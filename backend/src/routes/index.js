const { Router } = require('express');
const { authenticate } = require('../middlewares/auth');
const authRoutes = require('./auth');

const router = Router();

router.use('/auth', authRoutes);

// Todas as rotas abaixo exigem autenticação
router.use(authenticate);

router.use('/conexoes',    require('./conexoes'));
router.use('/transacoes',  require('./transacoes'));
router.use('/resumo',      require('./resumo'));
router.use('/alertas',     require('./alertas'));
router.use('/categorias',  require('./categorias'));

module.exports = router;
