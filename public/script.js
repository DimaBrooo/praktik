const SIZE = 10;
const FLEET = [4, 3, 3, 2, 2, 2, 1, 1, 1, 1];

const playerBoardEl = document.getElementById("playerBoard");
const enemyBoardEl = document.getElementById("enemyBoard");
const statusText = document.getElementById("statusText");
const weaponInfo = document.getElementById("weaponInfo");

const randomizeBtn = document.getElementById("randomizeBtn");
const clearBtn = document.getElementById("clearBtn");
const startBtn = document.getElementById("startBtn");
const refreshLeaderboardBtn = document.getElementById("refreshLeaderboardBtn");
const autoFinishBtn = document.getElementById("autoFinishBtn");
const rotateBtn = document.getElementById("rotateBtn");
const playerNameInput = document.getElementById("playerName");
const levelSelect = document.getElementById("levelSelect");
const difficultySelect = document.getElementById("difficultySelect");
const aiMoodEl = document.getElementById("aiMood");
const playerRankEl = document.getElementById("playerRank");
const placementInfoEl = document.getElementById("placementInfo");
const campaignBadgeEl = document.getElementById("campaignBadge");
const campaignProgressEl = document.getElementById("campaignProgress");
const rewardListEl = document.getElementById("rewardList");

let gameStarted = false;
let playerTurn = true;
let selectedWeapon = "single";
let usedWeapons = new Set();
let turns = 0;

let playerBoard = createEmptyBoard();
let enemyBoard = createEmptyBoard();

let playerShipsPlaced = 0;
let shipToPlaceIndex = 0;
let placeHorizontal = true;
let hoveredCell = null;

const playerShots = new Set();
const enemyShots = new Set();
let enemyMode = "hunt";
let aiTarget = null;
let playerDifficulty = "olymp";

const campaignStages = [
  { id: "7", label: "7 класс", reward: "📐 +5 к очкам за радар" },
  { id: "8", label: "8 класс", reward: "🧮 +10 к очкам за крест" },
  { id: "9", label: "9 класс", reward: "📊 +15 к очкам за nuke" },
  { id: "10", label: "10 класс", reward: "🔬 +20 к базовым очкам" },
  { id: "11", label: "11 класс", reward: "🛰️ Радар показывает +1 сектор" },
  { id: "101", label: "1 курс", reward: "🎯 +20 к умной торпеде" },
  { id: "102", label: "2 курс", reward: "⚡ +30 к победному бонусу" },
  { id: "103", label: "3 курс", reward: "🧠 +40 к победному бонусу" },
  { id: "104", label: "4 курс", reward: "🏅 +60 к победному бонусу" }
];

let campaignProgress = loadCampaignProgress();

const weaponUnlockState = {
  radar: false,
  cross: false,
  nuke: false,
  smart: false,
  timebomb: false
};

initBoards();
bindEvents();
refreshLeaderboard();
updateStatus("Поставьте корабли по классическим правилам: 10 кораблей.");
updateWeaponButtons();
updateAcademicLevel();
renderCampaign();
updatePlacementInfo();

function createEmptyBoard() {
  return Array.from({ length: SIZE }, () =>
    Array.from({ length: SIZE }, () => ({
      ship: false,
      hit: false,
      diagonalMark: false
    }))
  );
}

