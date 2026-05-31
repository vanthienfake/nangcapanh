import { ProgressBar } from './ProgressBar';
import { formatFileSize, formatDimensions } from '../utils/format';
import type { ImageFile } from '../types';

interface ImageCardProps {
  image: ImageFile;
  index: number;
  onRemove: (id: string) => void;
  onClick?: () => void;
}

export function ImageCard({ image, index, onRemove, onClick }: ImageCardProps) {
  const statusLabels: Record<string, string> = {
    pending: 'Pending',
    processing: 'Processing',
    completed: 'Done',
    error: 'Error',
  };

  return (
    <div
      className={`image-card ${image.status} animate-fade-in-up`}
      style={{ animationDelay: `${index * 60}ms` }}
      onClick={image.status === 'completed' ? onClick : undefined}
    >
      {/* Thumbnail */}
      <div className="image-card-thumbnail">
        <img
          src={image.preview}
          alt={image.originalName}
          loading="lazy"
        />
        <span className={`image-card-status-badge badge-${image.status}`}>
          {statusLabels[image.status]}
        </span>
      </div>

      {/* Body */}
      <div className="image-card-body">
        <div className="image-card-filename" title={image.originalName}>
          {image.originalName}
        </div>
        <div className="image-card-meta">
          <span>{formatFileSize(image.size)}</span>
          {image.width && image.height && (
            <span className="image-card-dimensions">
              {formatDimensions(image.width, image.height)}
            </span>
          )}
        </div>

        {/* Progress bar */}
        <ProgressBar progress={image.progress} status={image.status} />
      </div>

      {/* Footer */}
      <div className="image-card-footer">
        <span className="image-card-progress-text">
          {image.status === 'completed' && image.upscaledWidth && image.upscaledHeight
            ? `↗ ${formatDimensions(image.upscaledWidth, image.upscaledHeight)}`
            : image.status === 'processing'
            ? `${image.progress}%`
            : image.status === 'error'
            ? image.errorMessage || 'Failed'
            : ''}
        </span>
        {image.status !== 'processing' && (
          <button
            className="image-card-remove"
            onClick={(e) => {
              e.stopPropagation();
              onRemove(image.id);
            }}
            title="Remove"
          >
            ✕
          </button>
        )}
      </div>
    </div>
  );
}
