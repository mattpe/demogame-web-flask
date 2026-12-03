from flask import Flask, request, send_from_directory
from game.questions import get_question, check_answer, get_player_score, reset_game

app = Flask(__name__)

# Needed for the session cookie that stores the player's score and answered tiles.
# See game/questions.py for more details on how Flask sessions work.
app.secret_key = 'dev-only-secret-key'


# Serve the index.html file from the static directory 'client' when the root URL is accessed
@app.route('/')
def home():
    return send_from_directory('client', 'index.html')

# Serve all static files (html, css, js, images, etc.) from the 'static' directory for any matching URL path (except the routes defined below)
@app.route('/<path:filename>')
def serve_static(filename):
    return send_from_directory('client', filename)


# Get a random question for a tile type, e.g. /question/forest
@app.route('/question/<tile_type>')
def question_route(tile_type):
    return get_question(tile_type)


# Check an answer, e.g. /answer/forest/2 (option = index of the chosen option)
@app.route('/answer/<tile_type>/<int:option>')
def answer_route(tile_type, option):
    return check_answer(tile_type, option)


# Get the current game session's score
@app.route('/player-score')
def player_score_route():
    return get_player_score()


# Start a new game: clears the score and the answered tile types from the session
@app.route('/reset', methods=['POST'])
def reset_route():
    return reset_game()


if __name__ == '__main__':
    app.run(use_reloader=True, host='127.0.0.1', port=3000)
