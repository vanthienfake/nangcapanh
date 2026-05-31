"""
ZIP Service
===========
Packages processed images into a ZIP archive for bulk download.
"""

import zipfile
import io
from pathlib import Path
from fastapi.responses import StreamingResponse

from app.config import OUTPUT_DIR


def create_zip_from_job(job_id: str, images: list[dict]) -> io.BytesIO:
    """
    Create a ZIP file containing all successfully upscaled images for a job.
    
    Args:
        job_id: The job ID
        images: List of image data dicts from the job
        
    Returns:
        BytesIO buffer containing the ZIP file
    """
    zip_buffer = io.BytesIO()
    output_dir = OUTPUT_DIR / job_id
    
    with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zf:
        for img in images:
            if img.get("status") == "completed":
                filename = img["filename"]
                output_filename = f"upscaled_{filename}"
                output_path = output_dir / output_filename
                
                if output_path.exists():
                    # Add to ZIP with a clean name
                    zf.write(output_path, arcname=output_filename)
    
    zip_buffer.seek(0)
    return zip_buffer


def get_zip_response(job_id: str, images: list[dict]) -> StreamingResponse:
    """Create a StreamingResponse with the ZIP file."""
    zip_buffer = create_zip_from_job(job_id, images)
    
    return StreamingResponse(
        zip_buffer,
        media_type="application/zip",
        headers={
            "Content-Disposition": f'attachment; filename="upscaled_images_{job_id}.zip"'
        },
    )
