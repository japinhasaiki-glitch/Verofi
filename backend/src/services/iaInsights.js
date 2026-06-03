const Anthropic = require('@anthropic-ai/sdk');
const db = require('../config/database');
const logger = require('../config/logger');

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// Coleta o panorama financeiro do mês atual e do anterior para alimentar a IA
async function coletarContexto(userId) {
  const hoje = new Date();
  const y = hoje.getFullYear(), m = hoje.getMonth();
  const prefAtual = `${y}-${String(m + 1).padStart(2, '0')}`;
  const ant = new Date(y, m - 1, 1);
  const prefAnt = `${ant.getFullYear()}-${String(ant.getMonth() + 1).padStart(2, '0')}`;

  // Mapa subcategoria -> categoria DRE
  const cats = await db.query(
    `SELECT nome, grupo FROM categorias WHERE user_id IS NULL OR user_id = ?`, [userId]
  );
  const grupoDe = {};
  cats.rows.forEach(c => { grupoDe[c.nome] = c.grupo || 'Outros'; });

  async function agregaPorCategoriaDRE(pref) {
    const { rows } = await db.query(
      `SELECT categoria, tipo, SUM(valor) AS total FROM transacoes
       WHERE user_id = ? AND data LIKE ? AND categoria IS NOT NULL
         AND categoria != 'Transferência interna'
       GROUP BY categoria, tipo`,
      [userId, `${pref}%`]
    );
    const porGrupo = {};
    let entradas = 0, saidas = 0;
    rows.forEach(r => {
      const g = grupoDe[r.categoria] || 'Outros';
      const v = Number(r.total);
      porGrupo[g] = (porGrupo[g] || 0) + v;
      if (r.tipo === 'entrada') entradas += v; else saidas += v;
    });
    return { porGrupo, entradas, saidas };
  }

  const atual = await agregaPorCategoriaDRE(prefAtual);
  const anterior = await agregaPorCategoriaDRE(prefAnt);

  return {
    semDados: atual.entradas === 0 && atual.saidas === 0,
    mesAtual: prefAtual,
    atual,
    anterior,
  };
}

function montarPrompt(ctx) {
  const fmt = (n) => `R$${Number(n).toFixed(2)}`;
  const grupos = (g) => Object.entries(g.porGrupo)
    .sort((a, b) => b[1] - a[1])
    .map(([nome, v]) => `    - ${nome}: ${fmt(v)}`).join('\n') || '    (nenhum)';

  return `Você é um consultor financeiro de pequenos e micro negócios brasileiros.
Analise os dados abaixo e gere alertas e sugestões PRÁTICAS para o dono do negócio.

MÊS ATUAL (${ctx.mesAtual}):
  Receitas: ${fmt(ctx.atual.entradas)}
  Despesas: ${fmt(ctx.atual.saidas)}
  Resultado: ${fmt(ctx.atual.entradas - ctx.atual.saidas)}
  Despesas por categoria:
${grupos(ctx.atual)}

MÊS ANTERIOR:
  Receitas: ${fmt(ctx.anterior.entradas)}
  Despesas: ${fmt(ctx.anterior.saidas)}
  Despesas por categoria:
${grupos(ctx.anterior)}

Gere de 3 a 5 insights. Para cada um, identifique:
- onde o dono precisa CORRIGIR ou ter ATENÇÃO (ex: gasto que cresceu muito, custo alto demais);
- SUGESTÕES concretas de melhoria;
- algo POSITIVO, se houver.

Responda APENAS com um array JSON válido, sem texto antes ou depois, no formato:
[
  {"tipo":"critico|atencao|sugestao|positivo","titulo":"título curto (máx 6 palavras)","mensagem":"explicação prática em 1-2 frases, com números quando útil"}
]

Use linguagem simples, direta, sem jargão contábil. Valores sempre em reais.`;
}

function extrairJson(texto) {
  // Pega o primeiro array JSON presente no texto
  const ini = texto.indexOf('[');
  const fim = texto.lastIndexOf(']');
  if (ini === -1 || fim === -1) return null;
  try {
    return JSON.parse(texto.slice(ini, fim + 1));
  } catch {
    return null;
  }
}

const TIPOS_VALIDOS = ['critico', 'atencao', 'sugestao', 'positivo'];

// Gera insights via Claude e substitui os alertas de IA anteriores do usuário
async function gerarInsights(userId) {
  const ctx = await coletarContexto(userId);
  if (ctx.semDados) {
    return { insights: [], semDados: true };
  }

  let insights = [];
  try {
    const response = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 1024,
      messages: [{ role: 'user', content: montarPrompt(ctx) }],
    });
    const parsed = extrairJson(response.content[0].text);
    if (Array.isArray(parsed)) {
      insights = parsed
        .filter(i => i && i.titulo && i.mensagem)
        .map(i => ({
          tipo: TIPOS_VALIDOS.includes(i.tipo) ? i.tipo : 'sugestao',
          titulo: String(i.titulo).slice(0, 80),
          mensagem: String(i.mensagem).slice(0, 400),
        }))
        .slice(0, 5);
    }
  } catch (err) {
    logger.error('Erro ao gerar insights com IA', { error: err.message });
    throw err;
  }

  // Substitui os alertas de IA anteriores (mantém os de regra)
  const { randomUUID } = require('crypto');
  await db.query(`DELETE FROM alertas WHERE user_id = ? AND origem = 'ia'`, [userId]);
  for (const it of insights) {
    await db.query(
      `INSERT INTO alertas (id, user_id, tipo, titulo, mensagem, origem)
       VALUES (?, ?, ?, ?, ?, 'ia')`,
      [randomUUID(), userId, it.tipo, it.titulo, it.mensagem]
    );
  }

  logger.info('Insights de IA gerados', { userId, count: insights.length });
  return { insights, semDados: false };
}

module.exports = { gerarInsights };
