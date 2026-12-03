/**
 * Demogame main.js
 * 
 * This file contains the client-side logic for the Demogame web application.
 * It handles rendering the game map, player movement, and interaction with
 * the server for questions and answers.
 */

// Size of one map tile in pixels. Must match --tile-size in css/style.css.
const TILE_SIZE = 128;

// 3x3 map, one tile type per cell. MAP[y][x] -> row first, then column.
const MAP = [
  ['forest', 'mountain', 'mountain'],
  ['grass', 'path', 'sand'],
  ['water', 'village', 'grass'],
];

// Properties of each tile type:
//   walkable - whether the player can step onto the tile
//   text     - message shown when the player enters (or bumps into) the tile
// The keys match the CSS classes (.tile.grass etc.) and the file names in img/.
const TILES = {
  grass: {walkable: true, text: 'A quiet meadow.'},
  forest: {walkable: true, text: 'You wander into a dark forest.'},
  mountain: {walkable: false, text: 'The mountain is too steep to climb.'},
  water: {walkable: false, text: 'You cannot swim across the water.'},
  sand: {walkable: true, text: 'Warm sand under your feet.'},
  path: {walkable: true, text: 'A dusty path crosses the land.'},
  village: {walkable: true, text: 'A small village. Smoke rises from the chimneys.'},
};

// How each direction changes the player's tile coordinates.
// y grows downwards, so "up" is -1.
const DIRECTIONS = {
  up: {dx: 0, dy: -1},
  down: {dx: 0, dy: 1},
  left: {dx: -1, dy: 0},
  right: {dx: 1, dy: 0},
};

// Keyboard keys (event.key) mapped to directions: arrow keys and WASD.
const KEYS = {
  ArrowUp: 'up',
  w: 'up',
  ArrowDown: 'down',
  s: 'down',
  ArrowLeft: 'left',
  a: 'left',
  ArrowRight: 'right',
  d: 'right',
};

const mapEl = document.getElementById('map');
const messageEl = document.getElementById('message');
const scoreEl = document.getElementById('score-value');
const restartBtn = document.getElementById('restart');

const dialogEl = document.getElementById('question-dialog');
const questionTileEl = document.getElementById('question-tile');
const questionTextEl = document.getElementById('question-text');
const optionsEl = document.getElementById('question-options');
const resultEl = document.getElementById('question-result');
const closeBtn = document.getElementById('question-close');

// Player position in tile coordinates (not pixels). Starts on the center tile.
const player = {x: 1, y: 1};

// True while a question is being fetched or shown. The player cannot move
// until the question has been answered and the dialog closed.
let questionActive = false;

// True once the current question has been answered (the dialog may then be closed)
let questionAnswered = false;

// The player sprite is a single element laid over the map grid.
const playerEl = document.createElement('div');
playerEl.id = 'player';

// Create one div per map cell, in row order so the CSS grid fills correctly,
// then add the player sprite on top.
function drawMap() {
  for (const row of MAP) {
    for (const type of row) {
      const tileEl = document.createElement('div');
      tileEl.className = `tile ${type}`;
      mapEl.appendChild(tileEl);
    }
  }
  mapEl.appendChild(playerEl);
}

// Place the player sprite by converting tile coordinates to pixels.
// The CSS transition on #player animates the move.
function drawPlayer() {
  playerEl.style.transform = `translate(${player.x * TILE_SIZE}px, ${player.y * TILE_SIZE}px)`;
}

// Fetch a question for the tile type from the server and show it in the dialog.
// The server answers with 403 when the question for this tile type has already
// been answered in this game session, in which case nothing is shown.
async function askQuestion(tileType) {
  questionActive = true;
  try {
    const response = await fetch(`/question/${tileType}`);
    if (!response.ok) {
      questionActive = false;
      if (response.status !== 403) {
        messageEl.textContent = 'Could not load a question.';
      }
      return;
    }
    showQuestion(await response.json());
  } catch (error) {
    questionActive = false;
    messageEl.textContent = 'Could not reach the server.';
  }
}

