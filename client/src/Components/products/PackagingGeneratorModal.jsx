import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Sparkles,
  X,
  Download,
  RefreshCw,
  Check,
  AlertCircle,
  Loader2,
  Image as ImageIcon,
  Gauge,
  Clock,
} from 'lucide-react';
import Button from '../common/Button';
import aiService from '../../services/aiService';
import { useToast } from '../../context/ToastContext';

const slugifyName = (value = '') =>
  String(value || 'product')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'product';

const dataUrlToUploadFile = async (dataUrl, baseName) => {
  const res = await fetch(dataUrl);
  const rawBlob = await res.blob();

  const maxBytes = 1.8 * 1024 * 1024;
  if (rawBlob.size <= maxBytes && /^image\/(png|jpeg|webp)$/i.test(rawBlob.type)) {
    const ext = rawBlob.type.includes('jpeg')
      ? 'jpg'
      : rawBlob.type.includes('webp')
        ? 'webp'
        : 'png';
    return new File([rawBlob], `${slugifyName(baseName)}-packaging.${ext}`, {
      type: rawBlob.type,
    });
  }

  // Re-encode to WEBP/JPEG via canvas so file stays comfortably below server 2MB upload limit
  const bitmapUrl = URL.createObjectURL(rawBlob);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = bitmapUrl;
    });

    const canvas = document.createElement('canvas');
    const maxDim = 1024;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const compressedBlob = await new Promise((resolve) =>
      canvas.toBlob(resolve, 'image/webp', 0.9)
    );
    const finalBlob = compressedBlob || rawBlob;
    const ext = finalBlob.type.includes('webp') ? 'webp' : 'png';
    return new File([finalBlob], `${slugifyName(baseName)}-packaging.${ext}`, {
      type: finalBlob.type || 'image/webp',
    });
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
};

