const bcrypt = require('bcrypt');
const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');
const { client: redis } = require('../config/redis');
const crypto = require('crypto');
const { signAccessToken, signRefreshToken, verifyRefreshToken } = require('../utils/jwt');
const { emailConfigurado, enviarCodigoRecuperacao } = require('../services/email');
const logger = require('../config/logger');

const BCRYPT_SALT_ROUNDS = 12;
const REFRESH_TOKEN_PREFIX = 'refresh:';
const RESET_PREFIX = 'reset:';
const RESET_TTL_SEG = 15 * 60;      // 15 min
const RESET_MAX_TENTATIVAS = 5;

async function register(req, res, next) {
  try {
    const { nome, email, senha } = req.body;

    const existe = await db.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existe.rows.length > 0) {
      return res.status(409).json({ error: 'E-mail já cadastrado.' });
    }

    const senhaHash = await bcrypt.hash(senha, BCRYPT_SALT_ROUNDS);
    const userId = uuidv4();

    const { rows } = await db.query(
      `INSERT INTO users (id, nome, email, senha_hash)
       VALUES ($1, $2, $3, $4)
       RETURNING id, nome, email, plano, criado_em`,
      [userId, nome, email.toLowerCase().trim(), senhaHash]
    );

    const user = rows[0];
    const accessToken = signAccessToken({ sub: user.id, email: user.email, plano: user.plano });
    const refreshToken = signRefreshToken({ sub: user.id });

    // Armazena refresh token no Redis (chave = userId, invalida ao fazer logout)
    await redis.set(
      `${REFRESH_TOKEN_PREFIX}${user.id}`,
      refreshToken,
      { EX: 7 * 24 * 60 * 60 } // 7 dias
    );

    logger.info('Novo usuário registrado', { userId: user.id });

    res.status(201).json({
      user: { id: user.id, nome: user.nome, email: user.email, plano: user.plano },
      accessToken,
      refreshToken,
    });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, senha } = req.body;

    const { rows } = await db.query(
      'SELECT id, nome, email, senha_hash, plano, ativo FROM users WHERE email = $1',
      [email.toLowerCase().trim()]
    );

    const user = rows[0];

    // Tempo constante mesmo quando usuário não existe (evita timing attack)
    const senhaCorreta = user
      ? await bcrypt.compare(senha, user.senha_hash)
      : await bcrypt.hash(senha, BCRYPT_SALT_ROUNDS).then(() => false);

    if (!user || !senhaCorreta) {
      return res.status(401).json({ error: 'E-mail ou senha incorretos.' });
    }

    if (!user.ativo) {
      return res.status(403).json({ error: 'Conta desativada. Entre em contato com o suporte.' });
    }

    const accessToken = signAccessToken({ sub: user.id, email: user.email, plano: user.plano });
    const refreshToken = signRefreshToken({ sub: user.id });

    await redis.set(
      `${REFRESH_TOKEN_PREFIX}${user.id}`,
      refreshToken,
      { EX: 7 * 24 * 60 * 60 }
    );

    logger.info('Login realizado', { userId: user.id });

    res.json({
      user: { id: user.id, nome: user.nome, email: user.email, plano: user.plano },
      accessToken,
      refreshToken,
    });
  } catch (err) {
    next(err);
  }
}

