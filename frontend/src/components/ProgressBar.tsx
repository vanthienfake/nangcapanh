interface ProgressBarProps {
  progress: number;
  status: 'pending' | 'processing' | 'completed' | 'error';
  large?: boolean;
}

export function ProgressBar({ progress, status, large = false }: ProgressBarProps) {
  return (
    <div className={`progress-bar ${large ? 'progress-bar-lg' : ''}`}>
      <div
        className={`progress-bar-fill status-${status}`}
        style={{ width: `${Math.max(progress, 0)}%` }}
      />
    </div>
  );
}
