# Simple web game with server

Web app example with a Flask server and an HTML/CSS/JS client.

The player walks around a 3x3 map. Stepping onto a tile opens a quiz dialog with an environment or sustainable development question related to that tile type. Each correct answer gives one point.

## Structure

```
.
├── client/              # Front end (plain HTML, CSS, JavaScript)
│   ├── index.html       # Page layout: score, map, controls, question dialog
│   ├── css/
│   │   └── style.css
│   ├── img/             # SVG graphics for the tiles and the player
│   └── js/
│       └── main.js      # Map, player movement and calls to the server
├── game/                # Game logic used by the server
│   ├── questions.json   # Questions: 3 per tile type, 4 answer options each
│   └── questions.py     # Picking questions, checking answers, session score
├── requirements.txt     # List of python packages needed to run the application
└── app.py               # Flask application entry point (routes)
```

## Running locally

Run the commands in the project root folder.

```bash
python3 -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt # Insta

python app.py
```

Open http://127.0.0.1:3000 in a browser.

## How it works

### Client

Flask serves the files in `client/`, so the browser only needs the server address.

- **Map**: `main.js` has a 3x3 `MAP` array of tile types (grass, forest, mountain, water, sand, path, village). Each cell becomes a `div` in a CSS grid, and the tile type is also its CSS class, which selects the matching SVG from `img/`.
- **Movement**: move with the arrow keys, WASD or the on-screen buttons. The player is a single sprite positioned over the grid in tile coordinates. Mountains and water are not walkable, and the player cannot leave the map. The `TILES` object in `main.js` sets which tile types are walkable and the message shown for each.
- **Questions**: when the player enters a new tile, the client asks the server for a question for that tile type and shows it in a dialog with one button per answer option. The player cannot move or close the dialog until the question has been answered. After answering, the correct option is highlighted and the score is updated.
- **Score and restart**: the score is shown above the map. The **Restart game** button asks the server to clear the game and then reloads the page.

### Server

`app.py` defines the routes. The logic for questions and scoring is in `game/questions.py`.

| Route | Method | Description |
| --- | --- | --- |
| `/` | GET | Serves `client/index.html` |
| `/<path>` | GET | Serves other files from `client/` (CSS, JS, images) |
| `/question/<tile_type>` | GET | Returns a random question for the tile type: `{tile_type, question, options}`. The correct answer is not included. |
| `/answer/<tile_type>/<option>` | GET | Checks the answer. `option` is the 0-based index of the chosen option. Returns `{correct, correct_option, score}`. |
| `/player-score` | GET | Returns the current score: `{score}` |
| `/reset` | POST | Starts a new game by clearing the session |

Errors are returned as `{"error": "..."}` with status 404 (unknown tile type), 400 (answer sent before a question was asked, or option out of range) or 403 (question for that tile type already answered).

### Game rules and session

The score and progress are stored in a [Flask session](https://flask.palletsprojects.com/en/stable/quickstart/#sessions), which is kept in a signed cookie in the player's browser. The session holds:

- `score`: the number of correct answers
- `asked`: the question given for each tile type
- `answered`: the tile types that have already been answered

The rules the server enforces:

- Only one attempt per tile type per game. A wrong answer also uses up the attempt.
- If a question has been shown but not answered (for example the page was reloaded), the same question is given again, so reloading cannot be used to get an easier one.
- Reloading the page does not restart the game. Use the **Restart game** button.

### Questions

`game/questions.json` maps each tile type to a list of questions:

```json
"forest": [
  {
    "question": "Which label on paper or wood products shows the wood comes from a responsibly managed forest?",
    "options": ["CE mark", "Energy Star", "FSC", "Fairtrade"],
    "answer": 2
  }
]
```

`answer` is the 0-based index of the correct option. To add questions, add more entries to a tile type's list. To add a new tile type, add it to `MAP` and `TILES` in `main.js`, add a CSS class and an image for it, and add a list of questions with the same name in `questions.json`.

## Notes

- `app.secret_key` in `app.py` is a development-only value. Use a secret random value for anything other than local use, otherwise anyone can forge the session cookie and change their score.
- `gunicorn` is listed in `requirements.txt` for deployment (for example `gunicorn app:app`) in web server environments. `python app.py` runs the Flask's development server on locally using port 3000.
