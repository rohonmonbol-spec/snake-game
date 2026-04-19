const canvas = document.getElementById("game");
const context = canvas.getContext("2d");

const scoreElement = document.getElementById("score");
const highScoreElement = document.getElementById("high-score");
const statusElement = document.getElementById("status");
const modeElement = document.getElementById("mode");
const overlay = document.getElementById("overlay");
const overlayText = document.getElementById("overlay-text");
const startButton = document.getElementById("start-button");
const restartButton = document.getElementById("restart-button");
const controlButtons = document.querySelectorAll(".control");
const modeButtons = document.querySelectorAll(".mode-button");
const gameShell = document.getElementById("game-shell");
const boardFrame = document.querySelector(".board-frame");

const boardSize = 20;
const cellSize = canvas.width / boardSize;
const storageKey = "neon-snake-high-score";
const difficultySettings = {
  easy: { label: "Easy", tickDelay: 240 },
  medium: { label: "Medium", tickDelay: 180 },
  hard: { label: "Hard", tickDelay: 110 }
};

const directionVectors = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 }
};

let snake = [];
let direction = "right";
let pendingDirection = "right";
let food = { x: 0, y: 0 };
let score = 0;
let highScore = loadHighScore();
let isRunning = false;
let isGameOver = false;
let hasStarted = false;
let lastTick = null;
let animationFrameId = 0;
let currentMode = "medium";
let pulseTimeoutId = 0;
let shakeTimeoutId = 0;

highScoreElement.textContent = String(highScore);
modeElement.textContent = difficultySettings[currentMode].label;

function getTickDelay() {
  return difficultySettings[currentMode].tickDelay;
}

function loadHighScore() {
  try {
    const storedValue = window.localStorage.getItem(storageKey);
    return storedValue ? Number(storedValue) : 0;
  } catch {
    return 0;
  }
}

function saveHighScore(value) {
  try {
    window.localStorage.setItem(storageKey, String(value));
  } catch {
    return;
  }
}

function createInitialSnake() {
  return [
    { x: 5, y: 10 },
    { x: 4, y: 10 },
    { x: 3, y: 10 }
  ];
}

function randomCell() {
  return Math.floor(Math.random() * boardSize);
}

function spawnFood() {
  do {
    food = { x: randomCell(), y: randomCell() };
  } while (snake.some((segment) => segment.x === food.x && segment.y === food.y));
}

function resetGame() {
  snake = createInitialSnake();
  direction = "right";
  pendingDirection = "right";
  score = 0;
  isRunning = false;
  isGameOver = false;
  hasStarted = false;
  lastTick = null;
  scoreElement.textContent = "0";
  setStatus("Ready");
  setOverlay(`Press Start or any arrow key for ${difficultySettings[currentMode].label}`, true);
  spawnFood();
  draw();
}

function setStatus(value) {
  statusElement.textContent = value;
}

function setOverlay(message, visible) {
  overlayText.textContent = message;
  overlay.classList.toggle("hidden", !visible);
}

function updateHighScore() {
  if (score > highScore) {
    highScore = score;
    highScoreElement.textContent = String(highScore);
    saveHighScore(highScore);
    animateValue(highScoreElement);
  }
}

function animateValue(element) {
  element.classList.remove("pop");
  void element.offsetWidth;
  element.classList.add("pop");
}

function pulseBoard() {
  if (pulseTimeoutId) {
    window.clearTimeout(pulseTimeoutId);
  }

  boardFrame.classList.remove("is-pulsing");
  void boardFrame.offsetWidth;
  boardFrame.classList.add("is-pulsing");

  pulseTimeoutId = window.setTimeout(() => {
    boardFrame.classList.remove("is-pulsing");
  }, 420);
}

function shakeBoard() {
  if (shakeTimeoutId) {
    window.clearTimeout(shakeTimeoutId);
  }

  gameShell.classList.remove("is-shaking");
  void gameShell.offsetWidth;
  gameShell.classList.add("is-shaking");

  shakeTimeoutId = window.setTimeout(() => {
    gameShell.classList.remove("is-shaking");
  }, 460);
}

