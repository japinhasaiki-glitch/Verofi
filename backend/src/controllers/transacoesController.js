const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');
const { categorizarTransacao, categorizarLote, sugerirCategorias } = require('../services/iaCategorizacao');
const { parsear } = require('../services/importarExtrato');
const logger = require('../config/logger');

async function listar(req, res, next) {
  try {
    const { mes, ano, tipo, categoria, page = 1 } = req.query;
    const limit  = 30;
    const offset = (Number(page) - 1) * limit;

    let where  = 'user_id = ?';
    const params = [req.user.id];

    if (mes && ano) {
      const prefixo = `${ano}-${String(mes).padStart(2, '0')}`;
      where += ` AND data LIKE ?`;
      params.push(`${prefixo}%`);
    }
    if (tipo)      { where += ' AND tipo = ?';      params.push(tipo); }
    if (categoria) { where += ' AND categoria = ?'; params.push(categoria); }

    const [{ rows: transacoes }, { rows: total }] = await Promise.all([
      db.query(
        `SELECT id, descricao, valor, tipo, categoria, data, revisada
         FROM transacoes WHERE ${where}
         ORDER BY data DESC, criado_em DESC LIMIT ? OFFSET ?`,
        [...params, limit, offset]
      ),
      db.query(`SELECT COUNT(*) as count FROM transacoes WHERE ${where}`, params),
    ]);

    res.json({
      transacoes,
      total: Number(total[0]?.count || 0),
      page:  Number(page),
      pages: Math.ceil(Number(total[0]?.count || 0) / limit),
    });
  } catch (err) { next(err); }
}

