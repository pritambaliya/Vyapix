import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Search, Package, Check, ScanBarcode, X, Plus, Flame, Clock, Layers } from 'lucide-react';
import { TableSkeleton } from '../common/Skeleton';
import BarcodeScanner from '../products/BarcodeScanner';
import productService from '../../services/productService';
import billingService from '../../services/billingService';
import { formatCurrency } from '../../utils/formatters';
import { useDebounce } from '../../hooks/useDebounce';
import { useToast } from '../../context/ToastContext';
import { useKeyboardShortcut } from '../../hooks/useKeyboardShortcut';
import {
  getId,
  getProductName,
  getCategoryName,
  getMainProductName,
} from '../../utils/productHelpers';

const ProductCardImage = ({ imageUrl, productName, totalInCart }) => (
  <div className="relative mb-2 flex h-28 w-full shrink-0 items-center justify-center overflow-hidden rounded-lg border border-orange-100/80 bg-[#F7F4EE] dark:border-[#363636] dark:bg-[#262626] sm:h-32">
    {imageUrl ? (
      <img
        src={imageUrl}
        alt={productName}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-contain object-center"
      />
    ) : (
      <Package className="h-9 w-9 text-orange-300 dark:text-orange-400/50" />
    )}

    {totalInCart > 0 && (
      <span className="absolute right-1.5 top-1.5 inline-flex h-5 min-w-5 items-center justify-center gap-0.5 rounded bg-orange-600 px-1.5 tabular-nums text-[11px] font-semibold text-white">
        <Check className="h-3 w-3" />
        {totalInCart}
      </span>
    )}
  </div>
);

