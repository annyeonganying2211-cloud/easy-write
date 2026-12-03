import React, { useState, useRef, useEffect, useId } from 'react';
import { Upload, X, Crop, RefreshCw, AlertCircle, RotateCcw } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isImageKitUrl } from '../../utils/imagekit';
import { ImageCropModal } from './ImageCropModal';

function dataUrlToFile(dataUrl: string, fileName: string): File {
  const parts = dataUrl.split(',');
  if (parts.length < 2 || !parts[1]) {
    throw new Error('Invalid cropped image payload.');
  }
  const mime = parts[0].match(/:(.*?);/)?.[1] || 'image/jpeg';
  const binaryStr = atob(parts[1]);
  const len = binaryStr.length;
  const u8arr = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    u8arr[i] = binaryStr.charCodeAt(i);
  }
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const baseName = (fileName || 'image').replace(/\.[^.]+$/, '') || 'image';
  return new File([u8arr], `${baseName}.${ext}`, { type: mime });
}

function appendPreviewRetryParam(url: string, retryNonce: number): string {
  if (!retryNonce || url.startsWith('data:') || url.startsWith('blob:')) return url;
  try {
    const parsed = new URL(url);
    parsed.searchParams.set('_retry', String(retryNonce));
    return parsed.toString();
  } catch {
    return url;
  }
}

interface ImageUploadProps {
  currentImageUrl?: string;
  currentImageId?: string;
  defaultAltText?: string;
  entityType?: 'project_cover' | 'character_illustration';
  aspectRatioLabel?: string;
  enableCropping?: boolean;
  onImageChange: (image: { id?: string; url?: string; altText?: string } | null) => void;
  onUploadingChange?: (uploading: boolean) => void;
  className?: string;
}