// Cria uma transação manual (entrada/saída lançada na mão pelo usuário).
// Não depende de Belvo nem de importação — funciona offline.
async function criar(req, res, next) {
  try {
    const { descricao, valor, tipo, data, categoria } = req.body;

    if (!['entrada', 'saida'].includes(tipo)) {
      return res.status(422).json({ error: 'Tipo deve ser entrada ou saída.' });
    }
    const valorNum = Math.abs(Number(valor));
    if (!valorNum || Number.isNaN(valorNum)) {
      return res.status(422).json({ error: 'Informe um valor válido.' });
    }
    if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(data)) {
      return res.status(422).json({ error: 'Informe uma data válida (AAAA-MM-DD).' });
    }

    const id = uuidv4();
    await db.query(
      `INSERT INTO transacoes (id, user_id, descricao, valor, tipo, data, categoria, revisada, belvo_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [id, req.user.id, (descricao || '').trim() || 'Transação', valorNum, tipo, data,
       categoria || null, `man:${id}`]
    );

    const { rows } = await db.query(
      'SELECT id, descricao, valor, tipo, categoria, data, revisada FROM transacoes WHERE id = ?',
      [id]
    );
    logger.info('Transação manual criada', { userId: req.user.id, id });
    res.status(201).json({ transacao: rows[0] });
  } catch (err) { next(err); }
}

// Edita uma transação existente (valor, data, descrição, tipo e/ou categoria).
async function editar(req, res, next) {
  try {
    const { id } = req.params;
    const { descricao, valor, tipo, data, categoria } = req.body;

    const sets = [];
    const params = [];

    if (descricao !== undefined) { sets.push('descricao = ?'); params.push(String(descricao).trim() || 'Transação'); }
    if (valor !== undefined) {
      const v = Math.abs(Number(valor));
      if (!v || Number.isNaN(v)) return res.status(422).json({ error: 'Informe um valor válido.' });
      sets.push('valor = ?'); params.push(v);
    }
    if (tipo !== undefined) {
      if (!['entrada', 'saida'].includes(tipo)) return res.status(422).json({ error: 'Tipo inválido.' });
      sets.push('tipo = ?'); params.push(tipo);
    }
    if (data !== undefined) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return res.status(422).json({ error: 'Data inválida.' });
      sets.push('data = ?'); params.push(data);
    }
    if (categoria !== undefined) { sets.push('categoria = ?'); params.push(categoria || null); }

    if (sets.length === 0) return res.status(422).json({ error: 'Nada para atualizar.' });

    params.push(id, req.user.id);
    const result = await db.query(
      `UPDATE transacoes SET ${sets.join(', ')} WHERE id = ? AND user_id = ?`,
      params
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Transação não encontrada.' });

    const { rows } = await db.query(
      'SELECT id, descricao, valor, tipo, categoria, data, revisada FROM transacoes WHERE id = ?',
      [id]
    );
    res.json({ transacao: rows[0] });
  } catch (err) { next(err); }
}

// Exclui uma transação do usuário.
async function excluir(req, res, next) {
  try {
    const { id } = req.params;
    const result = await db.query(
      'DELETE FROM transacoes WHERE id = ? AND user_id = ?',
      [id, req.user.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Transação não encontrada.' });
    logger.info('Transação excluída', { userId: req.user.id, id });
    res.json({ message: 'Transação excluída.' });
  } catch (err) { next(err); }
}

async function corrigirCategoria(req, res, next) {
  try {
    const { id } = req.params;
    const { categoria } = req.body;

    await db.query(
      'UPDATE transacoes SET categoria = ?, revisada = 1 WHERE id = ? AND user_id = ?',
      [categoria, id, req.user.id]
    );

    const { rows } = await db.query(
      'SELECT id, descricao, categoria, revisada FROM transacoes WHERE id = ?',
      [id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Transação não encontrada.' });
    res.json({ transacao: rows[0] });
  } catch (err) { next(err); }
}

async function recategorizar(req, res, next) {
  try {
    const { id } = req.params;
    const { rows } = await db.query(
      'SELECT id, descricao, valor, tipo FROM transacoes WHERE id = ? AND user_id = ?',
      [id, req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Transação não encontrada.' });

    const tx = rows[0];
    const categoria = await categorizarTransacao({
      userId: req.user.id, descricao: tx.descricao, valor: tx.valor, tipo: tx.tipo,
    });

    await db.query(
      'UPDATE transacoes SET categoria = ?, revisada = 0 WHERE id = ?',
      [categoria, id]
    );

    const { rows: updated } = await db.query(
      'SELECT id, descricao, categoria FROM transacoes WHERE id = ?', [id]
    );
    res.json({ transacao: updated[0] });
  } catch (err) { next(err); }
}

// Lê o arquivo enviado e devolve uma PRÉVIA das transações (sem salvar),
// marcando as que já existem (duplicadas) para o usuário revisar.
async function previewImportar(req, res, next) {
  try {
    const { formato, conteudo, base64 } = req.body;
    if (!['ofx', 'csv', 'pdf'].includes(formato)) {
      return res.status(422).json({ error: 'Formato inválido. Use ofx, csv ou pdf.' });
    }

    const parsed = await parsear(formato, conteudo, base64);
    if (parsed.length === 0) {
      return res.json({ transacoes: [], total: 0, duplicadas: 0,
        aviso: 'Não conseguimos ler transações deste arquivo. Confira o formato.' });
    }

    // Marca duplicadas (belvo_id/hash já existente para o usuário)
    const ids = parsed.map(t => t.belvo_id);
    const placeholders = ids.map(() => '?').join(',');
    const { rows: existentes } = await db.query(
      `SELECT belvo_id FROM transacoes WHERE user_id = ? AND belvo_id IN (${placeholders})`,
      [req.user.id, ...ids]
    );
    const setExist = new Set(existentes.map(e => e.belvo_id));

    const transacoes = parsed.map(t => ({ ...t, duplicada: setExist.has(t.belvo_id) }));
    res.json({
      formato,
      transacoes,
      total: transacoes.length,
      duplicadas: transacoes.filter(t => t.duplicada).length,
    });
  } catch (err) {
    logger.error('Erro no preview de importação', { error: err.message });
    res.status(422).json({ error: 'Não foi possível ler o arquivo. Verifique o formato.' });
  }
}

// Insere as transações confirmadas pelo usuário (dedup via belvo_id UNIQUE)
async function confirmarImportar(req, res, next) {
  try {
    const lista = Array.isArray(req.body.transacoes) ? req.body.transacoes : [];
    if (lista.length === 0) return res.status(422).json({ error: 'Nenhuma transação para importar.' });

    const inseridas = [];
    for (const t of lista) {
      if (!t.data || !t.valor || !t.tipo) continue;
      const id = uuidv4();
      const result = await db.query(
        `INSERT INTO transacoes (id, user_id, descricao, valor, tipo, data, categoria, belvo_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (belvo_id) DO NOTHING`,
        [id, req.user.id, t.descricao || 'Transação', Math.abs(Number(t.valor)),
         t.tipo, t.data, t.categoria || null, t.belvo_id || null]
      );
      if (result.rowCount > 0) {
        inseridas.push({ id, descricao: t.descricao || 'Transação', valor: Math.abs(Number(t.valor)), tipo: t.tipo, data: t.data });
      }
    }

    logger.info('Extrato importado', { userId: req.user.id, importadas: inseridas.length });
    res.json({ message: 'Importação concluída.', importadas: inseridas.length, transacoes: inseridas });
  } catch (err) { next(err); }
}

// Sugere categorias (com confiança) para transações já salvas — usado na revisão da importação
async function sugerirCategoriasHandler(req, res, next) {
  try {
    const ids = Array.isArray(req.body.ids) ? req.body.ids : [];
    if (ids.length === 0) return res.json({ sugestoes: [] });

    const placeholders = ids.map(() => '?').join(',');
    const { rows } = await db.query(
      `SELECT id, descricao, valor, tipo FROM transacoes
       WHERE user_id = ? AND id IN (${placeholders})`,
      [req.user.id, ...ids]
    );

    const sugestoes = await sugerirCategorias(rows);
    res.json({ sugestoes, ia_ativa: Boolean(process.env.ANTHROPIC_API_KEY) });
  } catch (err) { next(err); }
}

module.exports = { listar, criar, editar, excluir, corrigirCategoria, recategorizar, previewImportar, confirmarImportar, sugerirCategoriasHandler };