function updateModeButtons() {
  modeButtons.forEach((button) => {
    const isActive = button.dataset.mode === currentMode;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
}

function setMode(mode) {
  if (!difficultySettings[mode]) {
    return;
  }

  currentMode = mode;
  modeElement.textContent = difficultySettings[currentMode].label;
  updateModeButtons();
  resetGame();
}

function startGame() {
  if (isGameOver) {
    resetGame();
  }

  isRunning = true;
  hasStarted = true;
  lastTick = null;
  setStatus("Running");
  setOverlay("", false);
}

function pauseGame() {
  if (!hasStarted || isGameOver) {
    return;
  }

  isRunning = false;
  setStatus("Paused");
  setOverlay("Paused", true);
}

function toggleStartPause() {
  if (!hasStarted || isGameOver) {
    startGame();
    return;
  }

  if (isRunning) {
    pauseGame();
    return;
  }

  isRunning = true;
  lastTick = null;
  setStatus("Running");
  setOverlay("", false);
}

function isOppositeDirection(nextDirection) {
  return (
    (direction === "up" && nextDirection === "down") ||
    (direction === "down" && nextDirection === "up") ||
    (direction === "left" && nextDirection === "right") ||
    (direction === "right" && nextDirection === "left")
  );
}

function queueDirection(nextDirection) {
  if (!directionVectors[nextDirection]) {
    return;
  }

  if (isOppositeDirection(nextDirection)) {
    return;
  }

  pendingDirection = nextDirection;

  if (!hasStarted) {
    startGame();
  } else if (!isRunning && !isGameOver) {
    isRunning = true;
    setStatus("Running");
    setOverlay("", false);
  }
}

function handleGameOver() {
  isRunning = false;
  isGameOver = true;
  updateHighScore();
  shakeBoard();
  setStatus("Game Over");
  setOverlay("Game over. Press Restart to try again.", true);
}

function step() {
  direction = pendingDirection;
  const movement = directionVectors[direction];
  const nextHead = {
    x: snake[0].x + movement.x,
    y: snake[0].y + movement.y
  };
  const willEatFood = nextHead.x === food.x && nextHead.y === food.y;
  const collisionBody = willEatFood ? snake : snake.slice(0, -1);

  const hitsWall =
    nextHead.x < 0 ||
    nextHead.x >= boardSize ||
    nextHead.y < 0 ||
    nextHead.y >= boardSize;
  const hitsSelf = collisionBody.some(
    (segment) => segment.x === nextHead.x && segment.y === nextHead.y
  );

  if (hitsWall || hitsSelf) {
    handleGameOver();
    return;
  }

  snake.unshift(nextHead);

  if (willEatFood) {
    score += 10;
    scoreElement.textContent = String(score);
    animateValue(scoreElement);
    updateHighScore();
    pulseBoard();
    spawnFood();
  } else {
    snake.pop();
  }
}

function drawGrid() {
  context.save();
  context.strokeStyle = "rgba(148, 163, 184, 0.08)";
  context.lineWidth = 1;

  for (let line = 0; line <= boardSize; line += 1) {
    const offset = line * cellSize;
    context.beginPath();
    context.moveTo(offset, 0);
    context.lineTo(offset, canvas.height);
    context.stroke();

    context.beginPath();
    context.moveTo(0, offset);
    context.lineTo(canvas.width, offset);
    context.stroke();
  }

  context.restore();
}

function drawRoundedCell(x, y, size, radius) {
  context.beginPath();

  if (typeof context.roundRect === "function") {
    context.roundRect(x, y, size, size, radius);
    return;
  }

  context.rect(x, y, size, size);
}

function drawFood() {
  const x = food.x * cellSize;
  const y = food.y * cellSize;
  const inset = cellSize * 0.14;
  const size = cellSize - inset * 2;

  context.save();
  context.fillStyle = "#f97316";
  context.shadowColor = "rgba(249, 115, 22, 0.75)";
  context.shadowBlur = 18;
  drawRoundedCell(x + inset, y + inset, size, 8);
  context.fill();
  context.restore();
}

function drawSnake() {
  snake.forEach((segment, index) => {
    const x = segment.x * cellSize;
    const y = segment.y * cellSize;
    const inset = cellSize * 0.08;
    const size = cellSize - inset * 2;

    context.save();
    context.fillStyle = index === 0 ? "#a7f3d0" : "#34d399";
    context.shadowColor = "rgba(52, 211, 153, 0.55)";
    context.shadowBlur = index === 0 ? 18 : 12;
    drawRoundedCell(x + inset, y + inset, size, 8);
    context.fill();

    if (index === 0) {
      const eyeSize = 3;
      const eyeOffset = 7;
      context.fillStyle = "#022c22";
      context.beginPath();
      context.arc(x + eyeOffset, y + eyeOffset, eyeSize, 0, Math.PI * 2);
      context.arc(x + cellSize - eyeOffset, y + eyeOffset, eyeSize, 0, Math.PI * 2);
      context.fill();
    }

    context.restore();
  });
}

function draw() {
  context.clearRect(0, 0, canvas.width, canvas.height);

  const gradient = context.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, "#0f172a");
  gradient.addColorStop(1, "#020617");
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);

  drawGrid();
  drawFood();
  drawSnake();
}

function loop(timestamp) {
  if (isRunning) {
    if (lastTick === null) {
      lastTick = timestamp;
    }

    if (timestamp - lastTick >= getTickDelay()) {
      lastTick = timestamp;
      step();
      draw();
    }
  }

  animationFrameId = window.requestAnimationFrame(loop);
}

function mapKeyToDirection(key) {
  switch (key) {
    case "ArrowUp":
    case "w":
    case "W":
      return "up";
    case "ArrowDown":
    case "s":
    case "S":
      return "down";
    case "ArrowLeft":
    case "a":
    case "A":
      return "left";
    case "ArrowRight":
    case "d":
    case "D":
      return "right";
    default:
      return null;
  }
}

document.addEventListener("keydown", (event) => {
  if (event.key === " " || event.key === "p" || event.key === "P") {
    event.preventDefault();
    toggleStartPause();
    return;
  }

  const nextDirection = mapKeyToDirection(event.key);

  if (!nextDirection) {
    return;
  }

  event.preventDefault();
  queueDirection(nextDirection);
});

startButton.addEventListener("click", toggleStartPause);
restartButton.addEventListener("click", resetGame);

controlButtons.forEach((button) => {
  button.addEventListener("click", () => {
    queueDirection(button.dataset.direction);
  });
});

modeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    setMode(button.dataset.mode);
  });
});

window.addEventListener("blur", pauseGame);
window.addEventListener("beforeunload", () => {
  if (animationFrameId) {
    window.cancelAnimationFrame(animationFrameId);
  }
});

updateModeButtons();
resetGame();
animationFrameId = window.requestAnimationFrame(loop);
