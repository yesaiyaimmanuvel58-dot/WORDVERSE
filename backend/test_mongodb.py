import os
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv("backend/.env")

MONGODB_URI = os.getenv("MONGODB_URI")
DATABASE_NAME = os.getenv("MONGODB_DATABASE")

if not MONGODB_URI:
    print("ERROR: MONGODB_URI not found in .env")
    raise SystemExit(1)

try:
    client = MongoClient(
        MONGODB_URI,
        serverSelectionTimeoutMS=10000
    )

    client.admin.command("ping")

    print("MongoDB connection successful!")
    print("Database:", DATABASE_NAME)

    database = client[DATABASE_NAME]
    print("Database ready:", database.name)

    client.close()

except Exception as error:
    print("MongoDB connection failed!")
    print("Error:", error)