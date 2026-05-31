/**
 * Format file size to human-readable string
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  
  const units = ['B', 'KB', 'MB', 'GB'];
  const k = 1024;
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const size = bytes / Math.pow(k, i);
  
  return `${size.toFixed(i > 0 ? 1 : 0)} ${units[i]}`;
}

/**
 * Format dimensions string
 */
export function formatDimensions(width?: number | null, height?: number | null): string {
  if (!width || !height) return '';
  return `${width} × ${height}`;
}

/**
 * Generate a unique ID
 */
export function generateId(): string {
  return Math.random().toString(36).substring(2, 12);
}

/**
 * Get file extension
 */
export function getExtension(filename: string): string {
  return filename.split('.').pop()?.toLowerCase() || '';
}

/**
 * Check if file is a valid image
 */
export function isValidImage(file: File): boolean {
  const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/bmp', 'image/tiff'];
  return validTypes.includes(file.type);
}

/**
 * Max file size (20MB)
 */
export const MAX_FILE_SIZE = 20 * 1024 * 1024;

/**
 * Check if file size is within limit
 */
export function isValidSize(file: File): boolean {
  return file.size <= MAX_FILE_SIZE;
}
