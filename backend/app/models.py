from pydantic import BaseModel
from enum import Enum
from typing import Optional


class ImageStatus(str, Enum):
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    ERROR = "error"


class JobStatus(str, Enum):
    IDLE = "idle"
    PROCESSING = "processing"
    COMPLETED = "completed"
    ERROR = "error"


# ──────────────────────────────────────────────
# Response Models
# ──────────────────────────────────────────────

class ImageInfo(BaseModel):
    id: str
    filename: str
    original_size: int  # bytes
    width: Optional[int] = None
    height: Optional[int] = None
    status: ImageStatus = ImageStatus.PENDING
    progress: int = 0  # 0-100
    upscaled_width: Optional[int] = None
    upscaled_height: Optional[int] = None
    upscaled_size: Optional[int] = None
    error_message: Optional[str] = None


class UploadResponse(BaseModel):
    job_id: str
    images: list[ImageInfo]
    message: str


class JobStatusResponse(BaseModel):
    job_id: str
    status: JobStatus
    overall_progress: int  # 0-100
    total_images: int
    completed_images: int
    images: list[ImageInfo]


class ErrorResponse(BaseModel):
    detail: str
