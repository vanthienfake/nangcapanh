import { ProgressBar } from './ProgressBar';
import type { JobStatus } from '../types';

interface ActionBarProps {
  imageCount: number;
  completedCount: number;
  jobStatus: JobStatus;
  overallProgress: number;
  isUploading: boolean;
  scaleFactor: number;
  onScaleFactorChange: (factor: number) => void;
  onUpscaleAll: () => void;
  onSaveImages: () => void;
  onClearAll: () => void;
}

export function ActionBar({
  imageCount,
  completedCount,
  jobStatus,
  overallProgress,
  isUploading,
  scaleFactor,
  onScaleFactorChange,
  onUpscaleAll,
  onSaveImages,
  onClearAll,
}: ActionBarProps) {
  if (imageCount === 0) return null;

  const isProcessing = jobStatus === 'processing' || isUploading;
  const isCompleted = jobStatus === 'completed';
  const canProcess = jobStatus === 'idle' && !isUploading && imageCount > 0;

  return (
    <div className="action-bar">
      <div className="action-bar-left">
        <span className="action-bar-count">
          <strong>{imageCount}</strong> image{imageCount !== 1 ? 's' : ''}
          {completedCount > 0 && (
            <> · <span style={{ color: 'var(--success)' }}>{completedCount} done</span></>
          )}
        </span>

        {/* Scale Factor Selector */}
        {canProcess && (
          <div className="scale-selector">
            <span className="scale-selector-label">Scale</span>
            <div className="scale-selector-buttons">
              <button
                className={`scale-btn ${scaleFactor === 2 ? 'active' : ''}`}
                onClick={() => onScaleFactorChange(2)}
              >
                2×
              </button>
              <button
                className={`scale-btn ${scaleFactor === 4 ? 'active' : ''}`}
                onClick={() => onScaleFactorChange(4)}
              >
                4×
              </button>
            </div>
          </div>
        )}

        {isProcessing && (
          <div className="overall-progress">
            <div className="overall-progress-header">
              <span className="overall-progress-label">
                {isUploading ? 'Uploading...' : `Processing (${scaleFactor}×)...`}
              </span>
              <span className="overall-progress-value">{overallProgress}%</span>
            </div>
            <ProgressBar
              progress={overallProgress}
              status="processing"
              large
            />
          </div>
        )}
      </div>

      <div className="action-bar-right">
        {canProcess && (
          <button className="btn btn-primary" onClick={onUpscaleAll}>
            ⚡ Upscale {imageCount === 1 ? '' : 'All '}({scaleFactor}×)
          </button>
        )}

        {isProcessing && (
          <button className="btn btn-primary" disabled>
            <span className="spinner" />
            Processing...
          </button>
        )}

        {isCompleted && completedCount > 0 && (
          <button className="btn btn-success" onClick={onSaveImages}>
            💾 Save Images
          </button>
        )}

        <button
          className="btn btn-ghost"
          onClick={onClearAll}
          disabled={isProcessing}
        >
          🗑️ Clear
        </button>
      </div>
    </div>
  );
}
