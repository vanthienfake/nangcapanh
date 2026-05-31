"""
Image Upscaler Service
======================
Pluggable image upscaling engine with SMART SCALING.

SMART SCALING LOGIC:
    - If the requested output would exceed MAX_OUTPUT_DIMENSION (8192px),
      we reduce the actual scale factor automatically.
    - For images already at high resolution, we focus on SHARPENING
      and DETAIL ENHANCEMENT rather than blindly increasing pixel count.
    - This prevents memory issues and produces better quality results.

DEFAULT IMPLEMENTATION:
    Uses OpenCV Lanczos4 interpolation + multi-pass sharpening.
    This is a lightweight, CPU-only solution that works without GPU.

TO REPLACE WITH AI MODEL (e.g., Real-ESRGAN, SwinIR):
    1. Install the AI model package (e.g., `pip install realesrgan`)
    2. Replace the `upscale_image()` function body with your model inference
    3. Keep the same function signature: (input_path, output_path, scale_factor) -> bool
    
EXAMPLE Real-ESRGAN integration:
    ```python
    from realesrgan import RealESRGANer
    from basicsr.archs.rrdbnet_arch import RRDBNet
    
    model = RRDBNet(num_in_ch=3, num_out_ch=3, num_feat=64, num_block=23, num_grow_ch=32)
    upsampler = RealESRGANer(scale=4, model_path='weights/RealESRGAN_x4plus.pth', model=model)
    
    def upscale_image(input_path, output_path, scale_factor=4):
        img = cv2.imread(str(input_path), cv2.IMREAD_UNCHANGED)
        output, _ = upsampler.enhance(img, outscale=scale_factor)
        cv2.imwrite(str(output_path), output)
        return True
    ```
"""

import cv2
import numpy as np
from pathlib import Path
from PIL import Image
import logging

from app.config import MAX_OUTPUT_DIMENSION

logger = logging.getLogger(__name__)

# ──────────────────────────────────────────────
# Disable Pillow decompression bomb check.
# We handle size limits ourselves via MAX_OUTPUT_DIMENSION.
# ──────────────────────────────────────────────
Image.MAX_IMAGE_PIXELS = None


def get_image_dimensions(image_path: str | Path) -> tuple[int, int]:
    """Get image dimensions (width, height) without loading full image into memory."""
    with Image.open(image_path) as img:
        return img.size  # (width, height)


def _calculate_smart_scale(
    original_w: int,
    original_h: int,
    requested_scale: int,
) -> float:
    """
    Calculate the actual scale factor based on image size and limits.
    
    Rules:
        - If output would exceed MAX_OUTPUT_DIMENSION on any side,
          reduce scale to fit within the limit.
        - Minimum effective scale is 1.0 (just sharpen, no resize).
        - Returns a float scale factor.
    """
    target_w = original_w * requested_scale
    target_h = original_h * requested_scale
    
    # If within limits, use requested scale
    if target_w <= MAX_OUTPUT_DIMENSION and target_h <= MAX_OUTPUT_DIMENSION:
        return float(requested_scale)
    
    # Calculate the max scale that fits within limits
    max_scale_w = MAX_OUTPUT_DIMENSION / original_w
    max_scale_h = MAX_OUTPUT_DIMENSION / original_h
    effective_scale = min(max_scale_w, max_scale_h)
    
    # Don't go below 1.0 (at least maintain original size)
    effective_scale = max(1.0, effective_scale)
    
    logger.info(
        f"Smart scaling: requested {requested_scale}x but image is {original_w}x{original_h}. "
        f"Capping to {effective_scale:.2f}x (max output: {MAX_OUTPUT_DIMENSION}px)"
    )
    
    return effective_scale


def _apply_sharpening(img: np.ndarray, strength: float = 1.5) -> np.ndarray:
    """
    Apply multi-pass Unsharp Mask sharpening for maximum detail.
    
    Args:
        img: Input image (BGR)
        strength: Sharpening strength (1.0 = mild, 2.0 = strong)
    """
    # Pass 1: Broad sharpening (larger radius for overall clarity)
    gaussian_broad = cv2.GaussianBlur(img, (0, 0), sigmaX=3.0)
    sharpened = cv2.addWeighted(img, 1.0 + strength * 0.5, gaussian_broad, -strength * 0.5, 0)
    
    # Pass 2: Fine detail sharpening (smaller radius for edge enhancement)
    gaussian_fine = cv2.GaussianBlur(sharpened, (0, 0), sigmaX=1.0)
    sharpened = cv2.addWeighted(sharpened, 1.0 + strength * 0.3, gaussian_fine, -strength * 0.3, 0)
    
    # Clip to valid range
    sharpened = np.clip(sharpened, 0, 255).astype(np.uint8)
    
    return sharpened


