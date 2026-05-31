"""
File Utilities
==============
Helper functions for file validation and handling.
"""

from pathlib import Path
from app.config import ALLOWED_EXTENSIONS, MAX_FILE_SIZE


def validate_file(filename: str, file_size: int) -> tuple[bool, str]:
    """
    Validate an uploaded file.
    
    Returns:
        (is_valid, error_message)
    """
    # Check extension
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        return False, f"File type '{ext}' not supported. Allowed: {', '.join(ALLOWED_EXTENSIONS)}"
    
    # Check size
    if file_size > MAX_FILE_SIZE:
        max_mb = MAX_FILE_SIZE / (1024 * 1024)
        return False, f"File too large. Maximum size: {max_mb:.0f}MB"
    
    return True, ""


def sanitize_filename(filename: str) -> str:
    """Sanitize a filename to prevent path traversal and special characters."""
    # Remove path components
    name = Path(filename).name
    # Replace spaces and special chars
    name = "".join(c if c.isalnum() or c in "._-" else "_" for c in name)
    return name
