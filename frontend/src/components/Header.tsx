import type { JobStatus } from '../types';

interface HeaderProps {
  totalImages: number;
  completedImages: number;
  jobStatus: JobStatus;
}

export function Header({ totalImages, completedImages, jobStatus }: HeaderProps) {
  return (
    <header className="header">
      <div className="header-inner">
        <div className="header-brand">
          <div className="header-logo">⚡</div>
          <div>
            <div className="header-title">Image Upscaler</div>
            <div className="header-subtitle">AI-Powered Batch Enhancement</div>
          </div>
        </div>

        {totalImages > 0 && (
          <div className="header-stats">
            <div className="header-stat">
              <div className="header-stat-value">{totalImages}</div>
              <div className="header-stat-label">Images</div>
            </div>
            <div className="header-stat">
              <div className="header-stat-value">{completedImages}</div>
              <div className="header-stat-label">Completed</div>
            </div>
            <div className="header-stat">
              <div className="header-stat-value" style={{
                color: jobStatus === 'completed' ? 'var(--success)' :
                       jobStatus === 'processing' ? 'var(--accent-light)' :
                       jobStatus === 'error' ? 'var(--error)' : 'var(--text-muted)'
              }}>
                {jobStatus === 'idle' ? '—' :
                 jobStatus === 'uploading' ? '⬆️' :
                 jobStatus === 'processing' ? '⚙️' :
                 jobStatus === 'completed' ? '✓' : '✗'}
              </div>
              <div className="header-stat-label">Status</div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
