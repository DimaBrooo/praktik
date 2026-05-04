const path = require("path");
const sqlite3 = require("sqlite3").verbose();

const dbPath = path.join(__dirname, "..", "game.db");
const db = new sqlite3.Database(dbPath);

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) {
        reject(err);
      } else {
        resolve(this);
      }
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) {
        reject(err);
      } else {
        resolve(rows);
      }
    });
  });
}

async function initDb() {
  await run(`
    CREATE TABLE IF NOT EXISTS match_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      player_name TEXT NOT NULL,
      outcome TEXT NOT NULL,
      turns INTEGER NOT NULL,
      score INTEGER NOT NULL,
      used_weapons TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

async function saveMatchResult({ playerName, outcome, turns, score, usedWeapons }) {
  const result = await run(
    `INSERT INTO match_results (player_name, outcome, turns, score, used_weapons)
     VALUES (?, ?, ?, ?, ?)`,
    [playerName, outcome, turns, score, usedWeapons]
  );
  return result.lastID;
}

async function getTopResults(limit = 15) {
  return all(
    `SELECT player_name AS playerName, outcome, turns, score, used_weapons AS usedWeapons, created_at AS playedAt
     FROM match_results
     ORDER BY score DESC, turns ASC
     LIMIT ?`,
    [limit]
  );
}

module.exports = {
  initDb,
  saveMatchResult,
  getTopResults
};
