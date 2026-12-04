const board = document.querySelector("#board");
const scoreElement = document.querySelector("#score");
const restartButton = document.querySelector("#restart");
const undoButton = document.querySelector("#undo");
const gameOverDialog = document.querySelector("#game-over-dialog");
const recordForm = document.querySelector("#record-form");
const controls = document.querySelector("#controls");

const storageKey = "web-lab3-2048";

let field = [];
let score = 0;
let previousState = null;
let gameOver = false;
let isAnimating = false;

for (let i = 0; i < 16; i++) {
  const cell = document.createElement("div");
  cell.className = "cell";
  board.append(cell);
}

function addRandomTile() {
  const emptyCells = [];

  for (let i = 0; i < field.length; i++) {
    if (field[i] === 0) {
      emptyCells.push(i);
    }
  }

  if (emptyCells.length === 0) return;

  const randomIndex = Math.floor(Math.random() * emptyCells.length);
  const position = emptyCells[randomIndex];

  field[position] = Math.random() < 0.9 ? 2 : 4;
}

function renderBoard() {
  board.querySelectorAll(".tile").forEach(tile => tile.remove());

  const cells = board.querySelectorAll(".cell");

  field.forEach((value, index) => {
    if (value === 0) return;

    const cell = cells[index];
    const tile = document.createElement("div");

    tile.className = "tile";
    tile.dataset.value = value;
    tile.dataset.index = index;
    tile.textContent = value;

    tile.style.width = `${cell.offsetWidth}px`;
    tile.style.height = `${cell.offsetHeight}px`;
    tile.style.transform =
      `translate(${cell.offsetLeft}px, ${cell.offsetTop}px)`;

    if (value > 2048) {
      tile.style.backgroundColor =
        `hsl(${(Math.log2(value) * 23) % 360}, 45%, 30%)`;
      tile.style.color = "#fff5ee";
      tile.style.fontSize = value >= 10000 ? "18px" : "24px";
    }

    board.append(tile);
  });

  scoreElement.textContent = score;
  undoButton.disabled = gameOver || previousState === null;
}

function startNewGame() {
  gameOver = false;
  previousState = null;
  field = Array(16).fill(0);
  score = 0;

  gameOverDialog.close();
  document.querySelector("#game-over-message").textContent = "Игра окончена!";
  recordForm.hidden = false;
  recordForm.reset();
  controls.hidden = false;

  addRandomTile();
  addRandomTile();
  renderBoard();
  saveGame();
}

function mergeLine(line) {
  const groups = [];
  let earnedPoints = 0;

  line.forEach((value, position) => {
    if (value === 0) return;

    groups.push({
      value: value,
      sources: [position]
    });

    while (
      groups.length >= 2 &&
      groups[groups.length - 1].value === groups[groups.length - 2].value
    ) {
      const last = groups.pop();
      const previous = groups.pop();
      const mergedValue = previous.value * 2;

      earnedPoints += mergedValue;

      groups.push({
        value: mergedValue,
        sources: [...previous.sources, ...last.sources]
      });
    }
  });

  const numbers = groups.map(group => group.value);

  while (numbers.length < 4) {
    numbers.push(0);
  }

  return { numbers, earnedPoints, groups };
}

function getLineIndices(direction, lineNumber) {
  const indices = [];

  for (let position = 0; position < 4; position++) {
    if (direction === "left") {
      indices.push(lineNumber * 4 + position);
    } else if (direction === "right") {
      indices.push(lineNumber * 4 + (3 - position));
    } else if (direction === "up") {
      indices.push(position * 4 + lineNumber);
    } else if (direction === "down") {
      indices.push((3 - position) * 4 + lineNumber);
    }
  }

  return indices;
}

