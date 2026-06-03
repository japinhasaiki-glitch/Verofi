const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, '..', '..', 'data', 'verofi.db');

// Garante que a pasta data/ existe
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);

// Performance: WAL mode para leituras concorrentes
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Adapta a interface do pg (query com $1,$2...) para better-sqlite3 (com ?,?...)
// Isso permite que todos os controllers funcionem sem mudança
function query(sql, inputParams = []) {
  // Suporta dois estilos de placeholder:
  //  - estilo pg ($1, $2...): converte para ? expandindo os parâmetros na ordem de
  //    aparição — assim placeholders reusados (ex: $6,$6) e fora de ordem funcionam.
  //  - estilo sqlite (? literal): passa os parâmetros como vieram.
  let converted, params;
  if (/\$\d+/.test(sql)) {
    params = [];
    converted = sql.replace(/\$(\d+)/g, (_, n) => {
      params.push(inputParams[Number(n) - 1]);
      return '?';
    });
  } else {
    converted = sql;
    params = inputParams;
  }

  // Detecta tipo de comando
  const verb = converted.trim().split(/\s+/)[0].toUpperCase();

  try {
    if (verb === 'SELECT' || (verb === 'WITH' && converted.toUpperCase().includes('SELECT'))) {
      const stmt = db.prepare(converted);
      const rows = stmt.all(...params);
      return { rows };
    }

    if (verb === 'INSERT' && converted.toUpperCase().includes('RETURNING')) {
      // SQLite não tem RETURNING — simula com lastInsertRowid ou SELECT após
      const withoutReturning = converted.replace(/RETURNING[\s\S]+$/i, '').trim();
      const returningCols = converted.match(/RETURNING\s+([\s\S]+)$/i)?.[1];
      const stmt = db.prepare(withoutReturning);
      const info = stmt.run(...params);

      // Re-busca a linha inserida
      if (returningCols && returningCols.trim() !== '*') {
        // Tenta buscar pelo rowid
        const table = converted.match(/INSERT\s+(?:OR\s+\w+\s+)?INTO\s+(\w+)/i)?.[1];
        if (table) {
          const row = db.prepare(`SELECT * FROM ${table} WHERE rowid = ?`).get(info.lastInsertRowid);
          return { rows: row ? [row] : [], rowCount: info.changes };
        }
      }
      return { rows: [], rowCount: info.changes };
    }

    if (verb === 'UPDATE' && converted.toUpperCase().includes('RETURNING')) {
      // Para UPDATE RETURNING: executa update, depois busca as linhas afetadas
      // Estratégia: captura a condição WHERE e re-busca
      const withoutReturning = converted.replace(/RETURNING[\s\S]+$/i, '').trim();
      const stmt = db.prepare(withoutReturning);
      const info = stmt.run(...params);

      // Tenta buscar linha atualizada pela mesma condição WHERE
      const table = converted.match(/UPDATE\s+(\w+)/i)?.[1];
      const whereMatch = converted.match(/WHERE\s+([\s\S]+?)(?:\s+RETURNING|$)/i)?.[1];
      if (table && whereMatch) {
        // Re-executa SELECT com os mesmos params do WHERE
        const whereParams = params.slice(params.length - (whereMatch.match(/\?/g) || []).length);
        const row = db.prepare(`SELECT * FROM ${table} WHERE ${whereMatch.replace(/\$\d+/g,'?')}`).get(...whereParams);
        return { rows: row ? [row] : [], rowCount: info.changes };
      }
      return { rows: [], rowCount: info.changes };
    }

    // INSERT, UPDATE, DELETE simples
    const stmt = db.prepare(converted);
    const info = stmt.run(...params);
    return { rows: [], rowCount: info.changes };
  } catch (err) {
    // Ignora erros de "já existe" em CREATE TABLE/INDEX IF NOT EXISTS
    if (err.message.includes('already exists')) return { rows: [], rowCount: 0 };
    throw err;
  }
}

// Compatibilidade com pool.query usado nos controllers
module.exports = { query };