function bindEvents() {
  randomizeBtn.addEventListener("click", () => {
    if (gameStarted) return;
    playerBoard = createEmptyBoard();
    placeFleetRandom(playerBoard);
    shipToPlaceIndex = FLEET.length;
    playerShipsPlaced = 20;
    drawBoards();
    updatePlacementInfo();
    updateStatus("Ваши корабли расставлены случайно. Нажмите 'Начать бой'.");
  });

  clearBtn.addEventListener("click", () => {
    if (gameStarted) return;
    playerBoard = createEmptyBoard();
    shipToPlaceIndex = 0;
    playerShipsPlaced = 0;
    drawBoards();
    updatePlacementInfo();
    updateStatus("Поле очищено. Расставляйте корабли вручную.");
  });

  startBtn.addEventListener("click", startGame);
  refreshLeaderboardBtn.addEventListener("click", refreshLeaderboard);
  levelSelect.addEventListener("change", updateAcademicLevel);
  difficultySelect.addEventListener("change", () => {
    playerDifficulty = difficultySelect.value;
    updateAiMood(`🤖 ИИ: выбран режим "${difficultyLabel(playerDifficulty)}"`);
  });
  autoFinishBtn.addEventListener("click", autoFinishPlacement);
  rotateBtn.addEventListener("click", () => {
    if (gameStarted) return;
    placeHorizontal = !placeHorizontal;
    updateStatus(`Поворот корабля: ${placeHorizontal ? "горизонтально" : "вертикально"}`);
  });

  document.querySelectorAll(".weapon-btn").forEach((btn) => {
    btn.addEventListener("click", () => onWeaponSelect(btn.dataset.weapon));
  });

  window.addEventListener("keydown", (e) => {
    if (e.key.toLowerCase() === "r" && !gameStarted) {
      placeHorizontal = !placeHorizontal;
      updateStatus(`Поворот корабля: ${placeHorizontal ? "горизонтально" : "вертикально"}`);
    }
  });
}

function initBoards() {
  renderGrid(playerBoardEl, true);
  renderGrid(enemyBoardEl, false);
}

function renderGrid(container, isPlayerGrid) {
  container.innerHTML = "";
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.dataset.x = String(x);
      cell.dataset.y = String(y);

      if (isPlayerGrid) {
        cell.addEventListener("click", () => onPlayerGridClick(x, y));
        cell.addEventListener("contextmenu", (event) => {
          event.preventDefault();
          if (gameStarted) return;
          placeHorizontal = !placeHorizontal;
          drawBoards();
        });
        cell.addEventListener("mouseenter", () => {
          hoveredCell = { x, y };
          if (!gameStarted) drawBoards();
        });
        cell.addEventListener("mouseleave", () => {
          hoveredCell = null;
          if (!gameStarted) drawBoards();
        });
      } else {
        cell.addEventListener("click", () => onEnemyGridClick(x, y));
      }
      container.appendChild(cell);
    }
  }
  drawBoards();
}

function drawBoards() {
  drawSingleBoard(playerBoardEl, playerBoard, true);
  drawSingleBoard(enemyBoardEl, enemyBoard, false);
}

function drawSingleBoard(container, board, revealShips) {
  const cells = container.querySelectorAll(".cell");
  cells.forEach((el) => {
    const x = Number(el.dataset.x);
    const y = Number(el.dataset.y);
    const item = board[y][x];
    el.className = "cell";

    if (item.hit && item.ship) {
      el.classList.add("hit");
      el.textContent = "X";
    } else if (item.hit && !item.ship) {
      el.classList.add("miss");
      el.textContent = "•";
    } else {
      el.textContent = "";
    }

    if (revealShips && item.ship && !item.hit) {
      el.classList.add("player-ship");
    }

    if (!revealShips && item.hit && !item.ship && item.diagonalMark) {
      el.classList.add("diagonal-mark");
    }
    if (revealShips && item.hit && !item.ship && item.diagonalMark) {
      el.classList.add("diagonal-mark");
    }
  });

  if (revealShips && !gameStarted && hoveredCell && shipToPlaceIndex < FLEET.length) {
    paintPlacementPreview(container, board, hoveredCell.x, hoveredCell.y);
  }
}

function paintPlacementPreview(container, board, x, y) {
  const len = FLEET[shipToPlaceIndex];
  const ok = canPlaceShip(board, x, y, len, placeHorizontal);
  for (let i = 0; i < len; i += 1) {
    const nx = placeHorizontal ? x + i : x;
    const ny = placeHorizontal ? y : y + i;
    if (!inBounds(nx, ny)) continue;
    const target = container.querySelector(`.cell[data-x="${nx}"][data-y="${ny}"]`);
    if (!target) continue;
    target.classList.add(ok ? "preview-ok" : "preview-bad");
  }
}

