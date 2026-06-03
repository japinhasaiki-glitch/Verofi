const db = require('../config/database');
const { gerarInsights } = require('../services/iaInsights');

async function listar(req, res, next) {
  try {
    const { rows } = await db.query(
      `SELECT id, tipo, titulo, mensagem, lido, origem, criado_em FROM alertas
       WHERE user_id = ? ORDER BY criado_em DESC LIMIT 50`,
      [req.user.id]
    );
    const naolidos = rows.filter(a => !a.lido).length;
    res.json({ alertas: rows, nao_lidos: naolidos });
  } catch (err) { next(err); }
}

// Roda a análise da IA sob demanda e devolve a lista atualizada
async function analisar(req, res, next) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(503).json({
      error: 'ia_nao_configurada',
      message: 'A análise por IA ainda não está configurada (falta a chave da API).',
    });
  }
  try {
    const { semDados } = await gerarInsights(req.user.id);
    const { rows } = await db.query(
      `SELECT id, tipo, titulo, mensagem, lido, origem, criado_em FROM alertas
       WHERE user_id = ? ORDER BY criado_em DESC LIMIT 50`,
      [req.user.id]
    );
    res.json({ alertas: rows, nao_lidos: rows.filter(a => !a.lido).length, sem_dados: semDados });
  } catch (err) { next(err); }
}

async function marcarLido(req, res, next) {
  try {
    const { id } = req.params;
    if (id === 'todos') {
      await db.query('UPDATE alertas SET lido = 1 WHERE user_id = ?', [req.user.id]);
    } else {
      await db.query('UPDATE alertas SET lido = 1 WHERE id = ? AND user_id = ?', [id, req.user.id]);
    }
    res.json({ message: 'Alerta(s) marcado(s) como lido.' });
  } catch (err) { next(err); }
}

async function gerarAlertas(userId) {
  const hoje = new Date();
  const prefixo = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;

  const { rows: fluxo } = await db.query(
    `SELECT tipo, SUM(valor) AS total FROM transacoes
     WHERE user_id = ? AND data LIKE ? AND categoria != 'Transferência interna'
     GROUP BY tipo`,
    [userId, `${prefixo}%`]
  );

  const entradas = Number(fluxo.find(r => r.tipo === 'entrada')?.total || 0);
  const saidas   = Number(fluxo.find(r => r.tipo === 'saida')?.total || 0);

  if (entradas > 0 && saidas / entradas > 0.9) {
    const msg = `Atenção: seus custos (R$${saidas.toFixed(2)}) já representam ${((saidas / entradas) * 100).toFixed(0)}% da receita do mês.`;
    const { rows: existe } = await db.query(
      `SELECT id FROM alertas WHERE user_id = ? AND tipo = 'saldo_baixo' AND date(criado_em) = date('now')`,
      [userId]
    );
    if (!existe[0]) {
      const { v4: uuidv4 } = require('uuid');
      await db.query(
        'INSERT INTO alertas (id, user_id, tipo, mensagem) VALUES (?, ?, ?, ?)',
        [uuidv4(), userId, 'saldo_baixo', msg]
      );
    }
  }
}

module.exports = { listar, marcarLido, gerarAlertas, analisar };
