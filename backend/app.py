
import os
import json
import secrets

from datetime import datetime, timezone
from pathlib import Path

from flask import Flask, request, jsonify
from flask_cors import CORS
from dotenv import load_dotenv
from pymongo import MongoClient, ReturnDocument
from pymongo.errors import DuplicateKeyError
from werkzeug.security import generate_password_hash, check_password_hash
from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired


# ==========================================
# CONFIGURATION
# ==========================================

BASE_DIR = Path(__file__).resolve().parent

load_dotenv(BASE_DIR / ".env")

MONGODB_URI = os.environ.get("MONGODB_URI")
DATABASE_NAME = os.environ.get("MONGODB_DATABASE", "WORDVERSE")

if not MONGODB_URI:
    raise RuntimeError("MONGODB_URI is missing from backend/.env")

app = Flask(__name__)
CORS(app)

app.config["SECRET_KEY"] = os.environ.get(
    "WORDVERSE_SECRET",
    "change-this-wordverse-secret-key-before-production"
)

serializer = URLSafeTimedSerializer(app.config["SECRET_KEY"])

client = MongoClient(
    MONGODB_URI,
    serverSelectionTimeoutMS=15000
)

db = client[DATABASE_NAME]

players_collection = db["players"]
played_collection = db["played_questions"]
results_collection = db["game_results"]
counters_collection = db["counters"]

QUESTIONS_FILE = BASE_DIR / "questions.json"


# ==========================================
# DATABASE INITIALIZATION
# ==========================================

def initialize_database():
    client.admin.command("ping")

    players_collection.create_index("username", unique=True)
    players_collection.create_index("email", unique=True)

    players_collection.create_index([
        ("score", -1),
        ("created_at", 1),
        ("id", 1)
    ])

    played_collection.create_index(
        [
            ("player_id", 1),
            ("difficulty", 1),
            ("word", 1)
        ],
        unique=True
    )

    results_collection.create_index([
        ("player_id", 1),
        ("difficulty", 1)
    ])

    counter_settings = [
        ("players", players_collection),
        ("played_questions", played_collection),
        ("game_results", results_collection)
    ]

    for counter_name, collection in counter_settings:
        highest = collection.find_one(sort=[("id", -1)])
        highest_id = highest["id"] if highest else 0

        counters_collection.update_one(
            {"_id": counter_name},
            {"$max": {"seq": highest_id}},
            upsert=True
        )

    print("WORDVERSE MongoDB initialized!")
    print("Database:", DATABASE_NAME)


def get_next_id(counter_name):
    counter = counters_collection.find_one_and_update(
        {"_id": counter_name},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=ReturnDocument.AFTER
    )

    return counter["seq"]


# ==========================================
# TOKEN FUNCTIONS
# ==========================================

def create_token(player_id):
    return serializer.dumps({"player_id": player_id})


def get_player_from_token():
    auth_header = request.headers.get("Authorization", "")

    if not auth_header.startswith("Bearer "):
        return None

    token = auth_header.split(" ", 1)[1]

    try:
        data = serializer.loads(token, max_age=604800)

        return players_collection.find_one(
            {"id": data["player_id"]},
            {"_id": 0}
        )

    except (BadSignature, SignatureExpired, KeyError, TypeError):
        return None


# ==========================================
# LOAD QUESTIONS
# ==========================================

def load_questions():
    if not QUESTIONS_FILE.exists():
        raise FileNotFoundError("questions.json was not found.")

    with open(QUESTIONS_FILE, "r", encoding="utf-8") as file:
        data = json.load(file)

    for level in ["easy", "medium", "hard"]:
        if level not in data or not isinstance(data[level], list):
            raise ValueError(f"Missing or invalid {level} questions.")

        seen = set()

        for question in data[level]:
            if not isinstance(question, dict):
                raise ValueError(f"Invalid question in {level}.")

            word = question.get("word")
            hint = question.get("hint")

            if not isinstance(word, str) or not isinstance(hint, str):
                raise ValueError(f"Invalid word or hint in {level}.")

            if not word.strip() or not hint.strip():
                raise ValueError(f"Empty word or hint in {level}.")

            normalized_word = word.strip().upper()

            if not normalized_word.isalpha():
                raise ValueError(
                    f"Question word must contain only letters: {word}"
                )

            if normalized_word in seen:
                raise ValueError(
                    f"Duplicate word in {level}: {normalized_word}"
                )

            seen.add(normalized_word)

    return data