async function refreshToken(req, res, next) {
  try {
    const { refreshToken: token } = req.body;
    if (!token) {
      return res.status(400).json({ error: 'Refresh token não fornecido.' });
    }

    let payload;
    try {
      payload = verifyRefreshToken(token);
    } catch {
      return res.status(401).json({ error: 'Refresh token inválido ou expirado.' });
    }

    const stored = await redis.get(`${REFRESH_TOKEN_PREFIX}${payload.sub}`);
    if (!stored || stored !== token) {
      // Token reutilizado ou já invalidado — possível roubo, revogar tudo
      await redis.del(`${REFRESH_TOKEN_PREFIX}${payload.sub}`);
      logger.warn('Possível roubo de refresh token detectado', { userId: payload.sub });
      return res.status(401).json({ error: 'Sessão inválida. Faça login novamente.' });
    }

    const { rows } = await db.query(
      'SELECT id, email, plano, ativo FROM users WHERE id = $1',
      [payload.sub]
    );
    const user = rows[0];
    if (!user || !user.ativo) {
      return res.status(401).json({ error: 'Usuário não encontrado ou inativo.' });
    }

    const newAccessToken = signAccessToken({ sub: user.id, email: user.email, plano: user.plano });
    const newRefreshToken = signRefreshToken({ sub: user.id });

    await redis.set(
      `${REFRESH_TOKEN_PREFIX}${user.id}`,
      newRefreshToken,
      { EX: 7 * 24 * 60 * 60 }
    );

    res.json({ accessToken: newAccessToken, refreshToken: newRefreshToken });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res, next) {
  try {
    await redis.del(`${REFRESH_TOKEN_PREFIX}${req.user.id}`);
    logger.info('Logout realizado', { userId: req.user.id });
    res.json({ message: 'Logout realizado com sucesso.' });
  } catch (err) {
    next(err);
  }
}

async function me(req, res, next) {
  try {
    const { rows } = await db.query(
      'SELECT id, nome, email, plano, criado_em FROM users WHERE id = $1',
      [req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Usuário não encontrado.' });
    res.json({ user: rows[0] });
  } catch (err) {
    next(err);
  }
}

// Passo 1 da recuperação: usuário informa o e-mail e recebe um código por e-mail.
// Resposta sempre genérica (não revela se o e-mail existe). Requer Resend configurado.
async function esqueciSenha(req, res, next) {
  try {
    if (!emailConfigurado()) {
      return res.status(503).json({ error: 'Recuperação por e-mail ainda não está configurada.' });
    }

    const email = String(req.body.email || '').toLowerCase().trim();
    const generico = { message: 'Se este e-mail estiver cadastrado, enviamos um código de recuperação.' };

    const { rows } = await db.query('SELECT id FROM users WHERE email = $1', [email]);
    const user = rows[0];
    if (!user) return res.json(generico); // não vaza existência da conta

    // Código de 6 dígitos, guardado com hash e expiração curta.
    const codigo = String(crypto.randomInt(100000, 1000000));
    const codigoHash = await bcrypt.hash(codigo, BCRYPT_SALT_ROUNDS);
    await redis.set(
      `${RESET_PREFIX}${email}`,
      JSON.stringify({ userId: user.id, codigoHash, tentativas: 0 }),
      { EX: RESET_TTL_SEG }
    );

    try {
      await enviarCodigoRecuperacao(email, codigo);
    } catch (e) {
      logger.error('Erro ao enviar código de recuperação', { error: e.message });
      return res.status(502).json({ error: 'Não foi possível enviar o e-mail agora. Tente novamente.' });
    }

    logger.info('Código de recuperação enviado', { userId: user.id });
    res.json(generico);
  } catch (err) { next(err); }
}

// Passo 2: usuário envia e-mail + código + nova senha.
async function redefinirSenha(req, res, next) {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const { codigo, novaSenha } = req.body;

    const raw = await redis.get(`${RESET_PREFIX}${email}`);
    if (!raw) return res.status(400).json({ error: 'Código inválido ou expirado. Peça um novo.' });

    const dados = JSON.parse(raw);
    if (dados.tentativas >= RESET_MAX_TENTATIVAS) {
      await redis.del(`${RESET_PREFIX}${email}`);
      return res.status(429).json({ error: 'Muitas tentativas. Peça um novo código.' });
    }

    const confere = await bcrypt.compare(String(codigo || ''), dados.codigoHash);
    if (!confere) {
      dados.tentativas += 1;
      await redis.set(`${RESET_PREFIX}${email}`, JSON.stringify(dados), { EX: RESET_TTL_SEG });
      return res.status(400).json({ error: 'Código incorreto.' });
    }

    const novoHash = await bcrypt.hash(novaSenha, BCRYPT_SALT_ROUNDS);
    await db.query('UPDATE users SET senha_hash = $1 WHERE id = $2', [novoHash, dados.userId]);

    // Invalida o código e qualquer sessão antiga (segurança).
    await redis.del(`${RESET_PREFIX}${email}`);
    await redis.del(`${REFRESH_TOKEN_PREFIX}${dados.userId}`);

    logger.info('Senha redefinida via recuperação', { userId: dados.userId });
    res.json({ message: 'Senha redefinida com sucesso. Faça login com a nova senha.' });
  } catch (err) { next(err); }
}

// Alterar senha (usuário logado) — confirma a senha atual antes de trocar
async function alterarSenha(req, res, next) {
  try {
    const { senhaAtual, novaSenha } = req.body;

    const { rows } = await db.query('SELECT senha_hash FROM users WHERE id = $1', [req.user.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Usuário não encontrado.' });

    const confere = await bcrypt.compare(senhaAtual, rows[0].senha_hash);
    if (!confere) {
      return res.status(401).json({ error: 'Senha atual incorreta.' });
    }

    const igual = await bcrypt.compare(novaSenha, rows[0].senha_hash);
    if (igual) {
      return res.status(422).json({ error: 'A nova senha deve ser diferente da atual.' });
    }

    const novoHash = await bcrypt.hash(novaSenha, BCRYPT_SALT_ROUNDS);
    await db.query('UPDATE users SET senha_hash = $1 WHERE id = $2', [novoHash, req.user.id]);

    logger.info('Senha alterada', { userId: req.user.id });
    res.json({ message: 'Senha alterada com sucesso.' });
  } catch (err) {
    next(err);
  }
}

// LGPD: exclusão completa de conta e dados
async function deleteAccount(req, res, next) {
  try {
    const { senha } = req.body;

    const { rows } = await db.query('SELECT senha_hash FROM users WHERE id = $1', [req.user.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Usuário não encontrado.' });

    const senhaCorreta = await bcrypt.compare(senha, rows[0].senha_hash);
    if (!senhaCorreta) {
      return res.status(401).json({ error: 'Senha incorreta.' });
    }

    // CASCADE apaga todas as tabelas relacionadas (ver FK ON DELETE CASCADE)
    await db.query('DELETE FROM users WHERE id = $1', [req.user.id]);
    await redis.del(`${REFRESH_TOKEN_PREFIX}${req.user.id}`);

    logger.info('Conta excluída (LGPD)', { userId: req.user.id });
    res.json({ message: 'Conta e todos os dados excluídos permanentemente.' });
  } catch (err) {
    next(err);
  }
}

module.exports = { register, login, refreshToken, logout, me, esqueciSenha, redefinirSenha, alterarSenha, deleteAccount };