export const ProductSelector = ({
  onAddToCart,
  onProductsLoaded,
  cartItems = [],
  isOwner = false,
  refreshTrigger = 0,
  activeZone = 'products',
  onActivateZone,
  isAnyModalOpen = false,
}) => {
  const { success, warning } = useToast();

  const [search, setSearch] = useState('');
  const [quickFilter, setQuickFilter] = useState('all');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [selectedMainProductId, setSelectedMainProductId] = useState('');

  const [products, setProducts] = useState([]);
  const [frequentIds, setFrequentIds] = useState([]);
  const [loading, setLoading] = useState(false);

  const [scannerOpen, setScannerOpen] = useState(false);
  const [selectedProductIndex, setSelectedProductIndex] = useState(0);

  const searchInputRef = useRef(null);
  const gridRef = useRef(null);
  const cardRefs = useRef({});
  const selectedProductIdRef = useRef(null);
  const variantKeyTimerRef = useRef(null);
  const hidBufferRef = useRef({ value: '', lastKeyTime: 0 });
  const lastScanRef = useRef({ code: '', time: 0 });
  const inFlightScanRef = useRef(null);
  const debouncedSearch = useDebounce(search, 250);

  useEffect(() => {
    searchInputRef.current?.focus();
  }, []);

  useKeyboardShortcut('F2', () => {
    onActivateZone?.('products');
    searchInputRef.current?.focus();
    searchInputRef.current?.select();
  });

  useEffect(() => {
    let cancelled = false;

    const fetchProducts = async () => {
      setLoading(true);
      try {
        const params = {
          search: debouncedSearch.trim() || undefined,
        };

        const res = isOwner
          ? await productService.getOwnerProducts(params)
          : await productService.getBillingProducts(params);

        if (cancelled) return;
        const prods = res.products || res.data?.products || [];
        setProducts(prods);

        if (!debouncedSearch.trim()) {
          onProductsLoaded?.(prods);
        }
      } catch {
        if (!cancelled) setProducts([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchProducts();
    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, isOwner, refreshTrigger, onProductsLoaded]);

  useEffect(() => {
    let cancelled = false;

    const fetchFrequent = async () => {
      try {
        const res = isOwner
          ? await billingService.getOwnerBills({ limit: 40 })
          : await billingService.getBillingBills({ limit: 40 });
        if (cancelled) return;

        const bills = res.data?.bills || res.bills || [];
        const counts = new Map();
        for (const bill of bills) {
          if (bill.status === 'refunded') continue;
          for (const item of bill.items || []) {
            const pId = String(item.productId || '');
            if (!pId) continue;
            counts.set(pId, (counts.get(pId) || 0) + Number(item.quantity || 1));
          }
        }

        const ranked = Array.from(counts.entries())
          .sort((a, b) => b[1] - a[1])
          .map(([id]) => id);
        setFrequentIds(ranked);
      } catch {
      }
    };

    fetchFrequent();
    return () => {
      cancelled = true;
    };
  }, [isOwner, refreshTrigger]);

  const categories = useMemo(() => {
    const map = new Map();
    for (const p of products) {
      const catId = String(getId(p?.categoryId) || '');
      const catName = getCategoryName(p);
      if (!catId || !catName || catName === '—') continue;
      if (!map.has(catId)) {
        map.set(catId, { id: catId, name: catName });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [products]);

  const mainProducts = useMemo(() => {
    if (!selectedCategoryId) return [];
    const map = new Map();
    for (const p of products) {
      if (String(getId(p?.categoryId)) !== selectedCategoryId) continue;
      const mainId = String(getId(p?.mainProductId) || '');
      const mainName = getMainProductName(p);
      if (!mainId || !mainName || mainName === '—') continue;
      if (!map.has(mainId)) {
        map.set(mainId, { id: mainId, name: mainName });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [products, selectedCategoryId]);

  const displayedProducts = useMemo(() => {
    let list = products;

    if (selectedCategoryId) {
      list = list.filter(
        (p) => String(getId(p?.categoryId)) === selectedCategoryId
      );
    }

    if (selectedMainProductId) {
      list = list.filter(
        (p) => String(getId(p?.mainProductId)) === selectedMainProductId
      );
    }

    if (quickFilter === 'frequent') {
      const rankMap = new Map(frequentIds.map((id, idx) => [id, idx]));
      list = list
        .filter((p) => rankMap.has(String(p._id || p.id)))
        .sort(
          (a, b) =>
            rankMap.get(String(a._id || a.id)) -
            rankMap.get(String(b._id || b.id))
        );
    } else if (quickFilter === 'recent') {
      list = [...list].sort(
        (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
      );
    }

    return list;
  }, [products, selectedCategoryId, selectedMainProductId, quickFilter, frequentIds]);

  const handleBarcodeLookup = useCallback(
    async (rawCode) => {
      const barcodeVal = String(rawCode || '').trim();
      if (!barcodeVal) return;

      const now = Date.now();
      if (
        inFlightScanRef.current === barcodeVal ||
        (lastScanRef.current.code === barcodeVal &&
          now - lastScanRef.current.time < 450)
      ) {
        return;
      }

      inFlightScanRef.current = barcodeVal;
      lastScanRef.current = { code: barcodeVal, time: now };

      try {
        const res = await productService.getProductByBarcode(barcodeVal);

        if (res.success && (res.product || res.data?.product)) {
          const prod = res.product || res.data.product;
          const matchedVariant = res.matchedVariant || res.data?.matchedVariant;

          if (prod.isActive === false) {
            warning(`Product "${getProductName(prod)}" is inactive.`);
            return;
          }

          if (matchedVariant && prod.sellingType === 'VARIANT') {
            if (matchedVariant.isActive === false) {
              warning(`Variant "${matchedVariant.variantName}" is inactive.`);
              return;
            }
            const vStock = Number(matchedVariant.stock ?? 0);
            if (vStock <= 0) {
              warning(
                `${getProductName(prod)} – ${matchedVariant.variantName} is out of stock.`
              );
              return;
            }
            const productName = `${getProductName(prod)} – ${matchedVariant.variantName}`;
            onAddToCart({
              ...matchedVariant,
              _id: prod._id,
              productId: prod._id,
              variantId: matchedVariant._id,
              variantName: matchedVariant.variantName,
              name: productName,
              category: getCategoryName(prod),
              unit: matchedVariant.unit || 'pcs',
              sellingPrice: Number(matchedVariant.sellingPrice),
              gstRate: Number(matchedVariant.gstRate ?? prod.gstRate ?? 0),
              stock: vStock,
            });
            success(`Added ${productName}`);
          } else {
            const pStock = Number(prod.stock ?? 0);
            if (pStock <= 0) {
              warning(`${getProductName(prod)} is out of stock.`);
              return;
            }
            const productName = getProductName(prod);
            onAddToCart({
              ...prod,
              productId: prod._id,
              name: productName,
              category: getCategoryName(prod),
            });
            success(`Added ${productName}`);
          }

          setSearch('');
        } else {
          warning(`No product found for barcode: ${barcodeVal}`);
        }
      } catch {
        warning(`No product found for barcode: ${barcodeVal}`);
      } finally {
        if (inFlightScanRef.current === barcodeVal) {
          inFlightScanRef.current = null;
        }
      }
    },
    [onAddToCart, success, warning]
  );

  const handleAddVariantDirect = useCallback(
    (prod, variant) => {
      const vStock = Number(variant.stock) || 0;
      if (variant.isActive === false) {
        warning(`Variant "${variant.variantName}" is inactive.`);
        return;
      }
      if (vStock <= 0) {
        warning(
          `${getProductName(prod)} – ${variant.variantName} is out of stock.`
        );
        return;
      }

      const prodId = prod._id || prod.id;
      const baseName = getProductName(prod);

      onAddToCart({
        ...variant,
        _id: prodId,
        productId: prodId,
        variantId: variant._id,
        variantName: variant.variantName,
        name: `${baseName} – ${variant.variantName}`,
        category: getCategoryName(prod),
        unit: variant.unit || 'pcs',
        sellingPrice: Number(variant.sellingPrice),
        gstRate: Number(variant.gstRate ?? prod.gstRate ?? 0),
        stock: vStock,
      });
    },
    [onAddToCart, warning]
  );

  const handleAddProductOrPrompt = useCallback(
    (prod) => {
      if (!prod) return;
      const activeVars = (prod.variants || []).filter(
        (v) => v.isActive !== false
      );
      if (prod.sellingType === 'VARIANT' && activeVars.length > 0) {
        if (activeVars.length === 1) {
          handleAddVariantDirect(prod, activeVars[0]);
        } else {
          warning('Press 1–9 to select a variant for this product.');
        }
        return;
      }

      const prodId = prod._id || prod.id;
      const stock = Number(prod.stock) || 0;
      if (stock <= 0) {
        warning(`${getProductName(prod)} is currently out of stock.`);
        return;
      }

      onAddToCart({
        ...prod,
        productId: prodId,
        name: getProductName(prod),
        category: getCategoryName(prod),
      });
    },
    [handleAddVariantDirect, onAddToCart, warning]
  );

  useEffect(() => {
    if (displayedProducts.length === 0) {
      setSelectedProductIndex(0);
      selectedProductIdRef.current = null;
      return;
    }

    const prevId = selectedProductIdRef.current;
    if (prevId) {
      const idx = displayedProducts.findIndex(
        (p) => String(p._id || p.id) === String(prevId)
      );
      if (idx !== -1) {
        setSelectedProductIndex(idx);
        return;
      }
    }

    setSelectedProductIndex((prev) =>
      Math.min(Math.max(0, prev), displayedProducts.length - 1)
    );
  }, [displayedProducts]);

  useEffect(() => {
    const current = displayedProducts[selectedProductIndex];
    selectedProductIdRef.current = current
      ? String(current._id || current.id)
      : null;
  }, [displayedProducts, selectedProductIndex]);

  const scrollSelectedIntoView = useCallback((idx) => {
    const prod = displayedProducts[idx];
    if (!prod) return;
    const id = String(prod._id || prod.id);
    cardRefs.current[id]?.scrollIntoView({
      block: 'nearest',
      behavior: 'smooth',
    });
  }, [displayedProducts]);

  const getGridColumnCount = useCallback(() => {
    if (!gridRef.current || typeof window === 'undefined') return 1;
    const cols = window
      .getComputedStyle(gridRef.current)
      .gridTemplateColumns.split(' ')
      .filter(Boolean).length;
    return Math.max(1, cols || 1);
  }, []);

  useEffect(() => {
    const cancelPendingVariantKey = () => {
      if (variantKeyTimerRef.current) {
        clearTimeout(variantKeyTimerRef.current);
        variantKeyTimerRef.current = null;
      }
    };

    const handleGlobalKeyDown = (event) => {
      if (scannerOpen || isAnyModalOpen) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (document.querySelector('[role="dialog"]')) return;

      const activeEl = document.activeElement;
      const tag = activeEl?.tagName?.toLowerCase();
      const isInputFocused =
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        activeEl?.isContentEditable;

      if (isInputFocused) {
        return;
      }

      const now = Date.now();

      if (event.key === 'Enter' || event.key === 'Tab') {
        const buffered = hidBufferRef.current.value.trim();
        const age = now - hidBufferRef.current.lastKeyTime;
        hidBufferRef.current = { value: '', lastKeyTime: 0 };

        if (buffered.length >= 3 && age <= 150) {
          cancelPendingVariantKey();
          event.preventDefault();
          handleBarcodeLookup(buffered);
          return;
        }
      } else if (event.key && event.key.length === 1) {
        const isRapid = now - hidBufferRef.current.lastKeyTime <= 80;
        if (isRapid) {
          cancelPendingVariantKey();
          hidBufferRef.current = {
            value: hidBufferRef.current.value + event.key,
            lastKeyTime: now,
          };
          return;
        }
        hidBufferRef.current = { value: event.key, lastKeyTime: now };
      }

      if (activeZone !== 'products' || displayedProducts.length === 0) {
        return;
      }

      const len = displayedProducts.length;
      const cols = getGridColumnCount();

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        setSelectedProductIndex((prev) => {
          const next = Math.min(len - 1, prev + 1);
          scrollSelectedIntoView(next);
          return next;
        });
        return;
      }

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setSelectedProductIndex((prev) => {
          const next = Math.max(0, prev - 1);
          scrollSelectedIntoView(next);
          return next;
        });
        return;
      }

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setSelectedProductIndex((prev) => {
          const next = Math.min(len - 1, prev + cols);
          scrollSelectedIntoView(next);
          return next;
        });
        return;
      }

      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setSelectedProductIndex((prev) => {
          const next = Math.max(0, prev - cols);
          scrollSelectedIntoView(next);
          return next;
        });
        return;
      }

      if (event.key === 'Enter') {
        event.preventDefault();
        handleAddProductOrPrompt(displayedProducts[selectedProductIndex]);
        return;
      }

      if (/^[1-9]$/.test(event.key)) {
        const selectedProd = displayedProducts[selectedProductIndex];
        const activeVars = (selectedProd?.variants || []).filter(
          (v) => v.isActive !== false
        );
        if (
          selectedProd?.sellingType === 'VARIANT' &&
          activeVars.length > 0
        ) {
          const digit = Number(event.key);
          const targetVariant = activeVars[digit - 1];
          if (targetVariant) {
            event.preventDefault();
            cancelPendingVariantKey();
            variantKeyTimerRef.current = setTimeout(() => {
              variantKeyTimerRef.current = null;
              handleAddVariantDirect(selectedProd, targetVariant);
            }, 90);
          }
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => {
      cancelPendingVariantKey();
      window.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, [
    scannerOpen,
    isAnyModalOpen,
    activeZone,
    displayedProducts,
    selectedProductIndex,
    getGridColumnCount,
    scrollSelectedIntoView,
    handleBarcodeLookup,
    handleAddProductOrPrompt,
    handleAddVariantDirect,
  ]);

  const handleBarcodeSubmit = async (e) => {
    e.preventDefault();
    const query = search.trim();

    if (!query) {
      if (displayedProducts.length > 0) {
        onActivateZone?.('products');
        handleAddProductOrPrompt(displayedProducts[selectedProductIndex]);
      }
      return;
    }

    const hasExactBarcodeMatch = products.some((p) => {
      if (p.sellingType === 'LOOSE') {
        return String(p.barcode || '').trim() === query;
      }
      return (p.variants || []).some(
        (v) => v.isActive !== false && String(v.barcode || '').trim() === query
      );
    });

    if (hasExactBarcodeMatch || /^\d{4,}$/.test(query)) {
      await handleBarcodeLookup(query);
      return;
    }

    try {
      const res = await productService.getProductByBarcode(query);
      if (res.success && (res.product || res.data?.product)) {
        await handleBarcodeLookup(query);
        return;
      }
    } catch {
    }

    if (displayedProducts.length > 0) {
      onActivateZone?.('products');
      handleAddProductOrPrompt(displayedProducts[selectedProductIndex]);
      searchInputRef.current?.blur();
    } else {
      warning(`No product found for "${query}"`);
    }
  };

  const handleSelectCategory = (catId) => {
    const next = catId === selectedCategoryId ? '' : catId;
    setSelectedCategoryId(next);
    setSelectedMainProductId('');
  };

  return (
    <div className="flex h-full min-h-0 flex-col space-y-3">
      <form
        onSubmit={handleBarcodeSubmit}
        className="flex shrink-0 flex-wrap items-center gap-2"
      >
        <div className="relative min-w-[200px] flex-1">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-orange-500">
            <Search className="h-4 w-4" />
          </div>

          <input
            ref={searchInputRef}
            type="text"
            value={search}
            onFocus={() => onActivateZone?.('products')}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                if (search) {
                  setSearch('');
                } else {
                  searchInputRef.current?.blur();
                }
              }
            }}
            placeholder="Search product, SKU, or scan barcode (USB / Bluetooth / F2)..."
            aria-label="Search products or scan barcode"
            className="h-10 w-full rounded-md border border-slate-300 bg-white pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-500 transition-colors focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20 dark:border-[#383838] dark:bg-[#242424] dark:text-[#f5f5f5] dark:placeholder:text-[#9ca3af]"
          />

          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                searchInputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-500 hover:text-slate-900 dark:text-[#9ca3af] dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setScannerOpen(true)}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:border-orange-500 hover:bg-orange-50 hover:text-orange-700 sm:text-[13px] dark:border-[#383838] dark:bg-[#242424] dark:text-[#e5e5e5] dark:hover:border-orange-500/60 dark:hover:bg-orange-500/15 dark:hover:text-orange-400"
        >
          <ScanBarcode className="h-4 w-4 text-orange-600 dark:text-orange-400" />
          <span className="hidden sm:inline">Scan Barcode</span>
        </button>
      </form>

      <div className="shrink-0 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: 'All Items', icon: Layers },
            { id: 'frequent', label: 'Frequently Sold', icon: Flame },
            { id: 'recent', label: 'Recently Added', icon: Clock },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = quickFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setQuickFilter(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-orange-600 bg-orange-600 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:border-orange-400 hover:text-orange-700 dark:border-[#383838] dark:bg-[#242424] dark:text-[#d4d4d4]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {categories.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => {
                setSelectedCategoryId('');
                setSelectedMainProductId('');
              }}
              className={`whitespace-nowrap rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                selectedCategoryId === ''
                  ? 'border-slate-800 bg-slate-800 text-white dark:border-[#f5f5f5] dark:bg-[#f5f5f5] dark:text-slate-900'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-orange-400 hover:bg-orange-50 dark:border-[#383838] dark:bg-[#242424] dark:text-[#d4d4d4]'
              }`}
            >
              All Categories
            </button>

            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleSelectCategory(cat.id)}
                className={`whitespace-nowrap rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  selectedCategoryId === cat.id
                    ? 'border-orange-600 bg-orange-600 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:border-orange-400 hover:bg-orange-50 dark:border-[#383838] dark:bg-[#242424] dark:text-[#d4d4d4]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}

        {selectedCategoryId && mainProducts.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto rounded-md border border-slate-200 bg-slate-50 p-1 dark:border-[#303030] dark:bg-[#242424]">
            <button
              type="button"
              onClick={() => {
                setSelectedMainProductId('');
              }}
              className={`whitespace-nowrap rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                selectedMainProductId === ''
                  ? 'bg-white text-orange-700 shadow-xs dark:bg-[#181818] dark:text-orange-400'
                  : 'text-slate-600 hover:text-orange-700 dark:text-[#b0b0b0]'
              }`}
            >
              All in Category
            </button>

            {mainProducts.map((mp) => (
              <button
                key={mp.id}
                type="button"
                onClick={() => {
                  setSelectedMainProductId(
                    mp.id === selectedMainProductId ? '' : mp.id
                  );
                }}
                className={`whitespace-nowrap rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                  selectedMainProductId === mp.id
                    ? 'bg-orange-600 text-white'
                    : 'text-slate-700 hover:bg-white hover:text-orange-700 dark:text-[#d4d4d4] dark:hover:bg-[#181818]'
                }`}
              >
                {mp.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        {loading ? (
          <TableSkeleton rows={6} cols={3} />
        ) : displayedProducts.length === 0 ? (
          <div className="flex h-full min-h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-orange-200 bg-white/70 p-6 text-center">
            <Package className="mb-3 h-10 w-10 text-orange-300" />
            <p className="text-sm font-semibold text-slate-700">
              No matching products found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {quickFilter === 'frequent'
                ? 'No sales recorded yet to rank frequently sold items.'
                : 'Try another search term, category, or clear filters.'}
            </p>
          </div>
        ) : (
          <div
            ref={gridRef}
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3"
          >
            {displayedProducts.map((prod, prodIdx) => {
              const productId = prod._id || prod.id;
              const isKeyboardSelected = prodIdx === selectedProductIndex;
              const productName = getProductName(prod);
              const mainName = getMainProductName(prod);
              const imageUrl =
                prod.brandProductId?.image || prod.mainProductId?.image || '';

              const activeVariants = (prod.variants || []).filter(
                (v) => v.isActive !== false
              );
              const isVariantProduct =
                prod.sellingType === 'VARIANT' && activeVariants.length > 0;

              const totalStock = isVariantProduct
                ? activeVariants.reduce(
                    (sum, v) => sum + (Number(v.stock) || 0),
                    0
                  )
                : Number(prod.stock) || 0;

              const totalInCart = cartItems.reduce(
                (sum, item) =>
                  String(item.productId || item._id) === String(productId)
                    ? sum + (Number(item.quantity) || 0)
                    : sum,
                0
              );

              const isOutOfStock = totalStock <= 0;

              if (isVariantProduct) {
                return (
                  <div
                    key={productId}
                    ref={(el) => {
                      cardRefs.current[String(productId)] = el;
                    }}
                    onClick={() => {
                      onActivateZone?.('products');
                      setSelectedProductIndex(prodIdx);
                    }}
                    className={`flex h-full flex-col justify-between rounded-lg border bg-white p-2.5 transition-colors dark:bg-[#222222] ${
                      isKeyboardSelected && activeZone === 'products'
                        ? 'border-orange-500 ring-2 ring-orange-500/40'
                        : isOutOfStock
                          ? 'border-slate-200 opacity-70 dark:border-[#303030]'
                          : totalInCart > 0
                            ? 'border-orange-500 ring-1 ring-orange-400/50'
                            : 'border-slate-200 hover:border-orange-400 dark:border-[#303030]'
                    }`}
                  >
                    <div>
                      <ProductCardImage
                        imageUrl={imageUrl}
                        productName={productName}
                        totalInCart={totalInCart}
                      />

                      <h4 className="line-clamp-2 text-xs font-bold leading-snug text-slate-900 sm:text-sm">
                        {productName}
                      </h4>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        {mainName !== '—' ? mainName : getCategoryName(prod)}
                      </p>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1.5 border-t border-orange-50 pt-2">
                      {activeVariants.map((variant, vIdx) => {
                        const vStock = Number(variant.stock) || 0;
                        const vOut = vStock <= 0;
                        const vInCart = cartItems.find(
                          (item) =>
                            String(item.productId || item._id) ===
                              String(productId) &&
                            String(item.variantId || '') === String(variant._id)
                        );

                        return (
                          <button
                            key={variant._id}
                            type="button"
                            disabled={vOut}
                            onClick={(e) => {
                              e.stopPropagation();
                              onActivateZone?.('products');
                              setSelectedProductIndex(prodIdx);
                              handleAddVariantDirect(prod, variant);
                            }}
                            title={
                              vOut
                                ? `${variant.variantName} — Out of stock`
                                : `Add ${variant.variantName} (${vStock} ${variant.unit || 'pcs'} left)`
                            }
                            className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 tabular-nums text-[11px] transition-colors ${
                              vOut
                                ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 line-through dark:border-[#303030] dark:bg-[#1a1a1a]'
                                : vInCart
                                  ? 'border-orange-600 bg-orange-600 text-white hover:bg-orange-700'
                                  : 'border-slate-300 bg-slate-50 text-slate-800 hover:border-orange-400 hover:bg-orange-50 dark:border-[#383838] dark:bg-[#2a2a2a] dark:text-[#f5f5f5]'
                            }`}
                          >
                            {vIdx < 9 && (
                              <span
                                className={`inline-flex h-4 min-w-4 items-center justify-center rounded px-1 text-[10px] font-semibold ${
                                  vInCart
                                    ? 'bg-orange-700 text-white'
                                    : vOut
                                      ? 'bg-slate-200 text-slate-400 dark:bg-[#333333]'
                                      : 'bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-300'
                                }`}
                              >
                                {vIdx + 1}
                              </span>
                            )}
                            <span className="font-semibold">
                              {variant.variantName}
                            </span>
                            <span
                              className={`font-semibold ${
                                vInCart
                                  ? 'text-white'
                                  : vOut
                                    ? 'text-slate-400'
                                    : 'text-orange-700 dark:text-orange-400'
                              }`}
                            >
                              {formatCurrency(variant.sellingPrice)}
                            </span>
                            <span
                              className={`text-[10px] ${
                                vInCart
                                  ? 'text-orange-100'
                                  : vOut
                                    ? 'text-rose-500 no-underline'
                                    : 'text-slate-500 dark:text-[#9ca3af]'
                              }`}
                            >
                              {vOut ? 'Out' : `(${vStock})`}
                            </span>
                            {vInCart && (
                              <span className="ml-0.5 rounded bg-white px-1 text-[10px] font-bold text-orange-700">
                                {vInCart.quantity}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              }

              const handleLooseAdd = () => {
                if (isOutOfStock) return;
                onAddToCart({
                  ...prod,
                  productId,
                  name: productName,
                  category: getCategoryName(prod),
                });
              };

              return (
                <div
                  key={productId}
                  ref={(el) => {
                    cardRefs.current[String(productId)] = el;
                  }}
                  onClick={() => {
                    onActivateZone?.('products');
                    setSelectedProductIndex(prodIdx);
                    handleLooseAdd();
                  }}
                  role="button"
                  tabIndex={isOutOfStock ? -1 : 0}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && !isOutOfStock) {
                      e.preventDefault();
                      handleLooseAdd();
                    }
                  }}
                  className={`flex h-full cursor-pointer flex-col justify-between rounded-lg border bg-white p-2.5 transition-colors dark:bg-[#222222] ${
                    isKeyboardSelected && activeZone === 'products'
                      ? 'border-orange-500 ring-2 ring-orange-500/40'
                      : isOutOfStock
                        ? 'cursor-not-allowed border-slate-200 opacity-60 dark:border-[#303030]'
                        : totalInCart > 0
                          ? 'border-orange-500 ring-1 ring-orange-400/50'
                          : 'border-slate-200 hover:border-orange-400 dark:border-[#303030]'
                  }`}
                >
                  <div>
                    <ProductCardImage
                      imageUrl={imageUrl}
                      productName={productName}
                      totalInCart={totalInCart}
                    />

                    <h4 className="line-clamp-2 text-xs font-semibold leading-snug text-slate-900 sm:text-sm dark:text-[#f5f5f5]">
                      {productName}
                    </h4>
                    <p className="mt-0.5 truncate text-[11px] text-slate-600 dark:text-[#9ca3af]">
                      {mainName !== '—' ? mainName : getCategoryName(prod)}
                    </p>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-[#303030]">
                    <div className="min-w-0 tabular-nums">
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-[#f5f5f5]">
                        {formatCurrency(prod.sellingPrice)}
                      </p>
                      <p
                        className={`text-[11px] font-medium ${
                          isOutOfStock ? 'text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-[#b0b0b0]'
                        }`}
                      >
                        {isOutOfStock
                          ? 'Out of stock'
                          : `${totalStock} ${prod.unit || 'pcs'} left`}
                      </p>
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold ${
                        isOutOfStock
                          ? 'bg-slate-100 text-slate-400 dark:bg-[#2a2a2a]'
                          : 'bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-400'
                      }`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {scannerOpen && (
        <BarcodeScanner
          isOpen={scannerOpen}
          onClose={() => setScannerOpen(false)}
          onScan={(code) => {
            setScannerOpen(false);
            handleBarcodeLookup(code);
          }}
        />
      )}
    </div>
  );
};

export default ProductSelector;
