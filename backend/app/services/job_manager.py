"""
Job Manager Service
===================
Manages the lifecycle of upscaling jobs:
  - Create job → Upload images → Process → Complete → Cleanup

Uses in-memory storage with asyncio + ThreadPoolExecutor for background processing.
For production scale, replace with Celery + Redis.
"""

import asyncio
import uuid
import time
import logging
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from typing import Optional

from app.config import (
    UPLOAD_DIR,
    OUTPUT_DIR,
    MAX_CONCURRENT_WORKERS,
    JOB_EXPIRY_SECONDS,
    DEFAULT_SCALE_FACTOR,
)
from app.models import ImageInfo, ImageStatus, JobStatus, JobStatusResponse
from app.services.upscaler import upscale_image, get_image_dimensions

logger = logging.getLogger(__name__)

# ──────────────────────────────────────────────
# In-Memory Job Store
# ──────────────────────────────────────────────
# Structure: { job_id: { "status": ..., "images": [...], "created_at": ..., ... } }
_jobs: dict = {}
_executor = ThreadPoolExecutor(max_workers=MAX_CONCURRENT_WORKERS)


def create_job() -> str:
    """Create a new job and return its ID."""
    job_id = uuid.uuid4().hex[:12]
    _jobs[job_id] = {
        "status": JobStatus.IDLE,
        "images": [],
        "created_at": time.time(),
        "scale_factor": DEFAULT_SCALE_FACTOR,
    }
    
    # Create job-specific directories
    (UPLOAD_DIR / job_id).mkdir(parents=True, exist_ok=True)
    (OUTPUT_DIR / job_id).mkdir(parents=True, exist_ok=True)
    
    logger.info(f"Created job: {job_id}")
    return job_id


def add_image_to_job(job_id: str, image_info: ImageInfo) -> None:
    """Add an uploaded image to a job."""
    if job_id not in _jobs:
        raise ValueError(f"Job {job_id} not found")
    _jobs[job_id]["images"].append(image_info.model_dump())


def get_job(job_id: str) -> Optional[dict]:
    """Get the full job data."""
    return _jobs.get(job_id)


def set_scale_factor(job_id: str, scale_factor: int) -> None:
    """Set the scale factor for a job."""
    job = _jobs.get(job_id)
    if job:
        job["scale_factor"] = scale_factor


def get_job_status(job_id: str) -> Optional[JobStatusResponse]:
    """Get the current status of a job."""
    job = _jobs.get(job_id)
    if not job:
        return None
    
    images = [ImageInfo(**img) for img in job["images"]]
    total = len(images)
    completed = sum(1 for img in images if img.status == ImageStatus.COMPLETED)
    errored = sum(1 for img in images if img.status == ImageStatus.ERROR)
    
    # Calculate overall progress
    if total == 0:
        overall_progress = 0
    else:
        overall_progress = sum(img.progress for img in images) // total
    
    return JobStatusResponse(
        job_id=job_id,
        status=job["status"],
        overall_progress=overall_progress,
        total_images=total,
        completed_images=completed,
        images=images,
    )


def _update_image_progress(job_id: str, image_id: str, progress: int) -> None:
    """Update progress for a specific image in a job."""
    job = _jobs.get(job_id)
    if not job:
        return
    for img in job["images"]:
        if img["id"] == image_id:
            img["progress"] = progress
            break


def _process_single_image(job_id: str, image_data: dict, scale_factor: int) -> None:
    """Process a single image (runs in thread pool)."""
    image_id = image_data["id"]
    filename = image_data["filename"]
    
    input_path = UPLOAD_DIR / job_id / filename
    output_filename = f"upscaled_{filename}"
    output_path = OUTPUT_DIR / job_id / output_filename
    
    def progress_cb(progress: int):
        _update_image_progress(job_id, image_id, progress)
    
    try:
        # Update status to processing
        image_data["status"] = ImageStatus.PROCESSING
        image_data["progress"] = 0
        
        success = upscale_image(
            input_path=input_path,
            output_path=output_path,
            scale_factor=scale_factor,
            progress_callback=progress_cb,
        )
        
        if success:
            image_data["status"] = ImageStatus.COMPLETED
            image_data["progress"] = 100
            
            # Get upscaled image info
            w, h = get_image_dimensions(output_path)
            image_data["upscaled_width"] = w
            image_data["upscaled_height"] = h
            image_data["upscaled_size"] = output_path.stat().st_size
        else:
            image_data["status"] = ImageStatus.ERROR
            image_data["error_message"] = "Upscaling failed"
            
    except Exception as e:
        logger.error(f"Error processing image {filename}: {e}")
        image_data["status"] = ImageStatus.ERROR
        image_data["error_message"] = str(e)


async def process_job(job_id: str) -> bool:
    """
    Start processing all images in a job asynchronously.
    Images are processed concurrently using ThreadPoolExecutor.
    """
    job = _jobs.get(job_id)
    if not job:
        return False
    
    if job["status"] == JobStatus.PROCESSING:
        return False  # Already processing
    
    job["status"] = JobStatus.PROCESSING
    scale_factor = job.get("scale_factor", DEFAULT_SCALE_FACTOR)
    
    loop = asyncio.get_event_loop()
    
    try:
        # Process all images concurrently in thread pool
        tasks = []
        for img_data in job["images"]:
            if img_data["status"] != ImageStatus.COMPLETED:
                task = loop.run_in_executor(
                    _executor,
                    _process_single_image,
                    job_id,
                    img_data,
                    scale_factor,
                )
                tasks.append(task)
        
        # Wait for all images to complete
        await asyncio.gather(*tasks)
        
        # Check final status
        all_completed = all(
            img["status"] == ImageStatus.COMPLETED for img in job["images"]
        )
        any_error = any(
            img["status"] == ImageStatus.ERROR for img in job["images"]
        )
        
        if all_completed:
            job["status"] = JobStatus.COMPLETED
        elif any_error:
            # Partial completion - still mark as completed so user can download
            job["status"] = JobStatus.COMPLETED
        
        logger.info(f"Job {job_id} processing finished. Status: {job['status']}")
        return True
        
    except Exception as e:
        logger.error(f"Job {job_id} processing error: {e}")
        job["status"] = JobStatus.ERROR
        return False


def delete_job(job_id: str) -> bool:
    """Delete a job and clean up its files."""
    job = _jobs.pop(job_id, None)
    if not job:
        return False
    
    import shutil
    
    # Remove upload directory
    upload_dir = UPLOAD_DIR / job_id
    if upload_dir.exists():
        shutil.rmtree(upload_dir, ignore_errors=True)
    
    # Remove output directory
    output_dir = OUTPUT_DIR / job_id
    if output_dir.exists():
        shutil.rmtree(output_dir, ignore_errors=True)
    
    logger.info(f"Deleted job: {job_id}")
    return True


async def cleanup_expired_jobs() -> int:
    """Remove jobs older than JOB_EXPIRY_SECONDS. Returns count of cleaned jobs."""
    now = time.time()
    expired = [
        jid for jid, data in _jobs.items()
        if now - data.get("created_at", 0) > JOB_EXPIRY_SECONDS
    ]
    for jid in expired:
        delete_job(jid)
    
    if expired:
        logger.info(f"Cleaned up {len(expired)} expired jobs")
    return len(expired)