export const PackagingGeneratorModal = ({
  isOpen,
  onClose,
  defaultProductName = '',
  defaultBrandName = '',
  defaultCategoryName = '',
  hasExistingImage = false,
  onApplyImage,
}) => {
  const { success, error: showError } = useToast();

  const [productName, setProductName] = useState('');
  const [brandName, setBrandName] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [packagingDetails, setPackagingDetails] = useState('');

  const [images, setImages] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [usage, setUsage] = useState(null);
  const [usageLoading, setUsageLoading] = useState(false);

  const fetchUsage = useCallback(async () => {
    setUsageLoading(true);
    try {
      const res = await aiService.getPackagingUsage();
      if (res?.success && res?.data?.usage) {
        setUsage(res.data.usage);
      }
    } catch {
      // Non-blocking: generation endpoint still enforces authoritative quotas server-side
    } finally {
      setUsageLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setProductName(defaultProductName || '');
    setBrandName(defaultBrandName || '');
    setCategoryName(defaultCategoryName || '');
    setPackagingDetails('');
    setImages([]);
    setSelectedIndex(0);
    setErrorMsg('');
    setConfirmOverwrite(false);
    fetchUsage();
  }, [isOpen, defaultProductName, defaultBrandName, defaultCategoryName, fetchUsage]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !loading && !applying) {
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, loading, applying, onClose]);

  const isShopQuotaExhausted = usage ? usage.shopRemaining <= 0 : false;
  const isGlobalNearLimit = usage ? Boolean(usage.globalNearLimit) : false;
  const isGenerationBlocked = isShopQuotaExhausted || isGlobalNearLimit;

  const resetTimeLabel = usage?.resetsAtUtc
    ? new Date(usage.resetsAtUtc).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const handleGenerate = async () => {
    const cleanName = productName.trim();
    if (!cleanName) {
      setErrorMsg('Please enter a product name before generating packaging.');
      return;
    }

    if (isGenerationBlocked) {
      return;
    }

    setLoading(true);
    setErrorMsg('');
    setConfirmOverwrite(false);

    try {
      const res = await aiService.generatePackagingImages({
        productName: cleanName,
        brandName: brandName.trim(),
        categoryName: categoryName.trim(),
        packagingDetails: packagingDetails.trim(),
      });

      if (res?.data?.usage) {
        setUsage(res.data.usage);
      } else {
        fetchUsage();
      }

      const list = (res?.data?.images || []).slice(0, 1);
      if (res?.success && list.length > 0) {
        setImages(list);
        setSelectedIndex(0);
        success('Generated AI packaging image');
      } else {
        setErrorMsg(
          res?.message || 'Could not generate packaging image. Please try again.'
        );
      }
    } catch (err) {
      const serverUsage = err?.response?.data?.data?.usage;
      if (serverUsage) {
        setUsage(serverUsage);
      } else {
        fetchUsage();
      }

      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to generate AI packaging image.';
      setErrorMsg(msg);
      showError(msg);
    } finally {
      setLoading(false);
    }
  };

  const selectedImage = images[selectedIndex] || null;

  const handleDownload = () => {
    if (!selectedImage?.dataUrl) return;
    const ext = selectedImage.mimeType?.includes('jpeg')
      ? 'jpg'
      : selectedImage.mimeType?.includes('webp')
        ? 'webp'
        : 'png';
    const link = document.createElement('a');
    link.href = selectedImage.dataUrl;
    link.download = `${slugifyName(productName || 'product')}-packaging.${ext}`;
    document.body.appendChild(link);
    link.click();
    link.parentNode.removeChild(link);
    success('Packaging image downloaded');
  };

  const commitApplyImage = async () => {
    if (!selectedImage?.dataUrl || applying) return;
    setApplying(true);
    try {
      const file = await dataUrlToUploadFile(
        selectedImage.dataUrl,
        productName || 'product'
      );
      onApplyImage?.(file);
      setConfirmOverwrite(false);
      onClose?.();
      success('AI packaging image added to product upload field');
    } catch {
      showError('Failed to prepare image for upload.');
    } finally {
      setApplying(false);
    }
  };

  const handleUseClick = () => {
    if (!selectedImage || applying) return;
    if (hasExistingImage) {
      setConfirmOverwrite(true);
    } else {
      commitApplyImage();
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-xs sm:p-5"
      onClick={() => {
        if (!loading && !applying) onClose?.();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Generate Product Packaging with AI"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-orange-100 bg-white shadow-2xl dark:border-[#303030] dark:bg-[#1E1E1E]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-orange-100 bg-orange-50/60 px-5 py-4 dark:border-[#303030] dark:bg-[#222222]">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-500 text-white shadow-xs">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold text-slate-900 dark:text-[#F5F5F5]">
                AI Product Packaging Studio
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#B0B0B0]">
                Generate studio 1:1 product mockups with consistent off-white lighting
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loading || applying}
            onClick={onClose}
            aria-label="Close AI image generator"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-orange-100 hover:text-slate-700 disabled:opacity-40 dark:hover:bg-[#2D2D2D] dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
          {/* Shop Daily Quota Banner */}
          <div className="rounded-xl border border-orange-100 bg-orange-50/40 px-4 py-3 dark:border-[#303030] dark:bg-[#252525]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-[#F5F5F5]">
                <Gauge className="h-4 w-4 text-orange-500" />
                <span>
                  {usageLoading && !usage
                    ? 'Checking daily AI image quota...'
                    : usage
                      ? `Daily Shop Quota: ${usage.shopUsed} / ${usage.shopLimit} images used (${usage.shopRemaining} remaining)`
                      : 'Daily Shop Quota: Fair shared allowance active'}
                </span>
              </div>
              {usage && (
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-[#B0B0B0]">
                  <Clock className="h-3.5 w-3.5 text-orange-400" />
                  <span>
                    Resets 00:00 UTC{resetTimeLabel ? ` (${resetTimeLabel})` : ''}
                  </span>
                </div>
              )}
            </div>

            {usage && (
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-orange-100 dark:bg-[#333333]">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isShopQuotaExhausted
                      ? 'bg-rose-500'
                      : usage.shopRemaining <= 2
                        ? 'bg-amber-500'
                        : 'bg-orange-500'
                  }`}
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round((usage.shopUsed / Math.max(1, usage.shopLimit)) * 100)
                    )}%`,
                  }}
                />
              </div>
            )}
          </div>

          {isGenerationBlocked && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {isGlobalNearLimit
                  ? 'Shared daily AI image generation capacity is nearly exhausted for today. Usage automatically resets at 00:00 UTC — please upload a product image directly or try again after reset.'
                  : `Your shop has reached today's daily limit of ${usage?.shopLimit || 10} AI packaging images. Quota resets at 00:00 UTC — you can still upload product images manually.`}
              </span>
            </div>
          )}

          {/* Prompt Inputs */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-[#D4D4D4]">
                Product Name *
              </label>
              <input
                type="text"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                disabled={loading}
                placeholder="e.g. Tulsi Tea"
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-orange-400"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-[#D4D4D4]">
                Category
              </label>
              <input
                type="text"
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                disabled={loading}
                placeholder="e.g. Tea / Beverages"
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-orange-400"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-[#D4D4D4]">
              Packaging Details (Optional)
            </label>
            <input
              type="text"
              value={packagingDetails}
              onChange={(e) => setPackagingDetails(e.target.value)}
              disabled={loading}
              placeholder="e.g. 250g green kraft pouch with gold accent seal and herbal leaf emblem"
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-orange-400"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] text-slate-500 dark:text-[#B0B0B0]">
              Consistent 1:1 square format • Light beige (#F5EFE6) seamless background • 1 image per request
            </p>

            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleGenerate}
              loading={loading}
              disabled={isGenerationBlocked}
              icon={images.length > 0 ? RefreshCw : Sparkles}
            >
              {loading
                ? 'Generating Packaging...'
                : images.length > 0
                  ? 'Regenerate'
                  : 'Generate Image'}
            </Button>
          </div>

          {/* Error Banner */}
          {errorMsg && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Single Image Preview */}
          {loading ? (
            <div className="mx-auto flex aspect-square w-full max-w-[300px] animate-pulse flex-col items-center justify-center rounded-2xl border border-orange-100 bg-orange-50/50 dark:border-[#303030] dark:bg-[#262626]">
              <Loader2 className="h-7 w-7 animate-spin text-orange-500" />
              <span className="mt-2 text-xs font-medium text-slate-500 dark:text-[#B0B0B0]">
                Generating packaging design...
              </span>
            </div>
          ) : selectedImage ? (
            <div className="space-y-2.5 text-center">
              <p className="text-xs font-semibold text-slate-700 dark:text-[#D4D4D4]">
                Generated Packaging Preview
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedIndex(0);
                  setConfirmOverwrite(false);
                }}
                className="group relative mx-auto block aspect-square w-full max-w-[300px] overflow-hidden rounded-2xl border border-orange-500 bg-[#F7F4EE] ring-2 ring-orange-400 transition dark:bg-[#262626]"
              >
                <img
                  src={selectedImage.dataUrl}
                  alt={`${productName} packaging mockup`}
                  className="h-full w-full object-contain object-center"
                />
                <span className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-orange-500 text-white shadow-sm">
                  <Check className="h-3.5 w-3.5" />
                </span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-orange-200 bg-orange-50/30 px-4 py-10 text-center dark:border-[#383838] dark:bg-[#242424]">
              <ImageIcon className="mb-2 h-8 w-8 text-orange-400" />
              <p className="text-sm font-semibold text-slate-700 dark:text-[#E5E5E5]">
                Ready to design product packaging
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-[#B0B0B0]">
                Click &ldquo;Generate Image&rdquo; to create a realistic retail packaging mockup for{' '}
                <span className="font-semibold">{productName || 'your product'}</span>.
              </p>
            </div>
          )}

          {/* Replace Existing Image Confirmation */}
          {confirmOverwrite && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
              <span className="font-medium">
                This product already has an image. Replace it with the selected AI image?
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => setConfirmOverwrite(false)}
                  disabled={applying}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="xs"
                  onClick={commitApplyImage}
                  loading={applying}
                >
                  Replace Image
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 px-5 py-3.5 dark:border-[#303030] dark:bg-[#222222]">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDownload}
            disabled={!selectedImage || loading}
            icon={Download}
          >
            Download
          </Button>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClose}
              disabled={loading || applying}
            >
              Close
            </Button>

            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleUseClick}
              disabled={!selectedImage || loading}
              loading={applying}
              icon={Check}
            >
              Use Selected Image
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default PackagingGeneratorModal;
