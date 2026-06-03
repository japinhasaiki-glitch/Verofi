const db = require('../config/database');

async function resumoMes(req, res, next) {
  try {
    const hoje = new Date();
    const mes = String(Number(req.query.mes) || hoje.getMonth() + 1).padStart(2, '0');
    const ano = String(Number(req.query.ano) || hoje.getFullYear());
    const prefixo = `${ano}-${mes}`;

    const mesAnteriorDate = new Date(Number(ano), Number(mes) - 2, 1);
    const prefixoAnt = `${mesAnteriorDate.getFullYear()}-${String(mesAnteriorDate.getMonth() + 1).padStart(2, '0')}`;

    const [atual, anterior, porCategoria, cats] = await Promise.all([
      db.query(
        `SELECT tipo, SUM(valor) AS total FROM transacoes
         WHERE user_id = ? AND data LIKE ? AND categoria != 'Transferência interna'
         GROUP BY tipo`,
        [req.user.id, `${prefixo}%`]
      ),
      db.query(
        `SELECT tipo, SUM(valor) AS total FROM transacoes
         WHERE user_id = ? AND data LIKE ? AND categoria != 'Transferência interna'
         GROUP BY tipo`,
        [req.user.id, `${prefixoAnt}%`]
      ),
      db.query(
        `SELECT categoria, tipo, SUM(valor) AS total, COUNT(*) AS qtd FROM transacoes
         WHERE user_id = ? AND data LIKE ? AND categoria IS NOT NULL AND categoria != 'Transferência interna'
         GROUP BY categoria, tipo ORDER BY total DESC`,
        [req.user.id, `${prefixo}%`]
      ),
      db.query(
        `SELECT nome, grupo FROM categorias WHERE user_id IS NULL OR user_id = ?`,
        [req.user.id]
      ),
    ]);

    const tot = (rows, t) => Number(rows.find(r => r.tipo === t)?.total || 0);
    const entradas = tot(atual.rows, 'entrada');
    const saidas   = tot(atual.rows, 'saida');
    const antE     = tot(anterior.rows, 'entrada');
    const antS     = tot(anterior.rows, 'saida');

    // Resumo por GRUPO (categoria DRE) — soma as subcategorias dentro de cada grupo.
    const grupoDe = {};
    cats.rows.forEach(c => { grupoDe[c.nome] = c.grupo || 'Outros'; });
    const ORDEM_DRE = [
      'Faturamento', 'Outras entradas',
      'Impostos e Taxas', 'Custos dos Produtos (CMV)', 'Pessoal', 'Ocupação e Estrutura',
      'Marketing e Vendas', 'Despesas Administrativas', 'Logística e Transporte',
      'Despesas Financeiras', 'Outros',
    ];
    const mapaGrupos = {};
    porCategoria.rows.forEach(r => {
      const g = grupoDe[r.categoria] || 'Outros';
      const key = `${g}|${r.tipo}`;
      if (!mapaGrupos[key]) mapaGrupos[key] = { grupo: g, tipo: r.tipo, total: 0 };
      mapaGrupos[key].total += Number(r.total);
    });
    const por_grupo = Object.values(mapaGrupos)
      .map(g => ({ ...g, total: Math.round(g.total * 100) / 100 }))
      .sort((a, b) => {
        const ia = ORDEM_DRE.indexOf(a.grupo); const ib = ORDEM_DRE.indexOf(b.grupo);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      });

    res.json({
      periodo: { mes: Number(mes), ano: Number(ano) },
      receita_total:    entradas,
      custos_totais:    saidas,
      resultado_liquido: entradas - saidas,
      comparativo_mes_anterior: {
        receita_total:    antE,
        custos_totais:    antS,
        resultado_liquido: antE - antS,
        variacao_receita_pct:    antE > 0 ? (((entradas - antE) / antE) * 100).toFixed(1) : null,
        variacao_resultado_pct:  (antE - antS) !== 0
          ? ((((entradas - saidas) - (antE - antS)) / Math.abs(antE - antS)) * 100).toFixed(1)
          : null,
      },
      por_categoria: porCategoria.rows.map(r => ({
        categoria: r.categoria,
        tipo:      r.tipo,
        total:     Number(r.total),
        qtd:       Number(r.qtd),
      })),
      por_grupo,
    });
  } catch (err) { next(err); }
}