function onPlayerGridClick(x, y) {
  if (gameStarted) return;
  if (shipToPlaceIndex >= FLEET.length) return;

  const len = FLEET[shipToPlaceIndex];
  if (!canPlaceShip(playerBoard, x, y, len, placeHorizontal)) {
    updateStatus("Нельзя ставить корабль здесь. Корабли не должны касаться.");
    return;
  }

  placeShip(playerBoard, x, y, len, placeHorizontal);
  shipToPlaceIndex += 1;
  playerShipsPlaced += len;
  drawBoards();
  updatePlacementInfo();

  if (shipToPlaceIndex >= FLEET.length) {
    updateStatus("Все корабли поставлены. Нажмите 'Начать бой'.");
  } else {
    updateStatus(
      `Поставлен корабль длины ${len}. Следующий: ${FLEET[shipToPlaceIndex]}. Клавиша R поворачивает.`
    );
  }
}

function autoFinishPlacement() {
  if (gameStarted) return;
  while (shipToPlaceIndex < FLEET.length) {
    const len = FLEET[shipToPlaceIndex];
    let placed = false;
    let guard = 0;
    while (!placed && guard < 1000) {
      guard += 1;
      const x = rand(0, SIZE - 1);
      const y = rand(0, SIZE - 1);
      const horizontal = Math.random() > 0.5;
      if (canPlaceShip(playerBoard, x, y, len, horizontal)) {
        placeShip(playerBoard, x, y, len, horizontal);
        shipToPlaceIndex += 1;
        placed = true;
      }
    }
    if (!placed) break;
  }
  drawBoards();
  updatePlacementInfo();
  updateStatus(shipToPlaceIndex >= FLEET.length ? "Расстановка завершена." : "Не удалось дорасставить все корабли.");
}

function updatePlacementInfo() {
  if (shipToPlaceIndex >= FLEET.length) {
    placementInfoEl.textContent = "✅ Все корабли поставлены. Можно начинать бой.";
    return;
  }
  const next = FLEET[shipToPlaceIndex];
  const remaining = FLEET.slice(shipToPlaceIndex).join(", ");
  placementInfoEl.textContent = `Следующий корабль: ${next}. Осталось поставить: [${remaining}].`;
}

function startGame() {
  if (shipToPlaceIndex < FLEET.length) {
    updateStatus("Сначала поставьте все корабли.");
    return;
  }

  gameStarted = true;
  playerTurn = true;
  turns = 0;
  usedWeapons = new Set();
  Object.keys(weaponUnlockState).forEach((k) => {
    weaponUnlockState[k] = false;
  });
  selectedWeapon = "single";
  playerShots.clear();
  enemyShots.clear();
  enemyMode = "hunt";
  aiTarget = null;
  playerDifficulty = difficultySelect.value;

  enemyBoard = createEmptyBoard();
  placeFleetRandom(enemyBoard);
  drawBoards();
  updateWeaponButtons();
  updateAiMood(`🤖 ИИ (${difficultyLabel(playerDifficulty)}): старт охоты`);
  updateStatus("Бой начался. Стреляйте по полю ИИ.");
}

function onEnemyGridClick(x, y) {
  if (!gameStarted || !playerTurn) return;

  const key = `${x},${y},${selectedWeapon}`;
  if (playerShots.has(key) && selectedWeapon === "single") {
    updateStatus("Вы уже стреляли в эту клетку обычным выстрелом.");
    return;
  }

  if (selectedWeapon !== "single" && !weaponUnlockState[selectedWeapon]) {
    const challenge = buildMathChallenge(selectedWeapon);
    const answer = prompt(
      selectedWeapon === "timebomb"
        ? `Чтобы применить "${weaponLabel(selectedWeapon)}", ответьте на вопрос:\n${challenge.question}`
        : `Чтобы применить "${weaponLabel(selectedWeapon)}", решите пример:\n${challenge.question}`
    );
    if (answer === null) return;
    if (Number(answer.trim()) !== challenge.answer) {
      updateStatus("Неверно. Оружие не активировано.");
      return;
    }
    weaponUnlockState[selectedWeapon] = true;
    updateStatus(`Верно! "${weaponLabel(selectedWeapon)}" активировано на 1 использование.`);
  }

  const result = applyWeaponOnEnemy(selectedWeapon, x, y);
  turns += 1;
  usedWeapons.add(selectedWeapon);
  drawBoards();
  updateStatus(result.message);

  if (result.victory) {
    finishGame(true);
    return;
  }

  if (selectedWeapon !== "single") {
    weaponUnlockState[selectedWeapon] = false;
  }
  selectedWeapon = "single";
  updateWeaponButtons();

  if (result.extraTurn) {
    updateStatus(`${result.message} Отличный ход: стреляйте еще раз.`);
    return;
  }

  playerTurn = false;
  setTimeout(enemyTurn, 550);
}

