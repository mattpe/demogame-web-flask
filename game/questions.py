import json
import random
from pathlib import Path
from flask import session, jsonify


with open("game/questions.json", "r", encoding="utf-8") as file:
    QUESTIONS = json.load(file)

# See https://flask.palletsprojects.com/en/stable/quickstart/#sessions for how Flask sessions work.
# Generally, sessions are used to store data that is specific to a specific user across HTTP requests.
# In this case, we use it to store the player's score and which tile types have been asked and answered. 
# Session data (cleared when the browser session ends):
#   score     - number of correctly answered questions
#   asked     - tile type -> index of the question given for that tile type
#   answered  - tile types whose one allowed attempt has been used


def get_player_score():
    return jsonify(score=session.get("score", 0))


def reset_game():
    # Forget the score and which tile types have been asked or answered
    session.clear()
    return jsonify(score=0)


def get_question(tile_type):
    if tile_type not in QUESTIONS:
        return jsonify(error=f"Unknown tile type '{tile_type}'"), 404

    if tile_type in session.get("answered", []):
        return jsonify(error=f"You have already answered a question for '{tile_type}'"), 403

    # Give the same question again if the tile type was asked but not yet answered,
    # so reloading the page cannot be used to fish for an easier question.
    asked = session.get("asked", {})
    if tile_type not in asked:
        asked[tile_type] = random.randrange(len(QUESTIONS[tile_type]))
        session["asked"] = asked

    question = QUESTIONS[tile_type][asked[tile_type]]
    # The correct answer is deliberately left out of the response
    return jsonify(
        tile_type=tile_type,
        question=question["question"],
        options=question["options"],
    )


def check_answer(tile_type, option):
    if tile_type not in QUESTIONS:
        return jsonify(error=f"Unknown tile type '{tile_type}'"), 404

    answered = session.get("answered", [])
    if tile_type in answered:
        return jsonify(error=f"You have already answered a question for '{tile_type}'"), 403

    asked = session.get("asked", {})
    if tile_type not in asked:
        return jsonify(error=f"No question has been asked for '{tile_type}' yet"), 400

    question = QUESTIONS[tile_type][asked[tile_type]]
    if not 0 <= option < len(question["options"]):
        return jsonify(error=f"'option' must be between 0 and {len(question['options']) - 1}"), 400

    # Only one attempt per tile type, whether or not the answer is correct
    session["answered"] = answered + [tile_type]

    correct = option == question["answer"]
    if correct:
        session["score"] = session.get("score", 0) + 1

    return jsonify(
        correct=correct,
        correct_option=question["answer"],
        score=session.get("score", 0),
    )
