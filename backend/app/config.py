import os
from pathlib import Path

# ──────────────────────────────────────────────
# Directories
# ──────────────────────────────────────────────
BASE_DIR = Path(__file__).resolve().parent.parent
UPLOAD_DIR = BASE_DIR / "uploads"
OUTPUT_DIR = BASE_DIR / "outputs"

# Create directories if they don't exist
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

# ──────────────────────────────────────────────
# File Constraints
# ──────────────────────────────────────────────
MAX_FILE_SIZE = 20 * 1024 * 1024  # 20 MB per file
MAX_FILES_PER_BATCH = 50
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tiff"}

# ──────────────────────────────────────────────
# Upscale Settings
# ──────────────────────────────────────────────
DEFAULT_SCALE_FACTOR = 2  # 2x upscale by default
MAX_SCALE_FACTOR = 4
# Maximum dimension (width or height) for the output image.
# If the upscaled result would exceed this, we reduce the actual scale
# and focus on sharpening instead. Prevents memory issues with large images.
MAX_OUTPUT_DIMENSION = 8192  # pixels


# ──────────────────────────────────────────────
# Job Settings
# ──────────────────────────────────────────────
MAX_CONCURRENT_WORKERS = 4  # Number of images processed in parallel
JOB_EXPIRY_SECONDS = 3600   # Auto-cleanup jobs older than 1 hour

# ──────────────────────────────────────────────
# Server Settings
# ──────────────────────────────────────────────
# CORS: Set CORS_ORIGINS env variable for production (comma-separated).
# Defaults to localhost for local development.
_cors_env = os.environ.get("CORS_ORIGINS", "")
CORS_ORIGINS = [
    origin.strip() for origin in _cors_env.split(",") if origin.strip()
] if _cors_env else [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]
