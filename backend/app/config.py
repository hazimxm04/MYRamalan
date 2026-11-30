import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

ROOT = Path(__file__).resolve().parents[2]

class Settings:
    # API
    API_TITLE:   str = "GE-Insights State Election Predictor"
    API_VERSION: str = "1.0.0"
    DEBUG:       bool = os.getenv("DEBUG", "True") == "True"

    # Paths
    MODELS_DIR: Path = ROOT / "backend" / "models"
    DATA_DIR:   Path = ROOT / "data"

    # CORS
    # Extra origins can be added with a comma-separated CORS_EXTRA_ORIGINS environment variable.
    CORS_ORIGINS: list = [
        "http://localhost:3000",
        "http://localhost:5173",
        "https://hazimxm04.github.io",  # the React web app on GitHub Pages
        *[o.strip() for o in os.getenv("CORS_EXTRA_ORIGINS", "").split(",") if o.strip()],
    ]

    # States
    VALID_STATES: list = ["johor", "neg_sembilan", "melaka"]

settings = Settings()