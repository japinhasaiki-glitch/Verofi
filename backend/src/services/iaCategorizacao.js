const Anthropic = require('@anthropic-ai/sdk');
const db = require('../config/database');
const logger = require('../config/logger');

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const CATEGORIAS_SISTEMA = {
  entrada: [
    'Receita de vendas', 'Receita delivery', 'Receita Ceilândia', 'Outros recebimentos',
    'Venda de serviços', 'Receita online / e-commerce', 'Receita marketplace',
    'Antecipação de recebíveis', 'Empréstimo recebido',
    'Transferência interna',
  ],
  saida: [
    // Estoque e Insumos
    'Ingredientes', 'Embalagem', 'Mercadoria / Estoque', 'Matéria-prima',
    // Pessoal
    'Funcionário CLT', 'Funcionário diária', 'Pró-labore',
    'Férias e 13º', 'Encargos trabalhistas', 'Terceirizado / PJ',
    // Infraestrutura
    'Aluguel', 'Gás cozinha', 'Internet', 'Energia elétrica',
    'Água e esgoto', 'Condomínio / IPTU', 'Manutenção / Reparos', 'Material de limpeza',
    // Taxas e Comissões
    'Delivery (taxa iFood)', 'Taxa cartão / Maquininha', 'Taxa marketplace', 'Taxa bancária',
    // Impostos
    'DAS / Simples Nacional', 'Outros impostos',
    // Transporte
    'Motoboy', 'Combustível', 'Frete / Logística', 'Transporte próprio',
    // Marketing e Vendas
    'Marketing',
    // Gestão
    'Contabilidade', 'Sistema PDV', 'Assinatura / Software',
    'Material de escritório', 'Serviços profissionais',
    // Financeiro
    'Parcela empréstimo', 'Juros e tarifas', 'Transferência interna',
    // Outros
    'Outros custos',
  ],
};

const TODAS_CATEGORIAS = [...new Set([...CATEGORIAS_SISTEMA.entrada, ...CATEGORIAS_SISTEMA.saida])];

// Busca até 5 correções anteriores do usuário para few-shot
async function buscarExemplosSimilares(userId, descricao) {
  const { rows } = await db.query(
    `SELECT descricao, categoria
     FROM transacoes
     WHERE user_id = $1
       AND revisada = true
       AND categoria IS NOT NULL
       AND descricao ILIKE $2
     ORDER BY criado_em DESC
     LIMIT 5`,
    [userId, `%${descricao.split(' ')[0]}%`]
  );
  return rows;
}

async function categorizarTransacao({ userId, descricao, valor, tipo }) {
  const exemplos = await buscarExemplosSimilares(userId, descricao);

  let fewShot = '';
  if (exemplos.length > 0) {
    fewShot = '\n\nExemplos de correções anteriores deste usuário:\n' +
      exemplos.map(e => `  "${e.descricao}" → ${e.categoria}`).join('\n');
  }

  const categoriasDisponiveis = CATEGORIAS_SISTEMA[tipo] ?? TODAS_CATEGORIAS;

  const prompt = `Você é um assistente de categorização financeira para pequenos negócios brasileiros.
Categorize a seguinte transação:

Descrição: ${descricao}
Valor: R$${Number(valor).toFixed(2)}
Tipo: ${tipo === 'entrada' ? 'Entrada (receita)' : 'Saída (custo)'}

Categorias disponíveis: ${categoriasDisponiveis.join(', ')}${fewShot}

Responda APENAS com o nome exato da categoria, sem explicação.`;

  try {
    const response = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 30,
      messages: [{ role: 'user', content: prompt }],
    });

    const categoria = response.content[0].text.trim();

    // Valida que a resposta é uma das categorias conhecidas
    if (TODAS_CATEGORIAS.includes(categoria)) {
      return categoria;
    }

    logger.warn('IA retornou categoria fora da lista', { categoria, descricao });
    return tipo === 'entrada' ? 'Outros recebimentos' : 'Outros custos';
  } catch (err) {
    logger.error('Erro ao chamar Claude Haiku', { error: err.message });
    return tipo === 'entrada' ? 'Outros recebimentos' : 'Outros custos';
  }
}

// Sugere categoria + nível de confiança para um lote (usado na revisão da importação).
// Sem a chave da IA, devolve tudo como 'baixa' (cai para revisão manual).
async function sugerirCategorias(transacoes) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return transacoes.map(t => ({ id: t.id, categoria: null, confianca: 'baixa' }));
  }

  const lista = transacoes
    .map((t, i) => `${i}. [${t.tipo === 'entrada' ? 'entrada' : 'saida'}] R$${Number(t.valor).toFixed(2)} - ${t.descricao}`)
    .join('\n');

  const prompt = `Você categoriza transações de pequenos negócios brasileiros.

Categorias de ENTRADA: ${CATEGORIAS_SISTEMA.entrada.join(', ')}
Categorias de SAÍDA: ${CATEGORIAS_SISTEMA.saida.join(', ')}

Transações:
${lista}

Para cada uma, escolha a categoria exata da lista do tipo correto e diga a confiança:
"alta" se a descrição deixa claro, "baixa" se for ambígua ou genérica.

Responda APENAS com um array JSON, sem texto extra:
[{"i":0,"categoria":"nome exato","confianca":"alta|baixa"}]`;

  try {
    const response = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 2048,
      messages: [{ role: 'user', content: prompt }],
    });
    const texto = response.content[0].text;
    const ini = texto.indexOf('['), fim = texto.lastIndexOf(']');
    const parsed = JSON.parse(texto.slice(ini, fim + 1));

    const todas = [...CATEGORIAS_SISTEMA.entrada, ...CATEGORIAS_SISTEMA.saida];
    return transacoes.map((t, i) => {
      const s = parsed.find(p => p.i === i);
      const categoriaValida = s && todas.includes(s.categoria) ? s.categoria : null;
      return {
        id: t.id,
        categoria: categoriaValida,
        confianca: categoriaValida && s.confianca === 'alta' ? 'alta' : 'baixa',
      };
    });
  } catch (err) {
    logger.error('Erro ao sugerir categorias', { error: err.message });
    return transacoes.map(t => ({ id: t.id, categoria: null, confianca: 'baixa' }));
  }
}

// Categoriza um lote de transações sem categoria (chamado após sync Belvo)
async function categorizarLote(userId) {
  const { rows } = await db.query(
    `SELECT id, descricao, valor, tipo
     FROM transacoes
     WHERE user_id = $1 AND categoria IS NULL
     ORDER BY data DESC
     LIMIT 50`,
    [userId]
  );

  if (rows.length === 0) return 0;

  let count = 0;
  for (const tx of rows) {
    const categoria = await categorizarTransacao({
      userId,
      descricao: tx.descricao,
      valor: tx.valor,
      tipo: tx.tipo,
    });

    await db.query(
      'UPDATE transacoes SET categoria = $1 WHERE id = $2',
      [categoria, tx.id]
    );
    count++;
  }

  logger.info('Lote de categorização concluído', { userId, count });
  return count;
}

module.exports = { categorizarTransacao, categorizarLote, sugerirCategorias };
