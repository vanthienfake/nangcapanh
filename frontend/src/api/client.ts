/**
 * API Client
 * ==========
 * Handles all communication with the Image Upscaler Backend API.
 */

import type { UploadResponse, JobStatusResponse } from '../types';

// API base URL: set VITE_API_URL env variable for production.
// Defaults to localhost:8000 for local development.
const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8000') + '/api';

/**
 * Upload multiple image files to the server.
 * Returns a job ID and image info list.
 */
export async function uploadImages(
  files: File[],
  onProgress?: (progress: number) => void
): Promise<UploadResponse> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    files.forEach((file) => {
      formData.append('files', file);
    });

    const xhr = new XMLHttpRequest();

    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable && onProgress) {
        const percent = Math.round((e.loaded / e.total) * 100);
        onProgress(percent);
      }
    });

    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const data = JSON.parse(xhr.responseText);
          resolve(data);
        } catch {
          reject(new Error('Failed to parse upload response'));
        }
      } else {
        try {
          const err = JSON.parse(xhr.responseText);
          reject(new Error(err.detail || 'Upload failed'));
        } catch {
          reject(new Error(`Upload failed with status ${xhr.status}`));
        }
      }
    });

    xhr.addEventListener('error', () => {
      reject(new Error('Network error during upload'));
    });

    xhr.open('POST', `${API_BASE}/upload`);
    xhr.send(formData);
  });
}

/**
 * Start processing (upscaling) all images in a job.
 */
export async function startProcessing(jobId: string, scaleFactor: number = 2): Promise<void> {
  const res = await fetch(`${API_BASE}/jobs/${jobId}/process?scale_factor=${scaleFactor}`, {
    method: 'POST',
  });
  
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Failed to start processing' }));
    throw new Error(err.detail);
  }
}

/**
 * Get the current status and progress of a job.
 */
export async function getJobStatus(jobId: string): Promise<JobStatusResponse> {
  const res = await fetch(`${API_BASE}/jobs/${jobId}/status`);
  
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Failed to get job status' }));
    throw new Error(err.detail);
  }
  
  return res.json();
}

/**
 * Check if File System Access API is available (Chromium browsers).
 */
export function supportsDirectoryPicker(): boolean {
  return 'showDirectoryPicker' in window;
}

/**
 * Save all completed images to a user-selected folder.
 * Uses File System Access API on Chromium, fallback to individual downloads.
 */
export async function saveImagesToFolder(
  jobId: string,
  images: { id: string; originalName: string; status: string }[]
): Promise<{ saved: number; method: 'folder' | 'download' }> {
  const completedImages = images.filter((img) => img.status === 'completed');
  if (completedImages.length === 0) throw new Error('No completed images to save');

  // Try File System Access API first
  if (supportsDirectoryPicker()) {
    try {
      const dirHandle = await (window as any).showDirectoryPicker({ mode: 'readwrite' });
      let saved = 0;

      for (const img of completedImages) {
        const url = getPreviewUrl(jobId, img.id, false);
        const res = await fetch(url);
        if (!res.ok) continue;

        const blob = await res.blob();
        const ext = img.originalName.split('.').pop() || 'png';
        const baseName = img.originalName.replace(/\.[^.]+$/, '');
        const fileName = `upscaled_${baseName}.${ext}`;

        const fileHandle = await dirHandle.getFileHandle(fileName, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(blob);
        await writable.close();
        saved++;
      }

      return { saved, method: 'folder' };
    } catch (err: any) {
      // User cancelled the picker or permission denied
      if (err?.name === 'AbortError') throw new Error('Folder selection cancelled');
      // Fall through to individual downloads
    }
  }

  // Fallback: download each file individually
  let saved = 0;
  for (const img of completedImages) {
    const url = getPreviewUrl(jobId, img.id, false);
    const res = await fetch(url);
    if (!res.ok) continue;

    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    const ext = img.originalName.split('.').pop() || 'png';
    const baseName = img.originalName.replace(/\.[^.]+$/, '');

    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = `upscaled_${baseName}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(blobUrl);
    saved++;

    // Small delay between downloads to avoid browser blocking
    if (saved < completedImages.length) {
      await new Promise((r) => setTimeout(r, 300));
    }
  }

  return { saved, method: 'download' };
}

/**
 * Download a single upscaled image.
 */
export async function downloadSingleImage(jobId: string, imageId: string, originalName: string): Promise<void> {
  const url = getPreviewUrl(jobId, imageId, false);
  const res = await fetch(url);
  if (!res.ok) throw new Error('Download failed');

  const blob = await res.blob();
  const blobUrl = URL.createObjectURL(blob);
  const ext = originalName.split('.').pop() || 'png';
  const baseName = originalName.replace(/\.[^.]+$/, '');

  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = `upscaled_${baseName}.${ext}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(blobUrl);
}

/**
 * Get the preview URL for an image (original or upscaled).
 */
export function getPreviewUrl(jobId: string, imageId: string, original = false): string {
  return `${API_BASE}/jobs/${jobId}/images/${imageId}/preview${original ? '?original=true' : ''}`;
}

/**
 * Delete a job and clean up files.
 */
export async function deleteJob(jobId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/jobs/${jobId}`, {
    method: 'DELETE',
  });
  
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Failed to delete job' }));
    throw new Error(err.detail);
  }
}
