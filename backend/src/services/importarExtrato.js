const crypto = require('crypto');
const logger = require('../config/logger');

// ---------- Helpers ----------

// Converte valor em string (formato BR ou US) para número
function parseValor(str) {
  if (typeof str === 'number') return str;
  let s = String(str).trim().replace(/[R$\s]/g, '');
  if (s === '') return NaN;
  // Formato BR: 1.234,56 -> 1234.56 | Formato US: 1,234.56 -> 1234.56
  if (s.includes(',') && s.includes('.')) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
  } else if (s.includes(',')) {
    s = s.replace(',', '.');
  }
  return parseFloat(s);
}

// Normaliza data para YYYY-MM-DD a partir de vários formatos
function parseData(str) {
  if (!str) return null;
  const s = String(str).trim();
  // YYYYMMDD (OFX)
  let m = s.match(/^(\d{4})(\d{2})(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  // DD/MM/YYYY ou DD-MM-YYYY ou DD.MM.YYYY
  m = s.match(/^(\d{2})[\/\-.](\d{2})[\/\-.](\d{2,4})/);
  if (m) {
    let ano = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${ano}-${m[2]}-${m[1]}`;
  }
  // YYYY-MM-DD
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  return null;
}

// Gera hash para deduplicação (data+valor+descrição)
function hashTransacao(t) {
  return 'imp:' + crypto.createHash('sha1')
    .update(`${t.data}|${t.valor}|${t.descricao}`.toLowerCase())
    .digest('hex').slice(0, 24);
}

function montar(descricao, valor, data) {
  if (!data || isNaN(valor) || valor === 0) return null;
  const tipo = valor >= 0 ? 'entrada' : 'saida';
  const t = {
    descricao: (descricao || 'Transação').trim().slice(0, 200),
    valor: Math.abs(valor),
    tipo,
    data,
  };
  t.belvo_id = hashTransacao(t);
  return t;
}

// ---------- OFX ----------
function parseOFX(texto) {
  const transacoes = [];
  const blocos = texto.split(/<STMTTRN>/i).slice(1);
  for (const bloco of blocos) {
    const tag = (nome) => {
      const m = bloco.match(new RegExp(`<${nome}>([^<\\r\\n]*)`, 'i'));
      return m ? m[1].trim() : '';
    };
    const valor = parseValor(tag('TRNAMT'));
    const data = parseData(tag('DTPOSTED'));
    const descricao = tag('MEMO') || tag('NAME') || tag('TRNTYPE');
    const t = montar(descricao, valor, data);
    if (t) transacoes.push(t);
  }
  return transacoes;
}

// ---------- CSV ----------
function detectarSeparador(linha) {
  const c = { ';': 0, ',': 0, '\t': 0 };
  for (const ch of linha) if (ch in c) c[ch]++;
  return Object.entries(c).sort((a, b) => b[1] - a[1])[0][0];
}

function parseCSV(texto) {
  const linhas = texto.split(/\r?\n/).filter(l => l.trim());
  if (linhas.length === 0) return [];
  const sep = detectarSeparador(linhas[0]);

  const split = (l) => l.split(sep).map(c => c.trim().replace(/^"|"$/g, ''));

  // Tenta achar cabeçalho conhecido
  const header = split(linhas[0]).map(h => h.toLowerCase());
  const temHeader = header.some(h => /data|date|valor|amount|hist|descri|memo/.test(h));

  const idx = (nomes) => header.findIndex(h => nomes.some(n => h.includes(n)));
  let iData = idx(['data', 'date']);
  let iDesc = idx(['descri', 'hist', 'memo', 'lan', 'detalhe']);
  let iValor = idx(['valor', 'amount', 'value']);

  // Fallback posicional: data, descrição, valor
  if (iData < 0) iData = 0;
  if (iDesc < 0) iDesc = 1;
  if (iValor < 0) iValor = 2;

  const transacoes = [];
  const inicio = temHeader ? 1 : 0;
  for (let i = inicio; i < linhas.length; i++) {
    const cols = split(linhas[i]);
    if (cols.length < 2) continue;
    const data = parseData(cols[iData]);
    const valor = parseValor(cols[iValor]);
    const t = montar(cols[iDesc], valor, data);
    if (t) transacoes.push(t);
  }
  return transacoes;
}

// ---------- PDF (melhor esforço) ----------
async function parsePDF(buffer) {
  const { PDFParse } = require('pdf-parse');
  const parser = new PDFParse({ data: new Uint8Array(buffer) });
  const result = await parser.getText();
  const texto = typeof result === 'string' ? result : (result.text || '');
  const linhas = texto.split(/\r?\n/);
  const transacoes = [];

  // Heurística: linha contendo uma data e um valor monetário
  const reData = /(\d{2}[\/\-.]\d{2}[\/\-.]\d{2,4})/;
  const reValor = /(-?\s*R?\$?\s*\d{1,3}(?:\.\d{3})*,\d{2}|-?\d+\.\d{2})\s*$/;

  for (const linha of linhas) {
    const mData = linha.match(reData);
    const mValor = linha.match(reValor);
    if (!mData || !mValor) continue;
    const data = parseData(mData[1]);
    let bruto = mValor[1];
    // Detecta sinal negativo (D / - / parênteses)
    const negativo = /-/.test(bruto) || /\(.*\)/.test(linha) || /\bD\b\s*$/.test(linha);
    let valor = Math.abs(parseValor(bruto));
    if (negativo) valor = -valor;
    // Descrição = linha sem a data e sem o valor
    const descricao = linha
      .replace(mData[1], '')
      .replace(mValor[1], '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    const t = montar(descricao, valor, data);
    if (t) transacoes.push(t);
  }
  return transacoes;
}

// ---------- Dispatcher ----------
async function parsear(formato, conteudo, base64) {
  try {
    if (formato === 'ofx') return parseOFX(conteudo);
    if (formato === 'csv') return parseCSV(conteudo);
    if (formato === 'pdf') return await parsePDF(Buffer.from(base64, 'base64'));
    return [];
  } catch (err) {
    logger.error('Erro ao parsear extrato', { formato, error: err.message });
    throw err;
  }
}

module.exports = { parsear };