export const ImageUpload: React.FC<ImageUploadProps> = ({
  currentImageUrl,
  currentImageId,
  defaultAltText = '',
  entityType = 'project_cover',
  aspectRatioLabel,
  enableCropping = true,
  onImageChange,
  onUploadingChange,
  className = '',
}) => {
  const { uploadImage, deleteImage, showToast, t, language } = useApp();
  const effectiveAspectLabel = aspectRatioLabel ?? t('proj.bookCoverRatio');
  const inputId = useId();

  const [previewUrl, setPreviewUrl] = useState<string | null>(currentImageUrl || null);
  const [previewStatus, setPreviewStatus] = useState<'idle' | 'loading' | 'loaded' | 'error'>(
    currentImageUrl ? 'loading' : 'idle'
  );
  const [previewRetryNonce, setPreviewRetryNonce] = useState<number>(0);
  const [filename, setFilename] = useState<string>('');
  const [fileSizeBytes, setFileSizeBytes] = useState<number>(0);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [altText, setAltText] = useState<string>(defaultAltText);
  const [isDragOver, setIsDragOver] = useState(false);
  const previewImgRef = useRef<HTMLImageElement | null>(null);

  // Sync external changes to preview without resetting already-loaded status
  useEffect(() => {
    const nextUrl = currentImageUrl || null;
    setPreviewUrl(nextUrl);
    setPreviewRetryNonce(0);
    if (!nextUrl) {
      setPreviewStatus('idle');
      setFilename('');
      setFileSizeBytes(0);
      return;
    }
    const imgEl = previewImgRef.current;
    if (imgEl && imgEl.src === nextUrl && imgEl.complete && imgEl.naturalWidth > 0) {
      setPreviewStatus('loaded');
    } else {
      setPreviewStatus('loading');
    }
  }, [currentImageUrl]);

  // Cropping modal state
  const [isCropOpen, setIsCropOpen] = useState(false);
  const [rawImageForCrop, setRawImageForCrop] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const validateAndProcessFile = async (file: File) => {
    setErrorMessage(null);

    // 10 MB limit check
    const MAX_SIZE = 10 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      const msg = t('upload.tooLarge');
      setErrorMessage(msg);
      showToast(msg, 'warning');
      return;
    }

    // Supported formats check: JPG, PNG, WEBP (with extension fallback if browser omits MIME type)
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/x-png', 'image/webp'];
    const lowerMime = (file.type || '').toLowerCase();
    const hasAllowedExt = /\.(jpe?g|png|webp)$/i.test(file.name || '');
    if (!allowedTypes.includes(lowerMime) && !(lowerMime === '' && hasAllowedExt)) {
      const msg = t('upload.unsupported');
      setErrorMessage(msg);
      showToast(msg, 'warning');
      return;
    }

    setFilename(file.name);
    setFileSizeBytes(file.size);

    // Read preview URL
    const reader = new FileReader();
    reader.onload = async (e) => {
      const dataUrl = e.target?.result as string;
      if (!dataUrl || typeof dataUrl !== 'string') {
        const msg = t('upload.failed');
        setErrorMessage(msg);
        showToast(msg, 'warning');
        return;
      }

      if (enableCropping) {
        // Open crop modal
        setRawImageForCrop(dataUrl);
        setIsCropOpen(true);
      } else {
        // Direct upload
        setPreviewUrl(dataUrl);
        setPreviewStatus('loading');
        await handleExecuteUpload(file, dataUrl);
      }
    };
    reader.onerror = () => {
      const msg = t('upload.failed');
      setErrorMessage(msg);
      showToast(msg, 'warning');
    };
    reader.readAsDataURL(file);
  };

  const handleExecuteUpload = async (file: File | null, base64Data: string) => {
    setIsUploading(true);
    onUploadingChange?.(true);
    setErrorMessage(null);
    try {
      const effectiveFile = file || dataUrlToFile(base64Data, filename || 'image.jpg');
      const uploaded = await uploadImage({
        file: effectiveFile,
        entityType,
        altText: altText || defaultAltText,
      });

      if (!uploaded?.url || !/^https:\/\//i.test(uploaded.url)) {
        throw new Error(
          language === 'id'
            ? 'Server tidak mengembalikan URL gambar HTTPS yang valid.'
            : 'Server did not return a valid HTTPS image URL.'
        );
      }

      setPreviewRetryNonce(0);
      setPreviewStatus('loading');
      setPreviewUrl(uploaded.url);
      if (uploaded.sizeBytes && uploaded.sizeBytes > 0) {
        setFileSizeBytes(uploaded.sizeBytes);
      }
      if (!filename && uploaded.filename) {
        setFilename(uploaded.filename);
      }
      onImageChange({
        id: uploaded.id,
        url: uploaded.url,
        altText: altText || defaultAltText,
      });
    } catch (err: any) {
      setErrorMessage(err.message || t('upload.failed'));
      // Keep previous image if failed
      setPreviewUrl(currentImageUrl || null);
      setPreviewStatus(currentImageUrl ? 'loading' : 'idle');
    } finally {
      setIsUploading(false);
      onUploadingChange?.(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      validateAndProcessFile(file);
    }
    // reset input value so re-selecting same file triggers change
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      validateAndProcessFile(file);
    }
  };

  const handleRemove = async () => {
    if (currentImageId) {
      try {
        await deleteImage(currentImageId);
      } catch (e) {}
    }
    setPreviewUrl(null);
    setPreviewStatus('idle');
    setPreviewRetryNonce(0);
    setFilename('');
    setFileSizeBytes(0);
    setErrorMessage(null);
    onImageChange(null);
    showToast(t('upload.removed'), 'info');
  };

  const handleCropApplied = async (croppedBase64: string) => {
    setIsCropOpen(false);
    setRawImageForCrop(null);
    setPreviewRetryNonce(0);
    setPreviewStatus('loading');
    setPreviewUrl(croppedBase64);
    await handleExecuteUpload(null, croppedBase64);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const renderedPreviewSrc = previewUrl
    ? appendPreviewRetryParam(previewUrl, previewRetryNonce)
    : null;

  return (
    <div className={`space-y-3 ${className}`}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        onChange={handleFileSelect}
        className="hidden"
        id={inputId}
      />

      {/* State 1: Image already selected / uploaded */}
      {previewUrl && renderedPreviewSrc ? (
        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/60 dark:bg-neutral-800/40 space-y-3">
          <div className="flex items-start gap-4">
            <div
              className={`relative rounded-lg overflow-hidden bg-neutral-200 dark:bg-neutral-700 shadow-xs shrink-0 ${
                entityType === 'project_cover' ? 'w-24 aspect-[16/25]' : 'w-24 h-24'
              }`}
            >
              <img
                ref={previewImgRef}
                key={`${previewUrl}-${previewRetryNonce}`}
                src={renderedPreviewSrc}
                alt={altText || defaultAltText || 'Preview'}
                crossOrigin={isImageKitUrl(renderedPreviewSrc) ? 'anonymous' : undefined}
                referrerPolicy="strict-origin-when-cross-origin"
                onLoad={() => {
                  setPreviewStatus('loaded');
                  setErrorMessage((prev) =>
                    prev && prev.includes('preview') ? null : prev
                  );
                }}
                onError={() => {
                  setPreviewStatus('error');
                  setErrorMessage(
                    language === 'id'
                      ? 'Pratinjau gambar gagal dimuat dari ImageKit. Periksa akses URL gambar atau coba muat ulang.'
                      : 'Image preview could not be loaded from ImageKit. Check image URL accessibility or retry.'
                  );
                }}
                className="w-full h-full object-cover"
              />
              {isUploading && (
                <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                  <RefreshCw className="w-5 h-5 text-white animate-spin" />
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 truncate max-w-[200px]">
                  {filename || t('upload.customImage')}
                </span>
                {fileSizeBytes > 0 && (
                  <span className="text-[11px] font-mono text-neutral-400">
                    {formatFileSize(fileSizeBytes)}
                  </span>
                )}
              </div>

              <p
                className={`text-[11px] ${
                  previewStatus === 'error'
                    ? 'text-rose-600 dark:text-rose-400 font-medium'
                    : 'text-neutral-500'
                }`}
              >
                {isUploading
                  ? language === 'id'
                    ? 'Mengunggah gambar ke ImageKit...'
                    : 'Uploading image to ImageKit...'
                  : previewStatus === 'error'
                  ? language === 'id'
                    ? 'Pratinjau gagal dimuat. URL gambar tidak dapat diakses browser.'
                    : 'Preview failed to load. The image URL could not be loaded by the browser.'
                  : t('upload.readyDesc')}
              </p>

              {/* Action buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-2">
                {previewStatus === 'error' && !isUploading && (
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMessage(null);
                      setPreviewStatus('loading');
                      setPreviewRetryNonce((n) => n + 1);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-md hover:bg-amber-100"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{language === 'id' ? 'Muat Ulang Pratinjau' : 'Retry Preview'}</span>
                  </button>
                )}

                {enableCropping && previewStatus !== 'error' && (
                  <button
                    type="button"
                    onClick={() => {
                      setRawImageForCrop(previewUrl);
                      setIsCropOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-neutral-700 dark:text-neutral-300 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-md hover:bg-neutral-50"
                  >
                    <Crop className="w-3.5 h-3.5" />
                    <span>{t('common.crop')}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-neutral-700 dark:text-neutral-300 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-md hover:bg-neutral-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{t('common.replace')}</span>
                </button>

                <button
                  type="button"
                  onClick={handleRemove}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-rose-600 dark:text-rose-400 bg-white dark:bg-neutral-800 border border-rose-200 dark:border-rose-900/60 rounded-md hover:bg-rose-50"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{t('common.remove')}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Alt text field for accessibility */}
          <div className="pt-2 border-t border-neutral-200/60 dark:border-neutral-700/60">
            <label className="text-[11px] font-medium text-neutral-500 block mb-1">
              {t('upload.altLabel')}
            </label>
            <input
              type="text"
              value={altText}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                }
              }}
              onChange={(e) => {
                setAltText(e.target.value);
                onImageChange({
                  id: currentImageId,
                  url: previewUrl,
                  altText: e.target.value,
                });
              }}
              placeholder={defaultAltText || t('upload.altPlaceholder')}
              className="w-full px-2.5 py-1 text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-md text-neutral-800 dark:text-neutral-200 focus:outline-hidden"
            />
          </div>
        </div>
      ) : (
        /* State 2: Default Upload Dropzone (Section 1.3) */
        <div
          onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`flex flex-col items-center justify-center p-6 border-2 border-dashed rounded-xl cursor-pointer transition-all ${
            isDragOver
              ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-950/20'
              : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/30 hover:border-neutral-300 dark:hover:border-neutral-700'
          }`}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click(); }}
          aria-label={t('upload.cta')}
        >
          <div className="w-10 h-10 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-400 mb-2">
            <Upload className="w-5 h-5 text-neutral-600 dark:text-neutral-300" />
          </div>

          <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
            {t('upload.cta')}
          </span>

          <span className="text-[11px] text-neutral-500 mt-1">
            {entityType === 'project_cover'
              ? t('upload.coverHint')
              : t('upload.generalHint')}
          </span>

          <span className="text-[10px] text-neutral-400 mt-0.5 font-mono">
            {t('upload.dragDrop')}
          </span>
        </div>
      )}

      {/* Validation Error Message */}
      {errorMessage && (
        <div className="flex items-center gap-2 p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Cropper Modal */}
      {rawImageForCrop && (
        <ImageCropModal
          isOpen={isCropOpen}
          imageSrc={rawImageForCrop}
          aspectRatio={entityType === 'project_cover' ? 512 / 800 : 1}
          aspectLabel={effectiveAspectLabel}
          outputWidth={entityType === 'project_cover' ? 512 : 600}
          outputHeight={entityType === 'project_cover' ? 800 : 600}
          onApplyCrop={handleCropApplied}
          onCancel={() => {
            setIsCropOpen(false);
            setRawImageForCrop(null);
          }}
        />
      )}
    </div>
  );
};