function enemyTurn() {
  if (!gameStarted) return;
  const [x, y] = pickEnemyShot();
  const key = `${x},${y}`;
  enemyShots.add(key);
  const shot = hitCell(playerBoard, x, y, "Ход ИИ");
  applyAiShotResult(x, y, shot);

  drawBoards();
  if (shot.hits > 0) {
    updateStatus(`ИИ попал в (${x + 1},${y + 1})! ${shot.message}`);
  } else {
    updateStatus(`ИИ промахнулся в (${x + 1},${y + 1}). Ваш ход.`);
  }

  if (allShipsSunk(playerBoard)) {
    finishGame(false);
    return;
  }

  if (shot.extraTurn) {
    setTimeout(enemyTurn, 500);
    return;
  }

  playerTurn = true;
}

function pickEnemyShot() {
  if (playerDifficulty === "school") {
    return pickRandomUntouchedCell();
  }

  if (aiTarget && aiTarget.candidates.length) {
    while (aiTarget.candidates.length) {
      const [tx, ty] = aiTarget.candidates.shift();
      if (!enemyShots.has(`${tx},${ty}`)) return [tx, ty];
    }
  }

  const parityCells = [];
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const key = `${x},${y}`;
      if (!enemyShots.has(key) && (x + y) % 2 === 0) {
        parityCells.push([x, y]);
      }
    }
  }
  if (parityCells.length) {
    if (playerDifficulty === "prof") {
      return pickBestProbabilityCell(parityCells, playerBoard);
    }
    return parityCells[rand(0, parityCells.length - 1)];
  }

  const fallback = getUntouchedCells();
  if (playerDifficulty === "prof") {
    return pickBestProbabilityCell(fallback, playerBoard);
  }
  return fallback[rand(0, fallback.length - 1)];
}

function applyAiShotResult(x, y, shot) {
  if (shot.hits === 0) {
    if (aiTarget && !aiTarget.candidates.length) {
      aiTarget = null;
      enemyMode = "hunt";
      updateAiMood("🤖 ИИ: перестройка поиска");
    }
    return;
  }

  if (shot.sunk) {
    aiTarget = null;
    enemyMode = "hunt";
    updateAiMood("🤖 ИИ: цель потоплена, снова охота");
    return;
  }

  if (!aiTarget) {
    aiTarget = { hits: [[x, y]], candidates: [] };
  } else {
    aiTarget.hits.push([x, y]);
  }
  aiTarget.hits = dedupeCoords(aiTarget.hits);
  aiTarget.candidates = buildAiCandidates(aiTarget.hits);
  enemyMode = "target";
  updateAiMood("🤖 ИИ 2.0: определяет линию корабля");
}

function dedupeCoords(coords) {
  const map = new Map();
  coords.forEach(([x, y]) => {
    map.set(`${x},${y}`, [x, y]);
  });
  return Array.from(map.values());
}

function buildAiCandidates(hits) {
  if (hits.length === 1) {
    const [x, y] = hits[0];
    return [
      [x + 1, y],
      [x - 1, y],
      [x, y + 1],
      [x, y - 1]
    ].filter(([nx, ny]) => inBounds(nx, ny) && !enemyShots.has(`${nx},${ny}`));
  }

  const sameRow = hits.every(([, y]) => y === hits[0][1]);
  if (sameRow) {
    const y = hits[0][1];
    const xs = hits.map(([x]) => x);
    return [
      [Math.min(...xs) - 1, y],
      [Math.max(...xs) + 1, y]
    ].filter(([nx, ny]) => inBounds(nx, ny) && !enemyShots.has(`${nx},${ny}`));
  }

  const x = hits[0][0];
  const ys = hits.map(([, y]) => y);
  return [
    [x, Math.min(...ys) - 1],
    [x, Math.max(...ys) + 1]
  ].filter(([nx, ny]) => inBounds(nx, ny) && !enemyShots.has(`${nx},${ny}`));
}

