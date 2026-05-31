import { useEffect, useState, useRef, useCallback } from 'react';
import { formatFileSize, formatDimensions } from '../utils/format';
import { downloadSingleImage, getPreviewUrl } from '../api/client';
import type { ImageFile } from '../types';

interface ComparisonModalProps {
  image: ImageFile;
  jobId: string;
  scaleFactor: number;
  onClose: () => void;
}

export function ComparisonModal({ image, jobId, scaleFactor, onClose }: ComparisonModalProps) {
  const originalUrl = getPreviewUrl(jobId, image.id, true);
  const upscaledUrl = getPreviewUrl(jobId, image.id, false);


  const [sliderPos, setSliderPos] = useState(50); // percentage
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close on Escape
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const updateSliderFromEvent = useCallback((clientX: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const percent = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSliderPos(percent);
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
    updateSliderFromEvent(e.clientX);
  }, [updateSliderFromEvent]);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    setIsDragging(true);
    updateSliderFromEvent(e.touches[0].clientX);
  }, [updateSliderFromEvent]);

  useEffect(() => {
    if (!isDragging) return;

    const handleMove = (e: MouseEvent) => {
      e.preventDefault();
      updateSliderFromEvent(e.clientX);
    };
    const handleTouchMove = (e: TouchEvent) => {
      updateSliderFromEvent(e.touches[0].clientX);
    };
    const handleUp = () => setIsDragging(false);

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    window.addEventListener('touchmove', handleTouchMove);
    window.addEventListener('touchend', handleUp);

    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleUp);
    };
  }, [isDragging, updateSliderFromEvent]);

  const handleDownload = async () => {
    try {
      await downloadSingleImage(jobId, image.id, image.originalName);
    } catch {
      // ignore
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content modal-comparison" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">
            📐 {image.originalName}
          </h3>
          <button className="modal-close" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="modal-body">
          {/* Slider Comparison */}
          <div
            ref={containerRef}
            className="slider-comparison"
            onMouseDown={handleMouseDown}
            onTouchStart={handleTouchStart}
          >
            {/* Upscaled image (background - full) */}
            <img
              className="slider-img slider-img-upscaled"
              src={upscaledUrl}
              alt="Upscaled"
              draggable={false}
            />

            {/* Original image (foreground - clipped) */}
            <div
              className="slider-clip"
              style={{ width: `${sliderPos}%` }}
            >
              <img
                className="slider-img slider-img-original"
                src={originalUrl}
                alt="Original"
                draggable={false}
              />
            </div>

            {/* Labels */}
            <div className="slider-label slider-label-left">Original</div>
            <div className="slider-label slider-label-right">Upscaled {scaleFactor}×</div>

            {/* Divider line + handle */}
            <div
              className="slider-divider"
              style={{ left: `${sliderPos}%` }}
            >
              <div className="slider-handle">
                <span className="slider-handle-arrows">⟨ ⟩</span>
              </div>
            </div>
          </div>

          {/* Info */}
          <div className="slider-info">
            <div className="slider-info-item">
              <span className="slider-info-label">Original</span>
              <span className="slider-info-value">
                {formatDimensions(image.width, image.height)} · {formatFileSize(image.size)}
              </span>
            </div>
            <div className="slider-info-item">
              <span className="slider-info-label">Upscaled ({scaleFactor}×)</span>
              <span className="slider-info-value">
                {formatDimensions(image.upscaledWidth, image.upscaledHeight)}
                {image.upscaledSize ? ` · ${formatFileSize(image.upscaledSize)}` : ''}
              </span>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
          <button className="btn btn-primary" onClick={handleDownload}>
            ⬇️ Download Upscaled
          </button>
        </div>
      </div>
    </div>
  );
}
