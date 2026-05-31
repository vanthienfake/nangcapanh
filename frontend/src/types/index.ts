// ═══════════════════════════════════════════════════════
// Type Definitions for Image Upscaler
// ═══════════════════════════════════════════════════════

export type ImageStatus = 'pending' | 'processing' | 'completed' | 'error';
export type JobStatus = 'idle' | 'uploading' | 'processing' | 'completed' | 'error';

export interface ImageFile {
  id: string;
  file: File;
  name: string;
  originalName: string;
  size: number;
  preview: string;
  status: ImageStatus;
  progress: number;
  width?: number;
  height?: number;
  upscaledWidth?: number;
  upscaledHeight?: number;
  upscaledSize?: number;
  errorMessage?: string;
}

export interface Job {
  id: string;
  status: JobStatus;
  images: ImageFile[];
  overallProgress: number;
  totalImages: number;
  completedImages: number;
}

// ── API Response Types ──────────────────────────────

export interface ApiImageInfo {
  id: string;
  filename: string;
  original_size: number;
  width: number | null;
  height: number | null;
  status: ImageStatus;
  progress: number;
  upscaled_width: number | null;
  upscaled_height: number | null;
  upscaled_size: number | null;
  error_message: string | null;
}

export interface UploadResponse {
  job_id: string;
  images: ApiImageInfo[];
  message: string;
}

export interface JobStatusResponse {
  job_id: string;
  status: JobStatus;
  overall_progress: number;
  total_images: number;
  completed_images: number;
  images: ApiImageInfo[];
}