function getUntouchedCells() {
  const cells = [];
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      if (!enemyShots.has(`${x},${y}`)) cells.push([x, y]);
    }
  }
  return cells;
}

function pickRandomUntouchedCell() {
  const cells = getUntouchedCells();
  return cells[rand(0, cells.length - 1)];
}

function pickBestProbabilityCell(cells, board) {
  let best = cells[0];
  let bestScore = -1;
  cells.forEach(([x, y]) => {
    const score = estimateCellScore(board, x, y);
    if (score > bestScore) {
      bestScore = score;
      best = [x, y];
    }
  });
  return best;
}

function estimateCellScore(board, x, y) {
  const lines = [
    [
      [x - 1, y],
      [x + 1, y]
    ],
    [
      [x, y - 1],
      [x, y + 1]
    ]
  ];
  let score = 1;
  lines.forEach((line) => {
    line.forEach(([nx, ny]) => {
      if (!inBounds(nx, ny)) return;
      const cell = board[ny][nx];
      if (!cell.hit) score += 2;
      if (cell.hit && cell.ship) score += 4;
    });
  });
  if ((x + y) % 2 === 0) score += 1;
  return score;
}

function applyWeaponOnEnemy(weapon, x, y) {
  if (weapon === "single") {
    playerShots.add(`${x},${y},single`);
    return hitCell(enemyBoard, x, y, "Обычный выстрел");
  }

  if (weapon === "radar") {
    const around = getNeighbors(x, y);
    const shipsAround = around.filter(([nx, ny]) => enemyBoard[ny][nx].ship && !enemyBoard[ny][nx].hit).length;
    markRadar(around);
    return {
      message: `Радар: рядом с (${x + 1},${y + 1}) обнаружено сегментов кораблей: ${shipsAround}.`,
      victory: false,
      hits: 0,
      sunk: false,
      extraTurn: false
    };
  }

  if (weapon === "cross") {
    const targets = [
      [x, y],
      [x - 1, y],
      [x + 1, y],
      [x, y - 1],
      [x, y + 1]
    ].filter(([nx, ny]) => inBounds(nx, ny));
    const report = multiHit(enemyBoard, targets, "Крестовый залп");
    return report;
  }

  if (weapon === "nuke") {
    const targets = [];
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const nx = x + dx;
        const ny = y + dy;
        if (inBounds(nx, ny)) targets.push([nx, ny]);
      }
    }
    return multiHit(enemyBoard, targets, "Атомная бомба");
  }

  if (weapon === "smart") {
    const shipCell = findRandomAliveShipCell(enemyBoard);
    if (!shipCell) {
      return { message: "Умная торпеда не нашла цель.", victory: false, hits: 0, sunk: false, extraTurn: false };
    }
    const report = hitCell(enemyBoard, shipCell[0], shipCell[1], "Умная торпеда");
    report.message = `${report.message} (автонаведение на (${shipCell[0] + 1},${shipCell[1] + 1}))`;
    return report;
  }

  if (weapon === "timebomb") {
    for (let yy = 0; yy < SIZE; yy += 1) {
      for (let xx = 0; xx < SIZE; xx += 1) {
        enemyBoard[yy][xx].hit = true;
      }
    }
    return {
      message: "Секретное оружие активировано: поле соперника взрывается полностью!",
      victory: true,
      hits: 100,
      sunk: true,
      extraTurn: false
    };
  }

  return { message: "Неизвестное оружие.", victory: false, hits: 0, sunk: false, extraTurn: false };
}

function markRadar(cells) {
  const dom = enemyBoardEl.querySelectorAll(".cell");
  dom.forEach((cell) => cell.classList.remove("radar"));
  cells.forEach(([x, y]) => {
    const target = enemyBoardEl.querySelector(`.cell[data-x="${x}"][data-y="${y}"]`);
    if (target) target.classList.add("radar");
  });
}

