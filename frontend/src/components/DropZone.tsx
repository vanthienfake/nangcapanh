import type { RefObject } from 'react';

interface DropZoneProps {
  isDragOver: boolean;
  hasFiles: boolean;
  fileInputRef: RefObject<HTMLInputElement | null>;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
  onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onBrowseClick: () => void;
}

export function DropZone({
  isDragOver,
  hasFiles,
  fileInputRef,
  onDragOver,
  onDragLeave,
  onDrop,
  onFileSelect,
  onBrowseClick,
}: DropZoneProps) {
  return (
    <div className="dropzone-wrapper">
      <div
        className={`dropzone ${isDragOver ? 'drag-over' : ''} ${hasFiles ? 'compact' : ''}`}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onClick={hasFiles ? onBrowseClick : undefined}
      >
        <div className="dropzone-content">
          <div className="dropzone-icon">
            {isDragOver ? '📥' : '🖼️'}
          </div>
          <h2 className="dropzone-title">
            {isDragOver
              ? 'Drop images here!'
              : hasFiles
              ? 'Add more images'
              : 'Drop your images here'}
          </h2>
          <p className="dropzone-subtitle">
            or click the button below to browse your files
          </p>
          <button
            type="button"
            className="dropzone-browse-btn"
            onClick={(e) => {
              e.stopPropagation();
              onBrowseClick();
            }}
          >
            📁 Browse Files
          </button>
          <p className="dropzone-hint">
            Supports JPG, PNG, WebP, BMP, TIFF — Max 20MB per file
          </p>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/bmp,image/tiff"
        multiple
        onChange={onFileSelect}
        style={{ display: 'none' }}
      />
    </div>
  );
}
