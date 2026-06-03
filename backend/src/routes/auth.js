const { Router } = require('express');
const { body } = require('express-validator');
const { loginLimiter } = require('../middlewares/rateLimiter');
const { authenticate } = require('../middlewares/auth');
const ctrl = require('../controllers/authController');

const router = Router();

// Validação reutilizável
const emailRule = body('email').isEmail().normalizeEmail().withMessage('E-mail inválido.');
const senhaRule = body('senha')
  .isLength({ min: 8 })
  .withMessage('Senha deve ter ao menos 8 caracteres.');

function validate(req, res, next) {
  const { validationResult } = require('express-validator');
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({ errors: errors.array() });
  }
  next();
}

// POST /auth/register
router.post(
  '/register',
  [body('nome').trim().notEmpty().withMessage('Nome obrigatório.'), emailRule, senhaRule],
  validate,
  ctrl.register
);

// POST /auth/login
router.post('/login', loginLimiter, [emailRule, senhaRule], validate, ctrl.login);

// POST /auth/refresh
router.post('/refresh', ctrl.refreshToken);

// POST /auth/esqueci-senha  (envia código de recuperação por e-mail)
router.post('/esqueci-senha', loginLimiter, [emailRule], validate, ctrl.esqueciSenha);

// POST /auth/redefinir-senha  (redefine usando o código recebido)
router.post(
  '/redefinir-senha',
  loginLimiter,
  [
    emailRule,
    body('codigo').notEmpty().withMessage('Informe o código recebido.'),
    body('novaSenha').isLength({ min: 8 }).withMessage('A nova senha deve ter ao menos 8 caracteres.'),
  ],
  validate,
  ctrl.redefinirSenha
);

// POST /auth/logout  (requer token válido)
router.post('/logout', authenticate, ctrl.logout);

// GET /auth/me  (perfil do usuário logado)
router.get('/me', authenticate, ctrl.me);

// PATCH /auth/senha  (alterar senha do usuário logado)
router.patch(
  '/senha',
  authenticate,
  [
    body('senhaAtual').notEmpty().withMessage('Informe sua senha atual.'),
    body('novaSenha').isLength({ min: 8 }).withMessage('A nova senha deve ter ao menos 8 caracteres.'),
  ],
  validate,
  ctrl.alterarSenha
);

// DELETE /auth/account  (LGPD — exclusão completa)
router.delete(
  '/account',
  authenticate,
  [body('senha').notEmpty().withMessage('Confirme sua senha para excluir a conta.')],
  validate,
  ctrl.deleteAccount
);

module.exports = router;