function hitCell(board, x, y, title) {
  if (board[y][x].hit) {
    return {
      message: `${title}: клетка (${x + 1},${y + 1}) уже открыта`,
      victory: allShipsSunk(board),
      hits: 0,
      sunk: false,
      extraTurn: false
    };
  }
  board[y][x].hit = true;
  const wasShip = board[y][x].ship;
  const sunk = wasShip ? isShipSunk(board, x, y) : false;
  const message = wasShip
    ? sunk
      ? `${title}: попадание в (${x + 1},${y + 1}), корабль потоплен`
      : `${title}: попадание в (${x + 1},${y + 1})`
    : `${title}: промах в (${x + 1},${y + 1})`;
  if (sunk) {
    markDiagonalsAroundSunkShip(board, x, y);
  }
  return {
    message,
    victory: allShipsSunk(board),
    hits: wasShip ? 1 : 0,
    sunk,
    extraTurn: wasShip
  };
}

function multiHit(board, targets, title) {
  let hits = 0;
  let sunk = false;
  const sunkRoots = [];
  targets.forEach(([x, y]) => {
    if (!board[y][x].hit) {
      board[y][x].hit = true;
      if (board[y][x].ship) {
        hits += 1;
        if (isShipSunk(board, x, y)) {
          sunk = true;
          sunkRoots.push([x, y]);
        }
      }
    }
  });
  sunkRoots.forEach(([sx, sy]) => markDiagonalsAroundSunkShip(board, sx, sy));
  return {
    message: `${title}: поражено сегментов корабля: ${hits}, клеток: ${targets.length}.`,
    victory: allShipsSunk(board),
    hits,
    sunk,
    extraTurn: hits > 0
  };
}

function markDiagonalsAroundSunkShip(board, x, y) {
  const shipCells = getShipCells(board, x, y);
  shipCells.forEach(([sx, sy]) => {
    const diagonals = [
      [sx - 1, sy - 1],
      [sx + 1, sy - 1],
      [sx - 1, sy + 1],
      [sx + 1, sy + 1]
    ];
    diagonals.forEach(([dx, dy]) => {
      if (!inBounds(dx, dy)) return;
      if (board[dy][dx].ship || board[dy][dx].hit) return;
      board[dy][dx].hit = true;
      board[dy][dx].diagonalMark = true;
    });
  });
}

function finishGame(playerWon) {
  gameStarted = false;
  drawBoards();
  const score = computeScore(playerWon);
  const name = playerNameInput.value.trim() || "Игрок";
  const outcome = playerWon ? "win" : "lose";
  const levelTitle = getLevelTitle();

  updateStatus(
    playerWon
      ? `Победа! Ходы: ${turns}, очки: ${score}.`
      : `Поражение. Ходы: ${turns}, очки: ${score}.`
  );

  if (playerWon) {
    applyCampaignWin(levelSelect.value);
  }

  saveResult({
    playerName: `${name} (${levelTitle})`,
    outcome,
    turns,
    score,
    usedWeapons: Array.from(usedWeapons).filter((x) => x !== "single")
  }).then(refreshLeaderboard);
}

function computeScore(playerWon) {
  const base = playerWon ? 1000 : 250;
  const speedBonus = Math.max(0, 300 - turns * 8);
  const levelBonus = Number(levelSelect.value) >= 101 ? 160 : Math.max(0, Number(levelSelect.value) - 6) * 18;
  const campaignBonus = getCampaignBonus();
  const weaponBonus = Array.from(usedWeapons).reduce((acc, w) => {
    if (w === "nuke") return acc + 80;
    if (w === "smart") return acc + 120;
    if (w === "cross") return acc + 50;
    if (w === "radar") return acc + 20;
    return acc;
  }, 0);
  return base + speedBonus + weaponBonus + levelBonus + campaignBonus;
}

function onWeaponSelect(weapon) {
  if (weapon === "timebomb") {
    activateTimebomb();
    return;
  }
  selectedWeapon = weapon;
  updateWeaponButtons();
  weaponInfo.textContent = `Выбрано: ${weaponLabel(weapon)}.`;
}

function activateTimebomb() {
  if (!gameStarted) {
    updateStatus("Секретное оружие доступно только во время боя.");
    return;
  }
  if (!playerTurn) {
    updateStatus("Сейчас ход ИИ. Дождитесь своего хода.");
    return;
  }
  const challenge = buildMathChallenge("timebomb");
  const answer = prompt(`Чтобы применить "${weaponLabel("timebomb")}", ответьте на вопрос:\n${challenge.question}`);
  if (answer === null) return;
  if (Number(answer.trim()) !== challenge.answer) {
    updateStatus("Неверно. Секретное оружие не активировано.");
    return;
  }

  const result = applyWeaponOnEnemy("timebomb", 0, 0);
  turns += 1;
  usedWeapons.add("timebomb");
  drawBoards();
  updateStatus(result.message);
  if (result.victory) {
    finishGame(true);
  }
}

