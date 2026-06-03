const logger = require('../config/logger');

function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  const message = status < 500 ? err.message : 'Erro interno do servidor.';

  if (status >= 500) {
    logger.error('Erro interno', {
      error: err.message,
      stack: err.stack,
      path: req.path,
      method: req.method,
    });
  }

  res.status(status).json({ error: message, ...(err.code && { code: err.code }) });
}

function notFound(req, res) {
  res.status(404).json({ error: `Rota não encontrada: ${req.method} ${req.path}` });
}

module.exports = { errorHandler, notFound };