async function move(direction) {
  if (
    gameOver ||
    isAnimating ||
    document.querySelector("dialog[open]")
  ) return;

  const nextField = [...field];
  const movements = [];
  const mergedIndices = [];
  let points = 0;

  for (let lineNumber = 0; lineNumber < 4; lineNumber++) {
    const indices = getLineIndices(direction, lineNumber);
    const line = indices.map(index => field[index]);
    const result = mergeLine(line);

    indices.forEach((index, position) => {
      nextField[index] = result.numbers[position];
    });

    result.groups.forEach((group, position) => {
      const destination = indices[position];

      if (group.sources.length > 1) {
        mergedIndices.push(destination);
      }

      group.sources.forEach(source => {
        movements.push({
          from: indices[source],
          to: destination
        });
      });
    });

    points += result.earnedPoints;
  }

  const hasChanged = nextField.some((value, index) => {
    return value !== field[index];
  });

  if (!hasChanged) {
    checkGameOver();
    saveGame();
    return;
  }

  previousState = {
    field: [...field],
    score: score
  };

  isAnimating = true;

  const lockedButtons = [
    restartButton,
    undoButton,
    document.querySelector("#show-leaders")
  ];

  lockedButtons.forEach(button => {
    button.disabled = true;
  });

  try {
    const cells = board.querySelectorAll(".cell");

    const animations = movements.map(movement => {
      const tile = board.querySelector(
        `.tile[data-index="${movement.from}"]`
      );

      if (!tile || movement.from === movement.to) {
        return Promise.resolve();
      }

      const source = cells[movement.from];
      const destination = cells[movement.to];

      tile.style.zIndex = "2";

      return tile.animate(
        [
          {
            transform:
              `translate(${source.offsetLeft}px, ${source.offsetTop}px)`
          },
          {
            transform:
              `translate(${destination.offsetLeft}px, ${destination.offsetTop}px)`
          }
        ],
        {
          duration: 160,
          easing: "ease-in-out",
          fill: "forwards"
        }
      ).finished;
    });

    await Promise.allSettled(animations);

    field = nextField;
    score += points;

    const beforeSpawn = [...field];
    const tileCount = Math.random() < 0.5 ? 1 : 2;

    for (let i = 0; i < tileCount; i++) {
      addRandomTile();
    }

    renderBoard();

    board.querySelectorAll(".tile").forEach(tile => {
      const index = Number(tile.dataset.index);

      if (beforeSpawn[index] === 0) {
        tile.classList.add("new");
      } else if (mergedIndices.includes(index)) {
        tile.classList.add("merged");
      }
    });

    checkGameOver();
    saveGame();
  } finally {
    isAnimating = false;
    restartButton.disabled = false;
    document.querySelector("#show-leaders").disabled = false;
    undoButton.disabled = gameOver || previousState === null;
  }
}

function saveGame() {
  const state = {
    field: field,
    score: score,
    previousState: previousState
  };

  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    return;
  }
}

function isValidState(state) {
  return (
    state &&
    Array.isArray(state.field) &&
    state.field.length === 16 &&
    state.field.every(value =>
      Number.isSafeInteger(value) &&
      (value === 0 || (value >= 2 && Number.isInteger(Math.log2(value))))
    ) &&
    state.field.some(value => value !== 0) &&
    Number.isSafeInteger(state.score) &&
    state.score >= 0
  );
}

function loadGame() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));

    if (!isValidState(saved)) return false;

    field = [...saved.field];
    score = saved.score;
    gameOver = false;

    previousState = isValidState(saved.previousState)
      ? {
          field: [...saved.previousState.field],
          score: saved.previousState.score
        }
      : null;

    renderBoard();
    return true;
  } catch {
    return false;
  }
}

function hasAvailableMoves() {
  if (field.includes(0)) return true;

  for (let row = 0; row < 4; row++) {
    for (let column = 0; column < 4; column++) {
      const index = row * 4 + column;

      if (column < 3 && field[index] === field[index + 1]) {
        return true;
      }

      if (row < 3 && field[index] === field[index + 4]) {
        return true;
      }
    }
  }

  return false;
}

function checkGameOver() {
  if (hasAvailableMoves()) return;

  gameOver = true;
  previousState = null;
  undoButton.disabled = true;
  controls.hidden = true;

  document.querySelector("#final-score").textContent = score;

  if (!gameOverDialog.open) {
    gameOverDialog.showModal();
  }
}

restartButton.addEventListener("click", startNewGame);

undoButton.addEventListener("click", () => {
  if (
    gameOver ||
    !previousState ||
    document.querySelector("dialog[open]")
  ) return;

  field = [...previousState.field];
  score = previousState.score;
  previousState = null;

  renderBoard();
  saveGame();
});

document.addEventListener("keydown", event => {
  const directions = {
    ArrowUp: "up",
    ArrowDown: "down",
    ArrowLeft: "left",
    ArrowRight: "right"
  };

  const direction = directions[event.key];

  if (!direction || document.querySelector("dialog[open]")) return;
  if (event.target.matches("input, textarea, [contenteditable]")) return;

  event.preventDefault();
  move(direction);
});

document.querySelectorAll("[data-direction]").forEach(button => {
  button.addEventListener("click", () => {
    move(button.dataset.direction);
  });
});

document.querySelector("#play-again").addEventListener("click", startNewGame);

gameOverDialog.addEventListener("cancel", event => {
  event.preventDefault();
});

