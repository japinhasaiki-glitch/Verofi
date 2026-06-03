const { verifyAccessToken } = require('../utils/jwt');
const logger = require('../config/logger');

function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token não fornecido.' });
  }

  const token = authHeader.slice(7);
  try {
    const payload = verifyAccessToken(token);
    req.user = { id: payload.sub, email: payload.email, plano: payload.plano };
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expirado.', code: 'TOKEN_EXPIRED' });
    }
    logger.warn('Token inválido recebido', { error: err.message });
    return res.status(401).json({ error: 'Token inválido.' });
  }
}

module.exports = { authenticate };
