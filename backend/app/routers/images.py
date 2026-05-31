"""
Image Router
=============
API endpoints for image upload, processing, status tracking, and download.
"""

import uuid
import aiofiles
from pathlib import Path
from fastapi import APIRouter, UploadFile, File, HTTPException, BackgroundTasks
from fastapi.responses import FileResponse

from app.config import UPLOAD_DIR, OUTPUT_DIR, MAX_FILES_PER_BATCH
from app.models import ImageInfo, ImageStatus, UploadResponse, ErrorResponse
from app.services import job_manager
from app.services.zip_service import get_zip_response
from app.services.upscaler import get_image_dimensions
from app.utils.file_utils import validate_file, sanitize_filename

router = APIRouter(prefix="/api", tags=["images"])


@router.post("/upload", response_model=UploadResponse)
async def upload_images(files: list[UploadFile] = File(...)):
    """
    Upload multiple images and create a processing job.
    
    Returns a job_id that can be used to track processing status.
    """
    if not files:
        raise HTTPException(status_code=400, detail="No files provided")
    
    if len(files) > MAX_FILES_PER_BATCH:
        raise HTTPException(
            status_code=400,
            detail=f"Too many files. Maximum {MAX_FILES_PER_BATCH} files per batch.",
        )
    
    # Create a new job
    job_id = job_manager.create_job()
    upload_dir = UPLOAD_DIR / job_id
    images = []
    
    for upload_file in files:
        # Read file content
        content = await upload_file.read()
        file_size = len(content)
        
        # Validate
        is_valid, error_msg = validate_file(upload_file.filename, file_size)
        if not is_valid:
            # Skip invalid files but continue with valid ones
            continue
        
        # Save file
        filename = sanitize_filename(upload_file.filename)
        # Avoid filename collisions by prepending short UUID
        unique_prefix = uuid.uuid4().hex[:6]
        safe_filename = f"{unique_prefix}_{filename}"
        file_path = upload_dir / safe_filename
        
        async with aiofiles.open(file_path, "wb") as f:
            await f.write(content)
        
        # Get image dimensions
        try:
            width, height = get_image_dimensions(file_path)
        except Exception:
            width, height = None, None
        
        # Create image info
        image_id = uuid.uuid4().hex[:10]
        image_info = ImageInfo(
            id=image_id,
            filename=safe_filename,
            original_size=file_size,
            width=width,
            height=height,
            status=ImageStatus.PENDING,
            progress=0,
        )
        
        job_manager.add_image_to_job(job_id, image_info)
        images.append(image_info)
    
    if not images:
        job_manager.delete_job(job_id)
        raise HTTPException(
            status_code=400,
            detail="No valid image files found in upload.",
        )
    
    return UploadResponse(
        job_id=job_id,
        images=images,
        message=f"Successfully uploaded {len(images)} image(s).",
    )


@router.post("/jobs/{job_id}/process")
async def start_processing(
    job_id: str,
    background_tasks: BackgroundTasks,
    scale_factor: int = 2,
):
    """
    Start processing (upscaling) all images in a job.
    Processing happens in the background.
    
    Query params:
        scale_factor: Upscale multiplier (2 or 4). Default: 2.
    """
    job = job_manager.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    # Validate scale factor
    if scale_factor not in (2, 4):
        raise HTTPException(status_code=400, detail="Scale factor must be 2 or 4")
    
    # Set scale factor on the job before processing
    job_manager.set_scale_factor(job_id, scale_factor)
    
    # Add processing to background tasks
    background_tasks.add_task(job_manager.process_job, job_id)
    
    return {"message": "Processing started", "job_id": job_id, "scale_factor": scale_factor}



@router.get("/jobs/{job_id}/status")
async def get_job_status(job_id: str):
    """
    Get the current status and progress of a job.
    Frontend should poll this endpoint every 2 seconds during processing.
    """
    status = job_manager.get_job_status(job_id)
    if not status:
        raise HTTPException(status_code=404, detail="Job not found")
    
    return status


@router.get("/jobs/{job_id}/download")
async def download_results(job_id: str):
    """
    Download all upscaled images as a ZIP file.
    Only available after processing is complete.
    """
    job = job_manager.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    completed_images = [
        img for img in job["images"] if img["status"] == "completed"
    ]
    
    if not completed_images:
        raise HTTPException(
            status_code=400,
            detail="No completed images available for download.",
        )
    
    return get_zip_response(job_id, job["images"])


@router.get("/jobs/{job_id}/images/{image_id}/preview")
async def preview_image(job_id: str, image_id: str, original: bool = False):
    """
    Preview an individual image (original or upscaled).
    
    Query params:
        original: If true, return the original image. Default: false (upscaled).
    """
    job = job_manager.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    # Find the image
    image_data = None
    for img in job["images"]:
        if img["id"] == image_id:
            image_data = img
            break
    
    if not image_data:
        raise HTTPException(status_code=404, detail="Image not found")
    
    filename = image_data["filename"]
    
    if original:
        file_path = UPLOAD_DIR / job_id / filename
    else:
        file_path = OUTPUT_DIR / job_id / f"upscaled_{filename}"
    
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Image file not found")
    
    # Determine media type
    ext = file_path.suffix.lower()
    media_types = {
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
        ".webp": "image/webp",
        ".bmp": "image/bmp",
        ".tiff": "image/tiff",
    }
    media_type = media_types.get(ext, "application/octet-stream")
    
    return FileResponse(file_path, media_type=media_type)


@router.delete("/jobs/{job_id}")
async def delete_job(job_id: str):
    """Delete a job and clean up all associated files."""
    success = job_manager.delete_job(job_id)
    if not success:
        raise HTTPException(status_code=404, detail="Job not found")
    
    return {"message": "Job deleted successfully"}
