require('dotenv').config();
const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', '..', 'data', 'verofi.db');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Tabela de controle de migrations
db.exec(`
  CREATE TABLE IF NOT EXISTS migrations (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    filename   TEXT UNIQUE NOT NULL,
    applied_at TEXT NOT NULL DEFAULT (datetime('now'))
  )
`);

const files = fs.readdirSync(__dirname)
  .filter(f => f.endsWith('.sql'))
  .sort();

for (const file of files) {
  const jaAplicado = db.prepare('SELECT id FROM migrations WHERE filename = ?').get(file);
  if (jaAplicado) {
    console.log(`  ✓ ${file} (já aplicado)`);
    continue;
  }

  const sql = fs.readFileSync(path.join(__dirname, file), 'utf8');
  try {
    db.exec(sql);
    db.prepare('INSERT INTO migrations (filename) VALUES (?)').run(file);
    console.log(`  ✅ ${file}`);
  } catch (err) {
    console.error(`  ❌ Erro em ${file}: ${err.message}`);
    process.exit(1);
  }
}

console.log('\nMigrations concluídas. Banco em:', DB_PATH);
db.close();
