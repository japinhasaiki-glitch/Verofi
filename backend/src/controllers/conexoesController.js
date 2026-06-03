const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');
const { encrypt, decrypt } = require('../utils/crypto');
const belvo = require('../services/belvoService');
const { categorizarLote } = require('../services/iaCategorizacao');
const logger = require('../config/logger');

// Bloqueia rotas que dependem da Belvo quando as credenciais não estão configuradas
function exigeBelvo(res) {
  if (!belvo.configurado()) {
    res.status(503).json({
      error: 'belvo_nao_configurado',
      message: 'A conexão bancária (Open Finance) ainda não está configurada.',
    });
    return false;
  }
  return true;
}

async function listar(req, res, next) {
  try {
    const { rows } = await db.query(
      `SELECT id, banco_nome, ultimo_sync, ativa, criado_em
       FROM conexoes_bancarias WHERE user_id = $1 ORDER BY criado_em DESC`,
      [req.user.id]
    );
    res.json({ conexoes: rows, belvo_configurado: belvo.configurado() });
  } catch (err) { next(err); }
}

// Gera o token do widget Belvo Connect para o app abrir a autorização do banco
async function widgetToken(req, res, next) {
  if (!exigeBelvo(res)) return;
  try {
    const token = await belvo.gerarWidgetToken();
    res.json({ access: token.access });
  } catch (err) {
    logger.error('Erro ao gerar token do widget Belvo', { error: err.message });
    next(err);
  }
}

// Registra o link retornado pelo widget após o usuário autorizar o banco
async function registrar(req, res, next) {
  if (!exigeBelvo(res)) return;
  try {
    const { link_id, instituicao } = req.body;
    const tokenEnc = encrypt(link_id);

    const { rows } = await db.query(
      `INSERT INTO conexoes_bancarias (id, user_id, banco_nome, belvo_link_id, belvo_token_enc)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, banco_nome, ultimo_sync, ativa, criado_em`,
      [uuidv4(), req.user.id, instituicao || 'Banco', link_id, tokenEnc]
    );

    // Sincroniza já na primeira conexão
    let novas = 0;
    try {
      novas = await sincronizarLink(req.user.id, rows[0].id, link_id);
    } catch (e) {
      logger.warn('Falha no sync inicial pós-registro', { error: e.message });
    }

    logger.info('Conexão bancária registrada via widget', { userId: req.user.id });
    res.status(201).json({ conexao: rows[0], transacoes_novas: novas });
  } catch (err) { next(err); }
}

async function criar(req, res, next) {
  if (!exigeBelvo(res)) return;
  try {
    const { instituicao } = req.body;

    // Cria o link na Belvo
    const link = await belvo.criarLink(instituicao);

    const tokenEnc = encrypt(link.id); // guarda o link_id criptografado

    const { rows } = await db.query(
      `INSERT INTO conexoes_bancarias (id, user_id, banco_nome, belvo_link_id, belvo_token_enc)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, banco_nome, ativa, criado_em`,
      [uuidv4(), req.user.id, instituicao, link.id, tokenEnc]
    );

    logger.info('Conexão bancária criada', { userId: req.user.id, banco: instituicao });
    res.status(201).json({ conexao: rows[0], belvo_link: link });
  } catch (err) { next(err); }
}

// Busca transações na Belvo e insere as novas; retorna quantas entraram
async function sincronizarLink(userId, conexaoId, linkId) {
  const response = await belvo.buscarTransacoes(linkId);
  const transacoesBelvo = response.results || response;

  let inseridas = 0;
  for (const tx of transacoesBelvo) {
    const normalizada = belvo.normalizarTransacao(tx, userId, conexaoId);

    // Upsert — ignora se belvo_id já existe (belvo_id é UNIQUE)
    const result = await db.query(
      `INSERT INTO transacoes (id, user_id, conexao_id, descricao, valor, tipo, data, belvo_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (belvo_id) DO NOTHING`,
      [
        uuidv4(),
        normalizada.user_id,
        normalizada.conexao_id,
        normalizada.descricao,
        normalizada.valor,
        normalizada.tipo,
        normalizada.data,
        normalizada.belvo_id,
      ]
    );
    if (result.rowCount > 0) inseridas++;
  }

  // Atualiza timestamp do último sync (datetime('now') — SQLite)
  await db.query(
    `UPDATE conexoes_bancarias SET ultimo_sync = datetime('now') WHERE id = $1`,
    [conexaoId]
  );

  // Dispara categorização com IA em background (não bloqueia)
  categorizarLote(userId).catch((err) =>
    logger.error('Erro na categorização pós-sync', { error: err.message })
  );

  return inseridas;
}

async function sincronizar(req, res, next) {
  if (!exigeBelvo(res)) return;
  try {
    const { id } = req.params;

    const { rows } = await db.query(
      'SELECT * FROM conexoes_bancarias WHERE id = $1 AND user_id = $2',
      [id, req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Conexão não encontrada.' });

    const linkId = decrypt(rows[0].belvo_token_enc);
    const inseridas = await sincronizarLink(req.user.id, rows[0].id, linkId);

    logger.info('Sync concluído', { userId: req.user.id, conexaoId: id, inseridas });
    res.json({ message: 'Sincronização concluída.', transacoes_novas: inseridas });
  } catch (err) { next(err); }
}

async function remover(req, res, next) {
  try {
    const { id } = req.params;
    const { rowCount } = await db.query(
      'DELETE FROM conexoes_bancarias WHERE id = $1 AND user_id = $2',
      [id, req.user.id]
    );
    if (!rowCount) return res.status(404).json({ error: 'Conexão não encontrada.' });
    res.json({ message: 'Conexão removida.' });
  } catch (err) { next(err); }
}

module.exports = { listar, criar, sincronizar, remover, widgetToken, registrar };