function updateWeaponButtons() {
  document.querySelectorAll(".weapon-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.weapon === selectedWeapon);
  });
}

function weaponLabel(w) {
  if (w === "single") return "Обычный выстрел";
  if (w === "radar") return "Радар";
  if (w === "cross") return "Крестовый залп";
  if (w === "nuke") return "Атомная бомба";
  if (w === "smart") return "Умная торпеда";
  if (w === "timebomb") return "Секретное оружие: Взрыв поля";
  return w;
}

function buildMathChallenge(weapon) {
  if (weapon === "timebomb") {
    return { question: "сколько сейчас время", answer: 67 };
  }
  if (weapon === "radar") {
    const a = rand(5, 30);
    const b = rand(5, 30);
    return { question: `${a} + ${b} = ?`, answer: a + b };
  }
  if (weapon === "cross") {
    const a = rand(12, 25);
    const b = rand(3, 9);
    const c = rand(10, 50);
    return { question: `${a} * ${b} - ${c} = ?`, answer: a * b - c };
  }
  if (weapon === "nuke") {
    const a = rand(10, 30);
    const b = rand(2, 9);
    const c = rand(5, 15);
    return { question: `(${a} + ${c}) * ${b} = ?`, answer: (a + c) * b };
  }
  const a = rand(8, 16);
  const b = rand(2, 6);
  const c = rand(2, 6);
  const d = rand(3, 11);
  return {
    question: `(${a}^2) - (${b} * ${c}) + ${d} = ?`,
    answer: a * a - b * c + d
  };
}

function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function inBounds(x, y) {
  return x >= 0 && x < SIZE && y >= 0 && y < SIZE;
}

function getNeighbors(x, y) {
  const out = [];
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const nx = x + dx;
      const ny = y + dy;
      if (inBounds(nx, ny)) out.push([nx, ny]);
    }
  }
  return out;
}

function canPlaceShip(board, x, y, len, horizontal) {
  for (let i = 0; i < len; i += 1) {
    const nx = horizontal ? x + i : x;
    const ny = horizontal ? y : y + i;
    if (!inBounds(nx, ny) || board[ny][nx].ship) return false;

    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const ax = nx + dx;
        const ay = ny + dy;
        if (inBounds(ax, ay) && board[ay][ax].ship) {
          return false;
        }
      }
    }
  }
  return true;
}

function placeShip(board, x, y, len, horizontal) {
  for (let i = 0; i < len; i += 1) {
    const nx = horizontal ? x + i : x;
    const ny = horizontal ? y : y + i;
    board[ny][nx].ship = true;
  }
}

function placeFleetRandom(board) {
  FLEET.forEach((len) => {
    let placed = false;
    while (!placed) {
      const x = rand(0, SIZE - 1);
      const y = rand(0, SIZE - 1);
      const horizontal = Math.random() > 0.5;
      if (canPlaceShip(board, x, y, len, horizontal)) {
        placeShip(board, x, y, len, horizontal);
        placed = true;
      }
    }
  });
}

function allShipsSunk(board) {
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      if (board[y][x].ship && !board[y][x].hit) {
        return false;
      }
    }
  }
  return true;
}

function getShipCells(board, sx, sy) {
  const queue = [[sx, sy]];
  const visited = new Set([`${sx},${sy}`]);
  const cells = [];

  while (queue.length) {
    const [x, y] = queue.shift();
    cells.push([x, y]);
    const next = [
      [x + 1, y],
      [x - 1, y],
      [x, y + 1],
      [x, y - 1]
    ];
    next.forEach(([nx, ny]) => {
      const key = `${nx},${ny}`;
      if (!inBounds(nx, ny) || visited.has(key)) return;
      if (!board[ny][nx].ship) return;
      visited.add(key);
      queue.push([nx, ny]);
    });
  }
  return cells;
}

