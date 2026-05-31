/**
 * useFileUpload Hook
 * ==================
 * Manages file selection via drag & drop and file input.
 */

import { useState, useCallback, useRef } from 'react';
import type { ImageFile } from '../types';
import { isValidImage, isValidSize, generateId } from '../utils/format';

interface UseFileUploadReturn {
  files: ImageFile[];
  isDragOver: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  handleDragOver: (e: React.DragEvent) => void;
  handleDragLeave: (e: React.DragEvent) => void;
  handleDrop: (e: React.DragEvent) => void;
  handleFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  openFileDialog: () => void;
  removeFile: (id: string) => void;
  clearFiles: () => void;
  setFiles: React.Dispatch<React.SetStateAction<ImageFile[]>>;
}

export function useFileUpload(): UseFileUploadReturn {
  const [files, setFiles] = useState<ImageFile[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const processFiles = useCallback((fileList: FileList | File[]) => {
    const newFiles: ImageFile[] = [];

    Array.from(fileList).forEach((file) => {
      // Validate
      if (!isValidImage(file)) return;
      if (!isValidSize(file)) return;

      // Create preview URL
      const preview = URL.createObjectURL(file);

      newFiles.push({
        id: generateId(),
        file,
        name: file.name,
        originalName: file.name,
        size: file.size,
        preview,
        status: 'pending',
        progress: 0,
      });
    });

    if (newFiles.length > 0) {
      setFiles((prev) => [...prev, ...newFiles]);
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragOver(false);

      if (e.dataTransfer.files.length > 0) {
        processFiles(e.dataTransfer.files);
      }
    },
    [processFiles]
  );

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
        processFiles(e.target.files);
        // Reset input so same file can be selected again
        e.target.value = '';
      }
    },
    [processFiles]
  );

  const openFileDialog = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const removeFile = useCallback((id: string) => {
    setFiles((prev) => {
      const file = prev.find((f) => f.id === id);
      if (file) {
        URL.revokeObjectURL(file.preview);
      }
      return prev.filter((f) => f.id !== id);
    });
  }, []);

  const clearFiles = useCallback(() => {
    setFiles((prev) => {
      prev.forEach((f) => URL.revokeObjectURL(f.preview));
      return [];
    });
  }, []);

  return {
    files,
    isDragOver,
    fileInputRef,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleFileSelect,
    openFileDialog,
    removeFile,
    clearFiles,
    setFiles,
  };
}
