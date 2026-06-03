const { createLogger, format, transports } = require('winston');

const logger = createLogger({
  level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
  format: format.combine(
    format.timestamp(),
    format.errors({ stack: true }),
    format.json()
  ),
  transports: [
    new transports.Console({
      format: format.combine(
        format.colorize(),
        format.printf(({ timestamp, level, message, ...meta }) => {
          const metaStr = Object.keys(meta).length ? JSON.stringify(meta) : '';
          return `${timestamp} [${level}] ${message} ${metaStr}`;
        })
      ),
    }),
  ],
});

// Nunca logar campos sensíveis
logger.redact = (obj) => {
  const sensitive = ['senha', 'password', 'token', 'pluggy_token', 'secret', 'authorization'];
  const clean = { ...obj };
  sensitive.forEach((k) => { if (clean[k]) clean[k] = '[REDACTED]'; });
  return clean;
};

module.exports = logger;