// Fill the dialog with the question and one button per answer option, then open it.
function showQuestion({tile_type: tileType, question, options}) {
  questionAnswered = false;
  questionTileEl.textContent = `${tileType} question`;
  questionTextEl.textContent = question;
  resultEl.textContent = '';
  closeBtn.hidden = true;

  optionsEl.replaceChildren();
  options.forEach((option, index) => {
    const button = document.createElement('button');
    button.textContent = option;
    button.addEventListener('click', () => submitAnswer(tileType, index));
    optionsEl.appendChild(button);
  });

  dialogEl.showModal();
}

// Send the chosen option to the server and show whether it was correct.
async function submitAnswer(tileType, index) {
  const buttons = [...optionsEl.children];
  buttons.forEach(button => (button.disabled = true));

  try {
    const response = await fetch(`/answer/${tileType}/${index}`);
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error);
    }

    buttons[index].classList.add(data.correct ? 'correct' : 'wrong');
    buttons[data.correct_option].classList.add('correct');
    scoreEl.textContent = data.score;
    resultEl.textContent = `${data.correct ? 'Correct!' : 'Wrong answer.'} Score: ${data.score}`;

    // Unlock new tiles if the answer was correct and the tile type is one of the special ones
    if (data.correct && tileType === 'village' ) {
      resultEl.textContent += ' You found a swimsuit inside a cabin!';
      TILES.water = {walkable: true, text: 'The water is wet but you have the speedos!.'};
    } else if (data.correct && tileType === 'forest') {
      resultEl.textContent += ' You found a hidden climbing harness in the forest!';
      TILES.mountain = {walkable: true, text: 'The mountain is steep but you have the harness!'};
    }

    questionAnswered = true;
    closeBtn.hidden = false;
    closeBtn.focus();
  } catch (error) {
    // Let the player try the same request again
    buttons.forEach(button => (button.disabled = false));
    resultEl.textContent = 'Could not check the answer. Try again.';
  }
}

// The question can only be dismissed (Esc) after it has been answered
dialogEl.addEventListener('cancel', event => {
  if (!questionAnswered) {
    event.preventDefault();
  }
});

dialogEl.addEventListener('close', () => {
  questionActive = false;
});

closeBtn.addEventListener('click', () => dialogEl.close());

// Try to move the player one tile in the given direction ('up', 'down', ...).
// The move is ignored if it would leave the map or enter a non-walkable tile,
// or while a question is active. Entering a tile asks a question for its type.
function movePlayer(direction) {
  if (questionActive) {
    return;
  }

  const {dx, dy} = DIRECTIONS[direction];
  const x = player.x + dx;
  const y = player.y + dy;

  // Stay inside the map
  if (y < 0 || y >= MAP.length || x < 0 || x >= MAP[0].length) {
    messageEl.textContent = 'You cannot go further in that direction.';
    return;
  }

  // Show the tile's message even when the move is blocked
  const tile = TILES[MAP[y][x]];
  messageEl.textContent = tile.text;
  if (!tile.walkable) {
    return;
  }

  player.x = x;
  player.y = y;
  drawPlayer();
  askQuestion(MAP[y][x]);
}

// Keyboard controls
document.addEventListener('keydown', event => {
  const direction = KEYS[event.key];
  if (direction) {
    // Stop arrow keys from scrolling the page
    event.preventDefault();
    movePlayer(direction);
  }
});

// On-screen buttons: one listener on the container, direction comes from
// the button's data-dir attribute. Clicks outside the buttons are ignored.
document.getElementById('controls').addEventListener('click', event => {
  const direction = event.target.dataset.dir;
  if (direction) {
    movePlayer(direction);
  }
});

// Load the session's score from the server, so it is correct after a page reload
async function loadScore() {
  try {
    const response = await fetch('/player-score');
    scoreEl.textContent = (await response.json()).score;
  } catch (error) {
    messageEl.textContent = 'Could not reach the server.';
  }
}

// Restart: clear the game session on the server, then reload the page
restartBtn.addEventListener('click', async () => {
  try {
    await fetch('/reset', {method: 'POST'});
    location.reload();
  } catch (error) {
    messageEl.textContent = 'Could not restart the game.';
  }
});

// Initial setup: build the map, show the player and the start tile's message
drawMap();
drawPlayer();
loadScore();
messageEl.textContent = TILES[MAP[player.y][player.x]].text;
