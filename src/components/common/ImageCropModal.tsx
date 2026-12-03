import React, { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, Check, X, Move } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface ImageCropModalProps {
  isOpen: boolean;
  imageSrc: string;
  aspectRatio?: number; // width / height, e.g. 512/800 = 0.64 for book covers
  aspectLabel?: string;
  outputWidth?: number;
  outputHeight?: number;
  onApplyCrop: (croppedBase64: string) => void;
  onCancel: () => void;
}

function canvasToCroppedDataUrl(canvas: HTMLCanvasElement): Promise<string> {
  return new Promise((resolve, reject) => {
    const fallbackToDataUrl = () => {
      try {
        const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
        if (!dataUrl || !dataUrl.startsWith('data:image/') || dataUrl === 'data:,') {
          reject(new Error('Generated cropped image data URL is empty.'));
          return;
        }
        resolve(dataUrl);
      } catch (err) {
        reject(err);
      }
    };

    if (typeof canvas.toBlob !== 'function') {
      fallbackToDataUrl();
      return;
    }

    try {
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size === 0) {
            fallbackToDataUrl();
            return;
          }
          const reader = new FileReader();
          reader.onload = () => {
            const result = typeof reader.result === 'string' ? reader.result : '';
            if (!result || !result.startsWith('data:image/')) {
              fallbackToDataUrl();
              return;
            }
            resolve(result);
          };
          reader.onerror = () => fallbackToDataUrl();
          reader.readAsDataURL(blob);
        },
        'image/jpeg',
        0.92
      );
    } catch {
      fallbackToDataUrl();
    }
  });
}

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  isOpen,
  imageSrc,
  aspectRatio = 512 / 800,
  aspectLabel = '512×800 px Book Cover',
  outputWidth = 512,
  outputHeight = 800,
  onApplyCrop,
  onCancel,
}) => {
  const { language, t } = useApp();
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [loadedImage, setLoadedImage] = useState<{
    src: string;
    width: number;
    height: number;
  } | null>(null);
  const [corsBlobSrc, setCorsBlobSrc] = useState<{
    originalSrc: string;
    blobUrl: string;
  } | null>(null);
  const [cropError, setCropError] = useState<string | null>(null);
  const [isApplying, setIsApplying] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const imgRef = useRef<HTMLImageElement | null>(null);
  const corsAttemptedSrcRef = useRef<string | null>(null);

  // Choose preview frame dimensions that preserve exact aspectRatio and fit comfortably in modal
  const previewBoxHeight = aspectRatio < 1 ? 350 : 260;
  const previewBoxWidth = Math.round(previewBoxHeight * aspectRatio);

  const effectiveSrc =
    corsBlobSrc && corsBlobSrc.originalSrc === imageSrc ? corsBlobSrc.blobUrl : imageSrc;

  // Scope loaded dimensions directly to the active effectiveSrc so async/sync onLoad
  // can never be wiped out by a post-commit effect resetting naturalSize to null.
  const naturalSize =
    loadedImage &&
    loadedImage.src === effectiveSrc &&
    loadedImage.width > 0 &&
    loadedImage.height > 0
      ? { width: loadedImage.width, height: loadedImage.height }
      : null;

  const syncDimensionsFromImg = useCallback(
    (img: HTMLImageElement | null, expectedSrc: string) => {
      if (!img || !img.complete || img.naturalWidth <= 0 || img.naturalHeight <= 0) {
        return false;
      }
      setCropError(null);
      setLoadedImage((prev) => {
        if (
          prev &&
          prev.src === expectedSrc &&
          prev.width === img.naturalWidth &&
          prev.height === img.naturalHeight
        ) {
          return prev;
        }
        return {
          src: expectedSrc,
          width: img.naturalWidth,
          height: img.naturalHeight,
        };
      });
      return true;
    },
    []
  );

  // Clean up temporary ObjectURL created for remote CORS re-cropping
  useEffect(() => {
    const activeBlobUrl = corsBlobSrc?.blobUrl;
    return () => {
      if (activeBlobUrl) {
        URL.revokeObjectURL(activeBlobUrl);
      }
    };
  }, [corsBlobSrc]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setCropError(null);
    setIsApplying(false);
    corsAttemptedSrcRef.current = null;
    syncDimensionsFromImg(imgRef.current, effectiveSrc);
  }, [isOpen, imageSrc, effectiveSrc, syncDimensionsFromImg]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  // Compute cover-fit base dimensions inside the preview frame so any image fills cleanly at 100% zoom
  const getBaseDisplaySize = (dims: { width: number; height: number } | null) => {
    if (!dims || dims.width === 0 || dims.height === 0) {
      return { width: previewBoxWidth, height: previewBoxHeight };
    }
    const imgAspect = dims.width / dims.height;
    if (imgAspect > aspectRatio) {
      const height = previewBoxHeight;
      return { width: height * imgAspect, height };
    }
    const width = previewBoxWidth;
    return { width, height: width / imgAspect };
  };

  const baseSize = getBaseDisplaySize(naturalSize);

  const handleImgRef = (node: HTMLImageElement | null) => {
    imgRef.current = node;
    if (node && isOpen) {
      syncDimensionsFromImg(node, effectiveSrc);
    }
  };

  const handleImgError = async () => {
    const isRemoteHttp = /^https?:\/\//i.test(imageSrc);
    if (isRemoteHttp && corsAttemptedSrcRef.current !== imageSrc) {
      corsAttemptedSrcRef.current = imageSrc;
      try {
        const response = await fetch(imageSrc, { mode: 'cors', cache: 'reload' });
        if (response.ok) {
          const blob = await response.blob();
          if (blob.size > 0) {
            const blobUrl = URL.createObjectURL(blob);
            setCorsBlobSrc({ originalSrc: imageSrc, blobUrl });
            setCropError(null);
            return;
          }
        }
      } catch {
        // fall through to cropError below
      }
    }

    setLoadedImage(null);
    setCropError(
      language === 'id'
        ? 'Gagal memuat gambar untuk dipotong.'
        : 'Failed to load image for cropping.'
    );
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX - offset.x,
      y: e.clientY - offset.y,
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setOffset({
      x: e.clientX - dragStartRef.current.x,
      y: e.clientY - dragStartRef.current.y,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      setIsDragging(true);
      dragStartRef.current = {
        x: e.touches[0].clientX - offset.x,
        y: e.touches[0].clientY - offset.y,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging || e.touches.length !== 1) return;
    setOffset({
      x: e.touches[0].clientX - dragStartRef.current.x,
      y: e.touches[0].clientY - dragStartRef.current.y,
    });
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
  };

  const domImgReady = Boolean(
    imgRef.current &&
      imgRef.current.complete &&
      imgRef.current.naturalWidth > 0 &&
      imgRef.current.naturalHeight > 0
  );
  const canApplyCrop = Boolean((naturalSize || domImgReady) && !cropError && !isApplying);

  const handleApply = async () => {
    const img = imgRef.current;
    if (!img || !img.complete || img.naturalWidth <= 0 || img.naturalHeight <= 0 || isApplying) {
      return;
    }

    const activeDims = naturalSize || {
      width: img.naturalWidth,
      height: img.naturalHeight,
    };
    const effectiveBaseSize = getBaseDisplaySize(activeDims);

    const targetWidth = outputWidth || 512;
    const targetHeight = outputHeight || Math.round(targetWidth / aspectRatio);

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scaleX = targetWidth / previewBoxWidth;
    const scaleY = targetHeight / previewBoxHeight;

    const renderedWidth = effectiveBaseSize.width * zoom * scaleX;
    const renderedHeight = effectiveBaseSize.height * zoom * scaleY;

    const drawX = offset.x * scaleX + (targetWidth - renderedWidth) / 2;
    const drawY = offset.y * scaleY + (targetHeight - renderedHeight) / 2;

    ctx.fillStyle = '#171717';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, drawX, drawY, renderedWidth, renderedHeight);

    setIsApplying(true);
    try {
      const croppedBase64 = await canvasToCroppedDataUrl(canvas);
      onApplyCrop(croppedBase64);
    } catch {
      setCropError(
        language === 'id'
          ? 'Gambar tidak dapat dipotong karena pembatasan lintas-origin. Pilih file baru dari perangkat Anda.'
          : 'This image cannot be re-cropped due to cross-origin restrictions. Please select a file from your device.'
      );
    } finally {
      setIsApplying(false);
    }
  };

  const useCorsAttribute =
    effectiveSrc.startsWith('http://') || effectiveSrc.startsWith('https://');

  return (
    <div
      onClick={onCancel}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[92vh] max-h-[92dvh] bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl overflow-y-auto flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-labelledby="crop-modal-title"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100 dark:border-neutral-800 shrink-0">
          <div>
            <h3 id="crop-modal-title" className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              {language === 'id' ? 'Potong & Atur Posisi Gambar' : 'Crop & Position Image'}
            </h3>
            <p className="text-xs text-neutral-500">
              {language === 'id'
                ? `Format: ${aspectLabel} (${outputWidth}×${outputHeight} px). Geser untuk mengatur posisi, gunakan penggeser untuk memperbesar.`
                : `Format: ${aspectLabel} (${outputWidth}×${outputHeight} px). Drag to reposition, use slider to zoom.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-neutral-600 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors shrink-0"
            aria-label={t('common.close')}
          >
            <X className="w-4 h-4" />
            <span>{t('common.close')}</span>
          </button>
        </div>

        {/* Crop Viewport */}
        <div className="p-6 flex flex-col items-center bg-neutral-950 select-none overflow-hidden shrink-0">
          <div
            className="relative overflow-hidden border-2 border-amber-500/80 rounded-md shadow-2xl cursor-grab active:cursor-grabbing bg-neutral-900 flex items-center justify-center touch-none max-w-full"
            style={{
              width: `${previewBoxWidth}px`,
              height: `${previewBoxHeight}px`,
              touchAction: 'none',
            }}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            {/* Guide overlay */}
            <div className="absolute inset-0 z-10 grid grid-cols-3 grid-rows-3 pointer-events-none opacity-20 border border-white/20">
              <div className="border-r border-b border-white" />
              <div className="border-r border-b border-white" />
              <div className="border-b border-white" />
              <div className="border-r border-b border-white" />
              <div className="border-r border-b border-white" />
              <div className="border-b border-white" />
              <div className="border-r border-white" />
              <div className="border-r border-white" />
              <div />
            </div>

            <img
              ref={handleImgRef}
              src={effectiveSrc}
              alt="Crop preview"
              crossOrigin={useCorsAttribute ? 'anonymous' : undefined}
              referrerPolicy="strict-origin-when-cross-origin"
              onLoad={(e) => {
                syncDimensionsFromImg(e.currentTarget, effectiveSrc);
              }}
              onError={handleImgError}
              className="max-w-none pointer-events-none transition-transform duration-75"
              style={{
                width: `${baseSize.width}px`,
                height: `${baseSize.height}px`,
                transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
              }}
              draggable={false}
            />
          </div>

          <div className="flex items-center gap-2 text-white/50 text-[11px] mt-3">
            <Move className="w-3.5 h-3.5" />
            <span>
              {language === 'id'
                ? `Geser di dalam bingkai untuk mengatur posisi · Hasil ekspor ${outputWidth}×${outputHeight} px`
                : `Drag inside frame to pan · Exports at ${outputWidth}×${outputHeight} px`}
            </span>
          </div>
        </div>

        {/* Controls Toolbar */}
        <div className="p-5 border-t border-neutral-100 dark:border-neutral-800 space-y-4 shrink-0">
          <div className="flex items-center gap-3">
            <ZoomOut className="w-4 h-4 text-neutral-400 shrink-0" />
            <input
              type="range"
              min="1"
              max="3"
              step="0.05"
              value={zoom}
              onChange={(e) => setZoom(parseFloat(e.target.value))}
              className="w-full accent-amber-600 cursor-pointer"
            />
            <ZoomIn className="w-4 h-4 text-neutral-400 shrink-0" />
            <span className="font-mono text-xs tabular-nums text-neutral-500 w-12 text-right">
              {Math.round(zoom * 100)}%
            </span>
          </div>

          {cropError && (
            <p className="text-xs text-rose-600 dark:text-rose-400">{cropError}</p>
          )}

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => { setZoom(1); setOffset({ x: 0, y: 0 }); }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{language === 'id' ? 'Atur Ulang' : 'Reset'}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={handleApply}
                disabled={!canApplyCrop}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-lg hover:bg-neutral-800 shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{language === 'id' ? 'Terapkan Potongan' : 'Apply Crop'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
