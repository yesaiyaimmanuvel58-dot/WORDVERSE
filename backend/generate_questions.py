
import json
import re
import urllib.request
from pathlib import Path

BASE_URL = (
    "https://raw.githubusercontent.com/"
    "winterdl/oxford-5000-vocabulary-audio-definition/"
    "main/data/"
)

DATA_FILES = [
    "oxford_5000.json",
    "oxford_5000_exclusive.json"
]

OUTPUT_FILE = Path(__file__).parent / "questions.json"

TARGET = 1000

LEVELS = {
    "easy": {"a1", "a2"},
    "medium": {"b1", "b2"},
    "hard": {"c1"},
}


def download_dataset(filename):
    url = BASE_URL + filename
    print(f"Downloading {filename}...")

    request = urllib.request.Request(
        url,
        headers={"User-Agent": "WORDVERSE"}
    )

    with urllib.request.urlopen(request, timeout=60) as response:
        return json.loads(response.read().decode("utf-8"))


def main():
    vocabulary = {}

    for filename in DATA_FILES:
        try:
            data = download_dataset(filename)

            for item in data.values():
                word = item.get("word", "").strip().lower()
                definition = item.get("definition", "").strip()
                cefr = item.get("cefr", "").strip().lower()

                if not re.fullmatch(r"[a-z]+", word):
                    continue

                if not definition or cefr not in {"a1", "a2", "b1", "b2", "c1"}:
                    continue

                if len(word) < 3:
                    continue

                vocabulary.setdefault(word, {
                    "word": word.upper(),
                    "hint": definition,
                    "level": cefr
                })

        except Exception as error:
            print(f"Could not download {filename}: {error}")

    questions = {}

    for level, cefr_levels in LEVELS.items():
        selected = [
            {
                "word": item["word"],
                "hint": item["hint"]
            }
            for item in vocabulary.values()
            if item["level"] in cefr_levels
        ]

        selected.sort(key=lambda item: (len(item["word"]), item["word"]))

        if len(selected) < TARGET:
            raise RuntimeError(
                f"{level}: Only {len(selected)} suitable words found. "
                f"Need {TARGET}. No incomplete file was saved."
            )

        questions[level] = selected[:TARGET]

    with OUTPUT_FILE.open("w", encoding="utf-8") as file:
        json.dump(questions, file, indent=2, ensure_ascii=False)

    print("\nWORDVERSE QUESTIONS CREATED!")
    for level, items in questions.items():
        print(f"{level.upper()}: {len(items)} questions")

    print(f"\nSaved to: {OUTPUT_FILE}")


if __name__ == "__main__":
    main()