QUESTIONS = load_questions()


# ==========================================
# HOME AND HEALTH
# ==========================================

@app.route("/")
def home():
    return jsonify({
        "message": "Welcome to WORDVERSE API",
        "status": "running",
        "database": DATABASE_NAME
    })


@app.route("/api/health")
def health():
    try:
        client.admin.command("ping")

        return jsonify({
            "status": "healthy",
            "message": "WORDVERSE server is running",
            "database": "connected"
        })

    except Exception:
        return jsonify({
            "status": "unhealthy",
            "database": "disconnected"
        }), 503


# ==========================================
# REGISTER
# ==========================================

@app.route("/api/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}

    username = str(data.get("username", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = data.get("password", "")

    if not username or not email or not isinstance(password, str):
        return jsonify({"message": "All fields are required."}), 400

    if len(username) < 3:
        return jsonify({
            "message": "Username must have at least 3 characters."
        }), 400

    if len(password) < 6:
        return jsonify({
            "message": "Password must have at least 6 characters."
        }), 400

    if "@" not in email:
        return jsonify({
            "message": "Enter a valid email address."
        }), 400

    try:
        player_id = get_next_id("players")

        player = {
            "id": player_id,
            "username": username,
            "email": email,
            "password": generate_password_hash(password),
            "score": 0,
            "created_at": datetime.now(timezone.utc).isoformat()
        }

        players_collection.insert_one(player)

        return jsonify({
            "message": "Account created successfully!",
            "token": create_token(player_id),
            "player": {
                "id": player_id,
                "username": username,
                "email": email,
                "score": 0
            }
        }), 201

    except DuplicateKeyError:
        return jsonify({
            "message": "Username or email already exists."
        }), 409

    except Exception:
        app.logger.exception("Registration failed")
        return jsonify({
            "message": "Could not create account."
        }), 500


# ==========================================
# LOGIN
# ==========================================

@app.route("/api/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}

    email = str(data.get("email", "")).strip().lower()
    password = data.get("password", "")

    if not email or not isinstance(password, str):
        return jsonify({
            "message": "Email and password are required."
        }), 400

    player = players_collection.find_one({"email": email})

    if not player or not check_password_hash(
        player["password"], password
    ):
        return jsonify({
            "message": "Invalid email or password."
        }), 401

    return jsonify({
        "message": "Login successful!",
        "token": create_token(player["id"]),
        "player": {
            "id": player["id"],
            "username": player["username"],
            "email": player["email"],
            "score": player["score"]
        }
    })


# ==========================================
# PROFILE
# ==========================================

@app.route("/api/profile")
def profile():
    player = get_player_from_token()

    if not player:
        return jsonify({
            "message": "Invalid or expired token."
        }), 401

    return jsonify({
        "player": {
            "id": player["id"],
            "username": player["username"],
            "email": player["email"],
            "score": player["score"]
        }
    })


# ==========================================
# SAVE SCORE
# ==========================================

@app.route("/api/score", methods=["POST"])
def save_score():
    player = get_player_from_token()

    if not player:
        return jsonify({"message": "Please login again."}), 401

    data = request.get_json(silent=True) or {}
    points = data.get("points")

    if type(points) is not int or not 0 <= points <= 1000:
        return jsonify({"message": "Invalid score."}), 400

    updated_player = players_collection.find_one_and_update(
        {"id": player["id"]},
        {"$inc": {"score": points}},
        return_document=ReturnDocument.AFTER,
        projection={"_id": 0}
    )

    if not updated_player:
        return jsonify({"message": "Player not found."}), 404

    return jsonify({
        "message": "Score saved successfully!",
        "player": {
            "id": updated_player["id"],
            "username": updated_player["username"],
            "email": updated_player["email"],
            "score": updated_player["score"]
        }
    })


# ==========================================
# SAVE GAME RESULT
# ==========================================

@app.route("/api/game-result", methods=["POST"])
def save_game_result():
    player = get_player_from_token()

    if not player:
        return jsonify({"message": "Please login again."}), 401

    data = request.get_json(silent=True) or {}

    difficulty = str(data.get("difficulty", "")).lower()
    word = str(data.get("word", "")).strip().upper()
    result = str(data.get("result", "")).lower()
    points = data.get("points", 0)

    if difficulty not in ["easy", "medium", "hard"]:
        return jsonify({"message": "Invalid difficulty."}), 400

    if result not in ["won", "lost"]:
        return jsonify({"message": "Result must be won or lost."}), 400

    if not word.isalpha():
        return jsonify({"message": "Invalid word."}), 400

    valid_words = {
        question["word"].strip().upper()
        for question in QUESTIONS[difficulty]
    }

    if word not in valid_words:
        return jsonify({"message": "Unknown question word."}), 400

    if type(points) is not int or not 0 <= points <= 1000:
        return jsonify({"message": "Invalid points."}), 400

    if result == "lost" and points != 0:
        return jsonify({
            "message": "A lost game cannot award points."
        }), 400

    try:
        results_collection.insert_one({
            "id": get_next_id("game_results"),
            "player_id": player["id"],
            "difficulty": difficulty,
            "word": word,
            "result": result,
            "points": points,
            "played_at": datetime.now(timezone.utc).isoformat()
        })

        if points > 0:
            players_collection.update_one(
                {"id": player["id"]},
                {"$inc": {"score": points}}
            )

        updated_player = players_collection.find_one(
            {"id": player["id"]},
            {
                "_id": 0,
                "id": 1,
                "username": 1,
                "email": 1,
                "score": 1
            }
        )

        return jsonify({
            "message": "Game result saved successfully!",
            "player": updated_player
        })

    except Exception:
        app.logger.exception("Could not save game result")
        return jsonify({
            "message": "Could not save game result."
        }), 500


# ==========================================
# PLAYER STATISTICS
# ==========================================

@app.route("/api/statistics")
def player_statistics():
    player = get_player_from_token()

    if not player:
        return jsonify({"message": "Please login again."}), 401

    all_results = list(
        results_collection.find(
            {"player_id": player["id"]},
            {"_id": 0}
        )
    )

    games_played = len(all_results)
    games_won = sum(
        1 for game in all_results if game["result"] == "won"
    )
    games_lost = sum(
        1 for game in all_results if game["result"] == "lost"
    )
    total_points = sum(game.get("points", 0) for game in all_results)

    win_percentage = (
        round((games_won / games_played) * 100, 1)
        if games_played > 0 else 0
    )

    levels = {}

    for level in ["easy", "medium", "hard"]:
        played = played_collection.count_documents({
            "player_id": player["id"],
            "difficulty": level
        })

        level_results = [
            game for game in all_results
            if game["difficulty"] == level
        ]

        level_won = sum(
            1 for game in level_results if game["result"] == "won"
        )

        level_lost = sum(
            1 for game in level_results if game["result"] == "lost"
        )

        total = len(QUESTIONS[level])

        levels[level] = {
            "questions_played": played,
            "total_questions": total,
            "remaining_questions": max(0, total - played),
            "progress_percentage": round(
                (played / total) * 100, 1
            ) if total else 0,
            "games_played": len(level_results),
            "games_won": level_won,
            "games_lost": level_lost
        }

    return jsonify({
        "player": {
            "username": player["username"],
            "email": player["email"],
            "total_score": player["score"]
        },
        "overall": {
            "games_played": games_played,
            "games_won": games_won,
            "games_lost": games_lost,
            "win_percentage": win_percentage,
            "total_points": total_points
        },
        "levels": levels
    })


# ==========================================
# LEADERBOARD
# ==========================================

@app.route("/api/leaderboard")
def leaderboard():
    try:
        players = list(
            players_collection.find(
                {},
                {
                    "_id": 0,
                    "id": 1,
                    "username": 1,
                    "score": 1,
                    "created_at": 1
                }
            ).sort([
                ("score", -1),
                ("created_at", 1),
                ("id", 1)
            ]).limit(100)
        )

        leaderboard_data = []

        for index, player in enumerate(players, start=1):
            leaderboard_data.append({
                "rank": index,
                "username": player["username"],
                "score": player["score"]
            })

        current_player = get_player_from_token()
        current_rank = None

        if current_player:
            score = current_player["score"]
            created_at = current_player["created_at"]
            player_id = current_player["id"]

            higher_ranked = players_collection.count_documents({
                "$or": [
                    {"score": {"$gt": score}},
                    {
                        "score": score,
                        "created_at": {"$lt": created_at}
                    },
                    {
                        "score": score,
                        "created_at": created_at,
                        "id": {"$lt": player_id}
                    }
                ]
            })

            current_rank = higher_ranked + 1

        return jsonify({
            "leaderboard": leaderboard_data,
            "total_players": players_collection.count_documents({}),
            "current_player_rank": current_rank
        })

    except Exception:
        app.logger.exception("Leaderboard failed")
        return jsonify({
            "message": "Could not load leaderboard."
        }), 500


# ==========================================
# GET NEXT QUESTION
# ==========================================

@app.route("/api/question", methods=["GET"])
def get_question():
    player = get_player_from_token()

    if not player:
        return jsonify({
            "message": "Please login to access questions."
        }), 401

    difficulty = request.args.get("difficulty", "easy").lower()

    if difficulty not in ["easy", "medium", "hard"]:
        return jsonify({"message": "Invalid difficulty level."}), 400

    played_rows = played_collection.find(
        {
            "player_id": player["id"],
            "difficulty": difficulty
        },
        {"_id": 0, "word": 1}
    )

    played_words = {row["word"] for row in played_rows}

    available = [
        question for question in QUESTIONS[difficulty]
        if question["word"].strip().upper() not in played_words
    ]

    if not available:
        return jsonify({
            "completed": True,
            "message": "All questions completed for this level!",
            "total": len(QUESTIONS[difficulty]),
            "played": len(played_words)
        })

    selected = secrets.choice(available)
    selected_word = selected["word"].strip().upper()

    try:
        played_collection.insert_one({
            "id": get_next_id("played_questions"),
            "player_id": player["id"],
            "difficulty": difficulty,
            "word": selected_word,
            "played_at": datetime.now(timezone.utc).isoformat()
        })

    except DuplicateKeyError:
        return jsonify({
            "message": "Please request another question."
        }), 409

    return jsonify({
        "completed": False,
        "question": selected,
        "total": len(QUESTIONS[difficulty]),
        "played": len(played_words) + 1,
        "remaining": len(available) - 1
    })


# ==========================================
# PLAYER QUESTION PROGRESS
# ==========================================

@app.route("/api/question-progress")
def question_progress():
    player = get_player_from_token()

    if not player:
        return jsonify({"message": "Please login again."}), 401

    progress = {}

    for level in ["easy", "medium", "hard"]:
        played = played_collection.count_documents({
            "player_id": player["id"],
            "difficulty": level
        })

        total = len(QUESTIONS[level])

        progress[level] = {
            "played": played,
            "total": total,
            "remaining": max(0, total - played)
        }

    return jsonify({"progress": progress})


# ==========================================
# RESET LEVEL QUESTIONS
# ==========================================

@app.route("/api/reset-questions", methods=["POST"])
def reset_questions():
    player = get_player_from_token()

    if not player:
        return jsonify({"message": "Please login again."}), 401

    data = request.get_json(silent=True) or {}
    difficulty = data.get("difficulty")

    if difficulty not in ["easy", "medium", "hard"]:
        return jsonify({"message": "Invalid difficulty level."}), 400

    played_collection.delete_many({
        "player_id": player["id"],
        "difficulty": difficulty
    })

    return jsonify({
        "message": f"{difficulty.title()} level has been reset."
    })


# ==========================================
# START SERVER
# ==========================================

if __name__ == "__main__":
    initialize_database()

    print("WORDVERSE server running on http://127.0.0.1:5000")
    print("Database:", DATABASE_NAME)

    print("Available questions:", {
        level: len(QUESTIONS[level])
        for level in QUESTIONS
    })

    # Debug reloader disabled to avoid Windows socket restart error.
    app.run(
        host="127.0.0.1",
        port=5000,
        debug=False,
        use_reloader=False
    )
