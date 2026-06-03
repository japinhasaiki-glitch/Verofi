const https = require('https');
const logger = require('../config/logger');

const BELVO_BASE = process.env.BELVO_ENV === 'production'
  ? 'https://api.belvo.com'
  : 'https://sandbox.belvo.com';

const AUTH = Buffer.from(
  `${process.env.BELVO_SECRET_ID}:${process.env.BELVO_SECRET_PASSWORD}`
).toString('base64');

function request(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(`${BELVO_BASE}${path}`);
    const options = {
      hostname: url.hostname,
      path: url.pathname + url.search,
      method,
      headers: {
        Authorization: `Basic ${AUTH}`,
        'Content-Type': 'application/json',
      },
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (res.statusCode >= 400) {
            const err = new Error(`Belvo API error ${res.statusCode}`);
            err.status = res.statusCode;
            err.body = parsed;
            return reject(err);
          }
          resolve(parsed);
        } catch {
          reject(new Error('Resposta inválida da Belvo'));
        }
      });
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

// Indica se as credenciais da Belvo estão configuradas
function configurado() {
  return Boolean(process.env.BELVO_SECRET_ID && process.env.BELVO_SECRET_PASSWORD);
}

// Gera um access token para o widget Connect (fluxo Open Finance correto:
// o usuário autoriza o banco dentro do widget, sem expor senha ao nosso servidor)
async function gerarWidgetToken() {
  return request('POST', '/api/token/', {
    id: process.env.BELVO_SECRET_ID,
    password: process.env.BELVO_SECRET_PASSWORD,
    scopes: 'read_institutions,write_links,read_links',
  });
}

// Cria um link de conexão para o usuário autorizar via Open Finance (uso sandbox/teste)
async function criarLink(instituicao) {
  return request('POST', '/api/links/', {
    institution: instituicao,
    access_mode: 'recurrent',
  });
}

// Lista transações de um link nos últimos N dias
async function buscarTransacoes(linkId, diasAtras = 30) {
  const dataInicio = new Date();
  dataInicio.setDate(dataInicio.getDate() - diasAtras);
  const de = dataInicio.toISOString().split('T')[0];
  const ate = new Date().toISOString().split('T')[0];

  return request('GET', `/api/transactions/?link=${linkId}&date_from=${de}&date_to=${ate}&page_size=100`);
}

// Normaliza a transação Belvo para o formato Verofi
function normalizarTransacao(tx, userId, conexaoId) {
  const valor = Math.abs(tx.amount);
  const tipo = tx.type === 'INFLOW' ? 'entrada' : 'saida';

  return {
    user_id: userId,
    conexao_id: conexaoId,
    descricao: tx.description || tx.merchant?.name || 'Transação',
    valor,
    tipo,
    data: tx.value_date || tx.accounting_date,
    belvo_id: tx.id,
    categoria: null, // será preenchido pela IA
  };
}

module.exports = { configurado, gerarWidgetToken, criarLink, buscarTransacoes, normalizarTransacao };