def _apply_detail_enhance(img: np.ndarray) -> np.ndarray:
    """
    Apply detail enhancement using bilateral filter + contrast adjustment.
    Good for images that don't need scaling but need quality improvement.
    """
    # Bilateral filter: smooths flat areas while preserving edges
    filtered = cv2.bilateralFilter(img, d=5, sigmaColor=50, sigmaSpace=50)
    
    # Blend original detail back (keeps sharpness from original)
    detail = cv2.subtract(img, filtered)
    enhanced = cv2.add(filtered, cv2.multiply(detail, np.array([1.5])).astype(np.uint8))
    
    return np.clip(enhanced, 0, 255).astype(np.uint8)


def upscale_image(
    input_path: str | Path,
    output_path: str | Path,
    scale_factor: int = 2,
    progress_callback=None,
) -> bool:
    """
    Upscale an image with smart scaling + multi-pass sharpening.
    
    If the image is already large, the actual scale will be reduced
    and we focus on sharpening for maximum quality instead.
    
    Args:
        input_path: Path to the input image
        output_path: Path to save the upscaled image
        scale_factor: Requested upscale multiplier (2 or 4)
        progress_callback: Optional callback function(progress: int) for 0-100 progress
        
    Returns:
        True if successful, False otherwise
        
    ──────────────────────────────────────────────────────────────────
    🔌 PLUGIN POINT: Replace the body of this function with your
       AI model inference code. Keep the same signature.
    ──────────────────────────────────────────────────────────────────
    """
    try:
        input_path = Path(input_path)
        output_path = Path(output_path)
        
        if progress_callback:
            progress_callback(5)
        
        # ── Step 1: Read the image ──
        img = cv2.imread(str(input_path), cv2.IMREAD_UNCHANGED)
        if img is None:
            logger.error(f"Failed to read image: {input_path}")
            return False

        if progress_callback:
            progress_callback(15)

        original_h, original_w = img.shape[:2]
        
        # ── Step 2: Smart scale calculation ──
        effective_scale = _calculate_smart_scale(original_w, original_h, scale_factor)
        
        new_w = int(original_w * effective_scale)
        new_h = int(original_h * effective_scale)
        
        # Determine sharpening strength based on how much we scaled down from requested
        # If we had to reduce scale a lot, apply stronger sharpening to compensate
        scale_ratio = effective_scale / scale_factor  # 1.0 = full scale, < 1.0 = reduced
        sharpen_strength = 1.5 + (1.0 - scale_ratio) * 1.5  # Range: 1.5 to 3.0

        logger.info(
            f"Processing {input_path.name}: {original_w}x{original_h} → "
            f"{new_w}x{new_h} (effective: {effective_scale:.2f}x, "
            f"sharpen: {sharpen_strength:.1f})"
        )

        if progress_callback:
            progress_callback(25)

        # ── Step 3: Upscale (if scale > 1.0) ──
        # ─────────────────────────────────────────────────────────────
        # 🔌 REPLACE THIS BLOCK with AI model inference for better quality
        # Example: output = model.enhance(img, outscale=effective_scale)
        # ─────────────────────────────────────────────────────────────
        if effective_scale > 1.01:  # More than 1% scale change
            upscaled = cv2.resize(
                img,
                (new_w, new_h),
                interpolation=cv2.INTER_LANCZOS4,
            )
        else:
            # Image is already at max size, just work with original
            upscaled = img.copy()
            logger.info(f"Image {input_path.name} already at max size, applying enhancement only")

        if progress_callback:
            progress_callback(50)

        # ── Step 4: Detail enhancement (for images that weren't scaled much) ──
        if scale_ratio < 0.5:
            # Heavy compensation: apply detail enhancement
            upscaled = _apply_detail_enhance(upscaled)
            
        if progress_callback:
            progress_callback(65)

        # ── Step 5: Multi-pass sharpening ──
        sharpened = _apply_sharpening(upscaled, strength=sharpen_strength)

        if progress_callback:
            progress_callback(85)

        # ── Step 6: Save the result ──
        output_path.parent.mkdir(parents=True, exist_ok=True)
        
        # Determine quality/compression based on format
        ext = output_path.suffix.lower()
        if ext in ('.jpg', '.jpeg'):
            cv2.imwrite(str(output_path), sharpened, [cv2.IMWRITE_JPEG_QUALITY, 95])
        elif ext == '.png':
            cv2.imwrite(str(output_path), sharpened, [cv2.IMWRITE_PNG_COMPRESSION, 3])
        elif ext == '.webp':
            cv2.imwrite(str(output_path), sharpened, [cv2.IMWRITE_WEBP_QUALITY, 95])
        else:
            cv2.imwrite(str(output_path), sharpened)

        if progress_callback:
            progress_callback(100)

        logger.info(f"Successfully processed: {output_path.name} ({new_w}x{new_h})")
        return True

    except Exception as e:
        logger.error(f"Error processing {input_path}: {e}", exc_info=True)
        return False