recordForm.addEventListener("submit", event => {
  event.preventDefault();

  if (!gameOver || recordForm.hidden) return;

  const nameInput = document.querySelector("#player-name");
  const name = nameInput.value.trim();

  if (!name) {
    nameInput.setCustomValidity("Введи имя");
    nameInput.reportValidity();
    return;
  }

  let leaders = [];

  try {
    const saved = JSON.parse(localStorage.getItem("web-lab3-leaders"));

    if (Array.isArray(saved)) {
      leaders = saved.filter(record =>
        record &&
        typeof record.name === "string" &&
        Number.isFinite(record.score) &&
        typeof record.date === "string"
      );
    }
  } catch {
    leaders = [];
  }

  leaders.push({
    name: name,
    score: score,
    date: new Date().toISOString()
  });

  leaders.sort((a, b) => b.score - a.score);
  leaders = leaders.slice(0, 10);

  try {
    localStorage.setItem("web-lab3-leaders", JSON.stringify(leaders));
  } catch {
    document.querySelector("#game-over-message").textContent =
      "Не удалось сохранить. Попробуй ещё раз.";
    return;
  }

  recordForm.hidden = true;

  document.querySelector("#game-over-message").textContent =
    "Результат сохранён!";

  gameOverDialog.classList.add("record-saved");
});

document.querySelector("#player-name").addEventListener("input", event => {
  event.target.setCustomValidity("");
});

gameOverDialog.addEventListener("close", () => {
  gameOverDialog.classList.remove("record-saved");
});

const boardObserver = new ResizeObserver(renderBoard);
boardObserver.observe(board);

if (!loadGame()) {
  startNewGame();
}

checkGameOver();
saveGame();

function renderLeaders() {
  const list = document.querySelector("#leaders-list");
  const emptyMessage = document.querySelector("#empty-leaders");

  list.replaceChildren();

  let leaders = [];

  try {
    const saved = JSON.parse(localStorage.getItem("web-lab3-leaders"));

    if (Array.isArray(saved)) {
      leaders = saved.filter(record =>
        record &&
        typeof record.name === "string" &&
        Number.isFinite(record.score) &&
        record.score >= 0 &&
        typeof record.date === "string" &&
        Number.isFinite(Date.parse(record.date))
      );
    }
  } catch {
    leaders = [];
  }

  leaders.sort((a, b) => b.score - a.score);
  leaders = leaders.slice(0, 10);

  emptyMessage.hidden = leaders.length > 0;
  list.closest("table").hidden = leaders.length === 0;

  leaders.forEach(record => {
    const row = document.createElement("tr");

    const nameCell = document.createElement("td");
    nameCell.textContent = record.name;

    const scoreCell = document.createElement("td");
    scoreCell.textContent = record.score;

    const dateCell = document.createElement("td");
    dateCell.textContent = new Date(record.date).toLocaleDateString("ru-RU");

    row.append(nameCell, scoreCell, dateCell);
    list.append(row);
  });
}

document.querySelector("#show-leaders").addEventListener("click", () => {
  renderLeaders();
  controls.hidden = true;
  document.querySelector("#leaders-dialog").showModal();
});

document.querySelector("#close-leaders").addEventListener("click", () => {
  document.querySelector("#leaders-dialog").close();
});

document.querySelector("#leaders-dialog").addEventListener("close", () => {
  controls.hidden = gameOver;
});

const helpDialog = document.querySelector("#help-dialog");

document.querySelector("#show-help").addEventListener("click", () => {
  if (isAnimating || document.querySelector("dialog[open]")) return;

  controls.hidden = true;
  helpDialog.showModal();
});

document.querySelector("#close-help").addEventListener("click", () => {
  helpDialog.close();
});

helpDialog.addEventListener("close", () => {
  controls.hidden = gameOver || Boolean(document.querySelector("dialog[open]"));
});

let swipeStart = null;

board.addEventListener("pointerdown", event => {
  if (
    event.pointerType === "mouse" ||
    !event.isPrimary ||
    gameOver ||
    isAnimating ||
    document.querySelector("dialog[open]")
  ) return;

  swipeStart = {
    x: event.clientX,
    y: event.clientY,
    id: event.pointerId
  };

  board.setPointerCapture(event.pointerId);
});

board.addEventListener("pointerup", event => {
  if (!swipeStart || swipeStart.id !== event.pointerId) return;

  const deltaX = event.clientX - swipeStart.x;
  const deltaY = event.clientY - swipeStart.y;

  swipeStart = null;

  if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) < 25) return;

  if (Math.abs(deltaX) > Math.abs(deltaY)) {
    move(deltaX > 0 ? "right" : "left");
  } else {
    move(deltaY > 0 ? "down" : "up");
  }
});

board.addEventListener("pointercancel", () => {
  swipeStart = null;
});

board.addEventListener("lostpointercapture", () => {
  swipeStart = null;
});