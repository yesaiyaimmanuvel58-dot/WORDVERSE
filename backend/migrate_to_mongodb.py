
import os
import sqlite3
from pathlib import Path

from dotenv import load_dotenv
from pymongo import MongoClient, ReplaceOne

BASE_DIR = Path(__file__).resolve().parent

load_dotenv(BASE_DIR / ".env")

MONGODB_URI = os.getenv("MONGODB_URI")
DATABASE_NAME = os.getenv("MONGODB_DATABASE", "WORDVERSE")
SQLITE_PATH = BASE_DIR / "wordverse.db"

if not MONGODB_URI:
    raise SystemExit("ERROR: MONGODB_URI missing in backend/.env")

if not SQLITE_PATH.exists():
    raise SystemExit("ERROR: SQLite database not found!")

client = MongoClient(
    MONGODB_URI,
    serverSelectionTimeoutMS=15000
)

try:
    client.admin.command("ping")
    print("MongoDB connected!")

    db = client[DATABASE_NAME]
    connection = sqlite3.connect(SQLITE_PATH)
    connection.row_factory = sqlite3.Row

    tables = ["players", "played_questions", "game_results"]

    for table in tables:
        rows = connection.execute(
            f"SELECT * FROM {table}"
        ).fetchall()

        collection = db[table]

        operations = []

        for row in rows:
            document = dict(row)
            document["_id"] = document["id"]

            operations.append(
                ReplaceOne(
                    {"_id": document["_id"]},
                    document,
                    upsert=True
                )
            )

        if operations:
            result = collection.bulk_write(
                operations,
                ordered=True
            )
            print(
                f"{table}: {len(rows)} records processed"
            )
        else:
            print(f"{table}: No records found")

    connection.close()

    print("\nMIGRATION COMPLETED!")
    print("Database:", DATABASE_NAME)

except Exception as error:
    print("MIGRATION FAILED!")
    print("Error:", error)

finally:
    client.close()