function isShipSunk(board, x, y) {
  if (!board[y][x].ship) return false;
  const cells = getShipCells(board, x, y);
  return cells.every(([cx, cy]) => board[cy][cx].hit);
}

function findRandomAliveShipCell(board) {
  const alive = [];
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      if (board[y][x].ship && !board[y][x].hit) {
        alive.push([x, y]);
      }
    }
  }
  if (!alive.length) return null;
  return alive[rand(0, alive.length - 1)];
}

async function saveResult(payload) {
  try {
    await fetch("/api/match", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
  } catch (error) {
    updateStatus("Не удалось сохранить результат в БД.");
  }
}

async function refreshLeaderboard() {
  const container = document.getElementById("leaderboard");
  try {
    const response = await fetch("/api/leaderboard");
    const rows = await response.json();
    if (!Array.isArray(rows) || rows.length === 0) {
      container.innerHTML = "<p>Пока нет результатов.</p>";
      return;
    }
    const htmlRows = rows
      .map(
        (r) => `<tr>
      <td>${escapeHtml(r.playerName)}</td>
      <td>${r.outcome === "win" ? "Победа" : "Поражение"}</td>
      <td>${r.turns}</td>
      <td>${r.score}</td>
      <td>${escapeHtml(r.usedWeapons || "-")}</td>
      <td>${new Date(r.playedAt).toLocaleString()}</td>
    </tr>`
      )
      .join("");
    container.innerHTML = `<table>
      <thead>
        <tr><th>Игрок</th><th>Итог</th><th>Ходы</th><th>Очки</th><th>Оружие</th><th>Дата</th></tr>
      </thead>
      <tbody>${htmlRows}</tbody>
    </table>`;
  } catch (error) {
    container.innerHTML = "<p>Ошибка загрузки таблицы лидеров.</p>";
  }
}

function updateStatus(message) {
  statusText.textContent = message;
}

function updateAiMood(text) {
  aiMoodEl.textContent = text;
}

function getLevelTitle() {
  const value = Number(levelSelect.value);
  if (value >= 101) {
    return `${value - 100} курс`;
  }
  return `${value} класс`;
}

function updateAcademicLevel() {
  const label = getLevelTitle();
  playerRankEl.textContent = `📚 Ранг: ${label}`;
  updateCampaignBadge();
}

function difficultyLabel(value) {
  if (value === "school") return "Школьник";
  if (value === "olymp") return "Олимпиадник";
  return "Профессор";
}

function loadCampaignProgress() {
  try {
    const raw = localStorage.getItem("logic-battle-campaign");
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (error) {
    return {};
  }
}

function saveCampaignProgress() {
  localStorage.setItem("logic-battle-campaign", JSON.stringify(campaignProgress));
}

function applyCampaignWin(levelId) {
  campaignProgress[levelId] = true;
  saveCampaignProgress();
  renderCampaign();
}

function getCampaignBonus() {
  return Object.values(campaignProgress).filter(Boolean).length * 10;
}

function updateCampaignBadge() {
  const completed = Object.values(campaignProgress).filter(Boolean).length;
  campaignBadgeEl.textContent = `🏆 Кампания: ${completed}/${campaignStages.length}`;
}

function renderCampaign() {
  const completed = Object.values(campaignProgress).filter(Boolean).length;
  updateCampaignBadge();

  campaignProgressEl.innerHTML = `<div class="campaign-grid">
    ${campaignStages
      .map((stage) => {
        const done = Boolean(campaignProgress[stage.id]);
        return `<div class="campaign-card ${done ? "done" : ""}">
          <strong>${stage.label}</strong>
          <div>${done ? "✅ Пройдено" : "⬜ Не пройдено"}</div>
        </div>`;
      })
      .join("")}
  </div>`;

  const unlockedRewards = campaignStages
    .filter((stage) => campaignProgress[stage.id])
    .map((stage) => `<span class="reward-chip">${stage.reward}</span>`)
    .join("");

  rewardListEl.innerHTML = unlockedRewards || "<span class='subtle-text'>Пока наград нет. Победите на первом уровне.</span>";
  if (completed === campaignStages.length) {
    rewardListEl.innerHTML += ` <span class="reward-chip">👑 Гранд‑мастер кампании: +120 к победным очкам</span>`;
  }
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
