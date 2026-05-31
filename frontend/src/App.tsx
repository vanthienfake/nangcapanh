import { useState, useCallback } from 'react';
import { Header } from './components/Header';
import { DropZone } from './components/DropZone';
import { ActionBar } from './components/ActionBar';
import { ImageList } from './components/ImageList';
import { ComparisonModal } from './components/ComparisonModal';
import { useFileUpload } from './hooks/useFileUpload';
import { useJobPolling } from './hooks/useJobPolling';
import { uploadImages, startProcessing, saveImagesToFolder, deleteJob } from './api/client';
import type { ImageFile, JobStatus, JobStatusResponse } from './types';

function App() {
  // ── State ─────────────────────────────────────────
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<JobStatus>('idle');
  const [overallProgress, setOverallProgress] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [selectedImage, setSelectedImage] = useState<ImageFile | null>(null);
  const [scaleFactor, setScaleFactor] = useState(2);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const {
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
  } = useFileUpload();

  // ── Toast Helper ──────────────────────────────────
  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  // ── Polling Handler ───────────────────────────────
  const handleStatusUpdate = useCallback(
    (status: JobStatusResponse) => {
      setJobStatus(status.status);
      setOverallProgress(status.overall_progress);
      setCompletedCount(status.completed_images);

      // Update individual image statuses
      setFiles((prev) =>
        prev.map((file) => {
          const serverImg = status.images.find(
            (si) => si.id === file.id
          );
          if (serverImg) {
            return {
              ...file,
              status: serverImg.status,
              progress: serverImg.progress,
              width: serverImg.width ?? file.width,
              height: serverImg.height ?? file.height,
              upscaledWidth: serverImg.upscaled_width ?? file.upscaledWidth,
              upscaledHeight: serverImg.upscaled_height ?? file.upscaledHeight,
              upscaledSize: serverImg.upscaled_size ?? file.upscaledSize,
              errorMessage: serverImg.error_message ?? file.errorMessage,
            };
          }
          return file;
        })
      );
    },
    [setFiles]
  );

  const handlePollComplete = useCallback(
    (status: JobStatusResponse) => {
      if (status.status === 'completed') {
        const msg = status.total_images === 1
          ? '✅ Done! Image has been upscaled.'
          : `✅ All done! ${status.completed_images}/${status.total_images} images upscaled.`;
        showToast(msg, 'success');
      }
    },
    [showToast]
  );

  const handlePollError = useCallback(
    (error: Error) => {
      console.error('Polling error:', error);
      showToast('Connection lost. Please refresh the page.', 'error');
    },
    [showToast]
  );

  // Enable polling only when job is processing
  useJobPolling({
    jobId,
    enabled: jobStatus === 'processing',
    interval: 1500,
    onUpdate: handleStatusUpdate,
    onComplete: handlePollComplete,
    onError: handlePollError,
  });

  // ── Upload & Process ──────────────────────────────
  const handleUpscaleAll = useCallback(async () => {
    if (files.length === 0) return;

    try {
      // Step 1: Upload
      setIsUploading(true);
      setJobStatus('uploading');
      setUploadProgress(0);

      const rawFiles = files.map((f) => f.file);
      const uploadResult = await uploadImages(rawFiles, (p) => {
        setUploadProgress(p);
        setOverallProgress(p);
      });

      setJobId(uploadResult.job_id);

      // Map server image IDs back to local files
      setFiles((prev) =>
        prev.map((file, idx) => {
          const serverImg = uploadResult.images[idx];
          if (serverImg) {
            return {
              ...file,
              id: serverImg.id,
              name: serverImg.filename,
              width: serverImg.width ?? file.width,
              height: serverImg.height ?? file.height,
              status: 'pending',
              progress: 0,
            };
          }
          return file;
        })
      );

      setIsUploading(false);
      setUploadProgress(0);

      // Step 2: Start processing with selected scale factor
      setJobStatus('processing');
      setOverallProgress(0);
      await startProcessing(uploadResult.job_id, scaleFactor);

      // Polling will take over from here via useJobPolling
    } catch (err) {
      setIsUploading(false);
      setJobStatus('error');
      showToast(
        err instanceof Error ? err.message : 'An error occurred during upload.',
        'error'
      );
    }
  }, [files, setFiles, showToast, scaleFactor]);

  // ── Save Images to Folder ─────────────────────────
  const handleSaveImages = useCallback(async () => {
    if (!jobId) return;
    try {
      const result = await saveImagesToFolder(jobId, files);
      if (result.method === 'folder') {
        showToast(`💾 Saved ${result.saved} image${result.saved !== 1 ? 's' : ''} to folder!`, 'success');
      } else {
        showToast(`⬇️ Downloaded ${result.saved} image${result.saved !== 1 ? 's' : ''}!`, 'success');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Save failed.';
      if (msg !== 'Folder selection cancelled') {
        showToast(msg, 'error');
      }
    }
  }, [jobId, files, showToast]);

  // ── Clear All ─────────────────────────────────────
  const handleClearAll = useCallback(async () => {
    if (jobId) {
      try {
        await deleteJob(jobId);
      } catch {
        // Ignore cleanup errors
      }
    }
    clearFiles();
    setJobId(null);
    setJobStatus('idle');
    setOverallProgress(0);
    setCompletedCount(0);
    setSelectedImage(null);
  }, [jobId, clearFiles]);

  // ── Image Click ───────────────────────────────────
  const handleImageClick = useCallback((image: ImageFile) => {
    if (image.status === 'completed') {
      setSelectedImage(image);
    }
  }, []);

  // ── Derived State ─────────────────────────────────
  const effectiveProgress =
    isUploading ? uploadProgress : overallProgress;

  return (
    <>
      <Header
        totalImages={files.length}
        completedImages={completedCount}
        jobStatus={jobStatus}
      />

      <main className="main-content">
        <div className="app-container">
          <DropZone
            isDragOver={isDragOver}
            hasFiles={files.length > 0}
            fileInputRef={fileInputRef}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onFileSelect={handleFileSelect}
            onBrowseClick={openFileDialog}
          />

          <ActionBar
            imageCount={files.length}
            completedCount={completedCount}
            jobStatus={jobStatus}
            overallProgress={effectiveProgress}
            isUploading={isUploading}
            scaleFactor={scaleFactor}
            onScaleFactorChange={setScaleFactor}
            onUpscaleAll={handleUpscaleAll}
            onSaveImages={handleSaveImages}
            onClearAll={handleClearAll}
          />

          <ImageList
            images={files}
            onRemoveImage={removeFile}
            onImageClick={handleImageClick}
          />
        </div>
      </main>

      <footer className="footer">
        Image Upscaler · AI-Powered Batch Enhancement · Built with FastAPI & React
      </footer>

      {/* Comparison Modal */}
      {selectedImage && jobId && (
        <ComparisonModal
          image={selectedImage}
          jobId={jobId}
          scaleFactor={scaleFactor}
          onClose={() => setSelectedImage(null)}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className={`toast toast-${toast.type}`}>
          {toast.message}
        </div>
      )}
    </>
  );
}

export default App;
