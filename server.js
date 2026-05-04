const express = require("express");
const path = require("path");
const { initDb, saveMatchResult, getTopResults } = require("./src/db");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", (_, res) => {
  res.json({ status: "ok" });
});

app.get("/api/leaderboard", async (_, res) => {
  try {
    const rows = await getTopResults(15);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: "Не удалось загрузить таблицу лидеров" });
  }
});

app.post("/api/match", async (req, res) => {
  const { playerName, outcome, turns, score, usedWeapons } = req.body || {};

  if (!playerName || !outcome || !Number.isFinite(turns) || !Number.isFinite(score)) {
    return res.status(400).json({ error: "Некорректные данные матча" });
  }

  try {
    const id = await saveMatchResult({
      playerName: String(playerName).slice(0, 30),
      outcome,
      turns,
      score,
      usedWeapons: Array.isArray(usedWeapons) ? usedWeapons.join(", ") : ""
    });
    res.status(201).json({ id });
  } catch (error) {
    res.status(500).json({ error: "Не удалось сохранить матч" });
  }
});

async function bootstrap() {
  await initDb();
  app.listen(PORT, () => {
    console.log(`Logic Battle server started at http://localhost:${PORT}`);
  });
}

bootstrap();