// Relatório flexível com filtros: período (inicio/fim), tipo, grupo (categoria DRE), categoria (subcategoria)
async function relatorio(req, res, next) {
  try {
    const uid = req.user.id;
    const hoje = new Date();

    // Período: inicio/fim em YYYY-MM-DD. Padrão = mês atual.
    let inicio = req.query.inicio;
    let fim = req.query.fim;
    if (!inicio || !fim) {
      const y = hoje.getFullYear(), m = hoje.getMonth();
      inicio = `${y}-${String(m + 1).padStart(2, '0')}-01`;
      const ultimoDia = new Date(y, m + 1, 0).getDate();
      fim = `${y}-${String(m + 1).padStart(2, '0')}-${String(ultimoDia).padStart(2, '0')}`;
    }

    const tipo = req.query.tipo;           // 'entrada' | 'saida' | undefined (tudo)
    const grupoFiltro = req.query.grupo;   // categoria DRE
    const categoriaFiltro = req.query.categoria; // subcategoria

    // Mapa subcategoria(nome) -> grupo (categoria DRE)
    const cats = await db.query(
      `SELECT nome, grupo FROM categorias WHERE user_id IS NULL OR user_id = ?`,
      [uid]
    );
    const grupoDe = {};
    cats.rows.forEach(c => { grupoDe[c.nome] = c.grupo || 'Outros'; });

    // Agrega transações no período com os filtros aplicáveis em SQL
    const where = ['user_id = ?', 'data >= ?', 'data <= ?', 'categoria IS NOT NULL'];
    const params = [uid, inicio, fim];
    if (tipo === 'entrada' || tipo === 'saida') { where.push('tipo = ?'); params.push(tipo); }
    if (categoriaFiltro) { where.push('categoria = ?'); params.push(categoriaFiltro); }

    const agg = await db.query(
      `SELECT categoria, tipo, SUM(valor) AS total, COUNT(*) AS qtd
       FROM transacoes WHERE ${where.join(' AND ')}
       GROUP BY categoria, tipo`,
      params
    );

    // Anexa o grupo (categoria DRE) e aplica o filtro de grupo em memória
    let itens = agg.rows.map(r => ({
      categoria: r.categoria,
      grupo:     grupoDe[r.categoria] || 'Outros',
      tipo:      r.tipo,
      total:     Number(r.total),
      qtd:       Number(r.qtd),
    }));
    if (grupoFiltro) itens = itens.filter(i => i.grupo === grupoFiltro);

    // Totais (exclui Transferência interna do resultado)
    const operacionais = itens.filter(i => i.categoria !== 'Transferência interna');
    const entradas = operacionais.filter(i => i.tipo === 'entrada').reduce((a, i) => a + i.total, 0);
    const saidas   = operacionais.filter(i => i.tipo === 'saida').reduce((a, i) => a + i.total, 0);

    res.json({
      periodo: { inicio, fim },
      totais: { entradas, saidas, resultado: entradas - saidas },
      itens,
    });
  } catch (err) { next(err); }
}

async function evolucao(req, res, next) {
  try {
    const { rows } = await db.query(
      `SELECT strftime('%Y', data) AS ano,
              strftime('%m', data) AS mes,
              tipo, SUM(valor) AS total
       FROM transacoes
       WHERE user_id = ?
         AND data >= date('now', '-12 months')
         AND categoria != 'Transferência interna'
       GROUP BY ano, mes, tipo
       ORDER BY ano, mes`,
      [req.user.id]
    );

    const meses = {};
    for (const r of rows) {
      const key = `${r.ano}-${r.mes}`;
      if (!meses[key]) meses[key] = { ano: Number(r.ano), mes: Number(r.mes), entradas: 0, saidas: 0 };
      if (r.tipo === 'entrada') meses[key].entradas = Number(r.total);
      else meses[key].saidas = Number(r.total);
    }

    res.json({ evolucao: Object.values(meses) });
  } catch (err) { next(err); }
}

module.exports = { resumoMes, evolucao, relatorio };
