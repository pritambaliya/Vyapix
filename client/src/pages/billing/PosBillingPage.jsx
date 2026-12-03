import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  ShoppingCart,
  Receipt,
  RotateCcw,
  CheckCircle2,
  Banknote,
  QrCode,
  CreditCard,
  Layers,
  X,
  Check,
  Monitor,
  Keyboard,
} from 'lucide-react';

import ProductSelector from '../../Components/billing/ProductSelector';
import CartItem from '../../Components/billing/CartItem';
import CheckoutModal from '../../Components/billing/CheckoutModal';
import InvoiceReceiptModal from '../../Components/billing/InvoiceReceiptModal';
import KeyboardShortcutsModal from '../../Components/billing/KeyboardShortcutsModal';
import Button from '../../Components/common/Button';
import ConfirmModal from '../../Components/common/ConfirmModal';

import { calculateCartTotals } from '../../utils/calculations';
import { formatCurrency } from '../../utils/formatters';
import { useKeyboardShortcut } from '../../hooks/useKeyboardShortcut';
import billingService from '../../services/billingService';
import accountService from '../../services/accountService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useFullscreen } from '../../context/FullscreenContext';
import SEO from '../../Components/common/SEO';

const QUICK_PAYMENT_METHODS = [
  { id: 'cash', label: 'Cash', icon: Banknote },
  { id: 'upi', label: 'UPI', icon: QrCode },
  { id: 'card', label: 'Card', icon: CreditCard },
  { id: 'mixed', label: 'Mixed', icon: Layers },
];

const getCartStorageKey = ({ user, shop, role }) => {
  const userId = user?._id || user?.id;
  if (!userId) return null;
  const shopId = shop?._id || shop?.id || user?.shopId || 'default';
  const actorScope = role === 'cashier' ? `counter_${userId}` : `owner_${userId}`;
  return `vyapix_pos_cart_v1__${shopId}__${actorScope}`;
};

const getCartKey = (item) =>
  item.variantId
    ? `${item.productId || item._id}__${item.variantId}`
    : String(item.productId || item._id);

const sanitizeSavedCart = (rawCart) => {
  if (!Array.isArray(rawCart)) return [];
  return rawCart.filter(
    (item) =>
      item &&
      typeof item === 'object' &&
      (item.productId || item._id) &&
      Number.isFinite(Number(item.quantity)) &&
      Number(item.quantity) > 0 &&
      Number.isFinite(Number(item.sellingPrice))
  );
};

export const PosBillingPage = () => {
  const { isOwner, user, shop, role } = useAuth();
  const { success, error, warning } = useToast();
  const { isFullscreen } = useFullscreen();

  const storageKey = useMemo(
    () => getCartStorageKey({ user, shop, role }),
    [user, shop, role]
  );

  const [cart, setCart] = useState([]);
  const [discount, setDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [saveStatus, setSaveStatus] = useState('saved');

  const restoredKeyRef = useRef(null);
  const unavailableWarnedRef = useRef(false);

  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);

  const [createdBill, setCreatedBill] = useState(null);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);

  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [activeZone, setActiveZone] = useState('products');
  const [selectedCartIndex, setSelectedCartIndex] = useState(0);
  const cartSectionRef = useRef(null);

  const [counters, setCounters] = useState([]);
  const [selectedCounterId, setSelectedCounterId] = useState(() => {
    const sId = shop?._id || shop?.id || 'default';
    try {
      return localStorage.getItem(`vyapix_pos_counter__${sId}`) || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    if (!isOwner) return;
    let cancelled = false;
    const loadCounters = async () => {
      try {
        const res = await accountService.getBillingAccounts();
        if (!cancelled && res.success && Array.isArray(res.data?.accounts)) {
          const active = res.data.accounts.filter((a) => a.status === 'active');
          setCounters(active);
          if (
            selectedCounterId &&
            !active.some((a) => String(a._id) === String(selectedCounterId))
          ) {
            setSelectedCounterId('');
          }
        }
      } catch {
      }
    };
    loadCounters();
    return () => {
      cancelled = true;
    };
  }, [isOwner, selectedCounterId]);

  const handleCounterSelect = (nextId) => {
    setSelectedCounterId(nextId);
    const sId = shop?._id || shop?.id || 'default';
    try {
      if (nextId) {
        localStorage.setItem(`vyapix_pos_counter__${sId}`, nextId);
      } else {
        localStorage.removeItem(`vyapix_pos_counter__${sId}`);
      }
    } catch {
    }
  };

  useEffect(() => {
    if (!storageKey) return;
    if (restoredKeyRef.current === storageKey) return;

    restoredKeyRef.current = storageKey;
    unavailableWarnedRef.current = false;

    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;

      const parsed = JSON.parse(raw);
      const validItems = sanitizeSavedCart(parsed?.cart);
      const savedDiscount = Number(parsed?.discount || 0);
      const savedPayment = ['cash', 'upi', 'card', 'mixed'].includes(
        parsed?.paymentMethod
      )
        ? parsed.paymentMethod
        : 'cash';

      if (validItems.length > 0) {
        setCart(validItems);
      }
      if (Number.isFinite(savedDiscount) && savedDiscount >= 0) {
        setDiscount(savedDiscount);
      }
      setPaymentMethod(savedPayment);
      setSaveStatus('saved');
    } catch {
      localStorage.removeItem(storageKey);
    }
  }, [storageKey]);

  useEffect(() => {
    if (!storageKey || restoredKeyRef.current !== storageKey) return;

    setSaveStatus('saving');
    const timer = setTimeout(() => {
      try {
        if (cart.length === 0 && discount === 0) {
          localStorage.removeItem(storageKey);
        } else {
          localStorage.setItem(
            storageKey,
            JSON.stringify({
              cart,
              discount,
              paymentMethod,
              updatedAt: Date.now(),
            })
          );
        }
      } catch {
      }
      setSaveStatus('saved');
    }, 150);

    return () => clearTimeout(timer);
  }, [storageKey, cart, discount, paymentMethod]);

  const handleProductsLoaded = useCallback(
    (liveProducts) => {
      if (!Array.isArray(liveProducts)) return;

      setCart((prevCart) => {
        if (prevCart.length === 0) return prevCart;

        let changed = false;
        let foundUnavailable = false;
        let stockClamped = false;

        const nextCart = prevCart.map((item) => {
          const pId = String(item.productId || item._id);
          const matchedProduct = liveProducts.find(
            (p) => String(p._id || p.id) === pId
          );

          if (!matchedProduct || matchedProduct.isActive === false) {
            foundUnavailable = true;
            if (!item.unavailable) changed = true;
            return { ...item, unavailable: true };
          }

          if (item.variantId) {
            const activeVariants = (matchedProduct.variants || []).filter(
              (v) => v.isActive !== false
            );
            const matchedVariant = activeVariants.find(
              (v) => String(v._id) === String(item.variantId)
            );

            if (!matchedVariant) {
              foundUnavailable = true;
              if (!item.unavailable) changed = true;
              return { ...item, unavailable: true };
            }

            const liveStock = Number(matchedVariant.stock ?? 0);
            const livePrice = Number(matchedVariant.sellingPrice);
            const liveGst = Number(
              matchedVariant.gstRate ?? matchedProduct.gstRate ?? 0
            );
            const nextQty =
              liveStock > 0 && item.quantity > liveStock
                ? liveStock
                : item.quantity;

            if (liveStock > 0 && item.quantity > liveStock) {
              stockClamped = true;
            }
            if (liveStock <= 0) {
              foundUnavailable = true;
            }

            if (
              item.unavailable ||
              item.stock !== liveStock ||
              item.sellingPrice !== livePrice ||
              item.gstRate !== liveGst ||
              item.quantity !== nextQty
            ) {
              changed = true;
            }

            return {
              ...item,
              unavailable: false,
              stock: liveStock,
              sellingPrice: livePrice,
              gstRate: liveGst,
              unit: matchedVariant.unit || item.unit || 'pcs',
              variantName: matchedVariant.variantName,
              quantity: nextQty,
            };
          }

          const liveStock = Number(matchedProduct.stock ?? 0);
          const livePrice = Number(matchedProduct.sellingPrice);
          const liveGst = Number(matchedProduct.gstRate ?? 0);
          const nextQty =
            liveStock > 0 && item.quantity > liveStock
              ? liveStock
              : item.quantity;

          if (liveStock > 0 && item.quantity > liveStock) {
            stockClamped = true;
          }
          if (liveStock <= 0) {
            foundUnavailable = true;
          }

          if (
            item.unavailable ||
            item.stock !== liveStock ||
            item.sellingPrice !== livePrice ||
            item.gstRate !== liveGst ||
            item.quantity !== nextQty
          ) {
            changed = true;
          }

          return {
            ...item,
            unavailable: false,
            stock: liveStock,
            sellingPrice: livePrice,
            gstRate: liveGst,
            unit: matchedProduct.unit || item.unit || 'pcs',
            quantity: nextQty,
          };
        });

        if ((foundUnavailable || stockClamped) && !unavailableWarnedRef.current) {
          unavailableWarnedRef.current = true;
          warning(
            foundUnavailable
              ? 'Some saved cart items are out of stock or inactive. Please review your cart.'
              : 'Cart quantities were adjusted to match current available stock.'
          );
        }

        return changed ? nextCart : prevCart;
      });
    },
    [warning]
  );

  const totals = useMemo(
    () => calculateCartTotals(cart, discount),
    [cart, discount]
  );

  const hasUnavailableItems = useMemo(
    () =>
      cart.some(
        (item) =>
          item.unavailable || (item.stock != null && Number(item.stock) <= 0)
      ),
    [cart]
  );

  useEffect(() => {
    if (cart.length === 0) {
      setSelectedCartIndex(0);
      if (activeZone === 'cart') {
        setActiveZone('products');
      }
    } else {
      setSelectedCartIndex((prev) =>
        Math.min(Math.max(0, prev), cart.length - 1)
      );
    }
  }, [cart.length, activeZone]);

  const isAnyModalOpen =
    isCheckoutOpen || isReceiptOpen || clearConfirmOpen || isShortcutsOpen;

  const openCheckout = useCallback(() => {
    if (
      cart.length > 0 &&
      !hasUnavailableItems &&
      !isCheckoutOpen &&
      !isReceiptOpen &&
      !clearConfirmOpen &&
      !isShortcutsOpen
    ) {
      setIsCheckoutOpen(true);
    }
  }, [
    cart.length,
    hasUnavailableItems,
    isCheckoutOpen,
    isReceiptOpen,
    clearConfirmOpen,
    isShortcutsOpen,
  ]);

  const focusCartZone = useCallback(() => {
    if (isAnyModalOpen) return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setActiveZone('cart');
    setSelectedCartIndex(0);
    cartSectionRef.current?.scrollIntoView({ block: 'nearest' });
  }, [isAnyModalOpen]);

  useKeyboardShortcut('F4', focusCartZone);
  useKeyboardShortcut('F8', openCheckout);

  useKeyboardShortcut('Escape', () => {
    if (isShortcutsOpen) {
      setIsShortcutsOpen(false);
    } else if (isCheckoutOpen) {
      setIsCheckoutOpen(false);
    } else if (isReceiptOpen) {
      setIsReceiptOpen(false);
    } else if (clearConfirmOpen) {
      setClearConfirmOpen(false);
    } else if (mobileCartOpen) {
      setMobileCartOpen(false);
    }
  });

  useEffect(() => {
    const handleCartKeyDown = (event) => {
      if (activeZone !== 'cart' || isAnyModalOpen || cart.length === 0) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (document.querySelector('[role="dialog"]')) return;

      const activeEl = document.activeElement;
      const tag = activeEl?.tagName?.toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        activeEl?.isContentEditable
      ) {
        return;
      }

      const currentItem = cart[selectedCartIndex];
      if (!currentItem) return;
      const itemKey = getCartKey(currentItem);
      const maxStock =
        currentItem.stock != null ? Number(currentItem.stock) : null;

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setSelectedCartIndex((prev) => Math.min(cart.length - 1, prev + 1));
        return;
      }

      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setSelectedCartIndex((prev) => Math.max(0, prev - 1));
        return;
      }

      if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        if (currentItem.unavailable || (maxStock !== null && maxStock <= 0)) {
          return;
        }
        if (maxStock !== null && currentItem.quantity >= maxStock) {
          warning(
            `Cannot exceed available stock (${maxStock} ${currentItem.unit || 'pcs'})`
          );
          return;
        }
        handleUpdateQuantity(itemKey, currentItem.quantity + 1);
        return;
      }

      if (event.key === '-' || event.key === '_' || event.key === 'Backspace') {
        event.preventDefault();
        if (currentItem.quantity > 1) {
          handleUpdateQuantity(itemKey, currentItem.quantity - 1);
        } else {
          handleRemoveFromCart(itemKey);
        }
        return;
      }

      if (event.key === 'Delete') {
        event.preventDefault();
        handleRemoveFromCart(itemKey);
      }
    };

    window.addEventListener('keydown', handleCartKeyDown);
    return () => window.removeEventListener('keydown', handleCartKeyDown);
  }, [activeZone, isAnyModalOpen, cart, selectedCartIndex, warning]);

  const handleAddToCart = (product) => {
    const productId = product._id || product.id;
    const variantId = product.variantId || null;
    const cartKey = getCartKey({ productId, variantId });
    const availableStock = Number(product.stock) || 0;

    if (availableStock <= 0) {
      warning(`${product.name} is currently out of stock`);
      return;
    }

    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) => getCartKey(item) === cartKey
      );

      if (existingIndex > -1) {
        const existing = prev[existingIndex];

        if (existing.quantity >= availableStock) {
          warning(`Cannot add more than available stock (${availableStock})`);
          return prev;
        }

        const updated = [...prev];
        updated[existingIndex] = {
          ...existing,
          unavailable: false,
          stock: availableStock,
          quantity: existing.quantity + 1,
        };
        return updated;
      }

      return [
        ...prev,
        {
          cartKey,
          productId,
          variantId,
          variantName: product.variantName || null,
          name: product.name,
          sku: product.sku,
          barcode: product.barcode,
          unit: product.unit || 'pcs',
          sellingPrice: Number(product.sellingPrice),
          gstRate: Number(product.gstRate || 0),
          stock: availableStock,
          quantity: 1,
          unavailable: false,
        },
      ];
    });
  };

  const handleUpdateQuantity = (cartKey, newQuantity) => {
    const numericQty = Number(newQuantity);
    if (!Number.isFinite(numericQty) || numericQty <= 0) return;

    setCart((prev) =>
      prev.map((item) => {
        if (getCartKey(item) !== String(cartKey)) return item;
        const maxStock = item.stock != null ? Number(item.stock) : null;
        const safeQty =
          maxStock !== null && numericQty > maxStock ? maxStock : numericQty;
        return { ...item, quantity: safeQty };
      })
    );
  };

  const handleRemoveFromCart = (cartKey) => {
    setCart((prev) =>
      prev.filter((item) => getCartKey(item) !== String(cartKey))
    );
  };

  const handleClearCart = () => {
    setCart([]);
    setDiscount(0);
    setClearConfirmOpen(false);
    setMobileCartOpen(false);
    if (storageKey) {
      localStorage.removeItem(storageKey);
    }
  };

  const handleConfirmCheckout = async (checkoutPayload) => {
    if (cart.length === 0 || checkoutLoading) {
      if (cart.length === 0) {
        error('Cart is empty. Please add items before checking out.');
      }
      return;
    }

    if (hasUnavailableItems) {
      error('Please remove unavailable or out-of-stock items before billing.');
      return;
    }

    setCheckoutLoading(true);

    try {
      const payload = {
        items: cart.map((item) => ({
          productId: item.productId || item._id,
          variantId: item.variantId || undefined,
          quantity: Number(item.quantity),
          name: item.name,
        })),
        paymentMethod: checkoutPayload.paymentMethod || paymentMethod,
        discount: Number(checkoutPayload.discount || 0),
        customerName: checkoutPayload.customerName,
        customerPhone: checkoutPayload.customerPhone,
        notes: checkoutPayload.notes,
        ...(isOwner && selectedCounterId
          ? { billingAccountId: selectedCounterId }
          : {}),
      };

      const res = await billingService.createBill(payload);

      if (res.success && res.data?.bill) {
        success(`Invoice ${res.data.bill.invoiceNumber} generated!`);

        setCreatedBill(res.data.bill);
        setIsCheckoutOpen(false);
        setMobileCartOpen(false);
        setIsReceiptOpen(true);

        setCart([]);
        setDiscount(0);
        if (storageKey) {
          localStorage.removeItem(storageKey);
        }
        setRefreshTrigger((n) => n + 1);
      }
    } catch (err) {
      error(
        err?.response?.data?.message ||
        err?.message ||
        'Failed to generate bill. Please check item stock.'
      );
    } finally {
      setCheckoutLoading(false);
    }
  };

  const cartPanelContent = (
    <>
      <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-[#303030] dark:bg-[#242424]">
        <div className="flex items-center gap-2">
          <Receipt className="h-4 w-4 text-orange-600 dark:text-orange-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-900 dark:text-[#f5f5f5]">
            Billing Cart
          </h2>
          {cart.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30">
              <Check className="h-2.5 w-2.5" />
              {saveStatus === 'saving' ? 'Saving...' : 'Saved'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded bg-orange-100 px-2 py-0.5 tabular-nums text-xs font-semibold text-orange-700 dark:bg-orange-500/20 dark:text-orange-300">
            {totals.totalItems} {totals.totalItems === 1 ? 'Item' : 'Items'}
          </span>
          {mobileCartOpen && (
            <button
              type="button"
              onClick={() => setMobileCartOpen(false)}
              className="rounded-md p-1 text-slate-500 hover:bg-slate-200 lg:hidden dark:text-[#9ca3af] dark:hover:bg-[#333333]"
              aria-label="Close cart drawer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
        {cart.length === 0 ? (
          <div className="flex h-full min-h-[220px] flex-col items-center justify-center px-5 py-8 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-lg border border-orange-200 bg-orange-50 dark:border-orange-500/25 dark:bg-orange-500/10">
              <ShoppingCart className="h-5 w-5 text-orange-600 dark:text-orange-400" />
            </div>
            <p className="text-sm font-semibold text-slate-900 dark:text-[#f5f5f5]">
              Cart is empty
            </p>
            <p className="mt-1 max-w-xs text-xs leading-5 text-slate-600 dark:text-[#b0b0b0]">
              Click any product or variant to add items to the current bill.
            </p>
          </div>
        ) : (
          cart.map((item, idx) => (
            <CartItem
              key={getCartKey(item)}
              item={item}
              isSelected={activeZone === 'cart' && idx === selectedCartIndex}
              onSelect={() => {
                setActiveZone('cart');
                setSelectedCartIndex(idx);
              }}
              onUpdateQuantity={handleUpdateQuantity}
              onRemove={handleRemoveFromCart}
              onStockWarning={warning}
            />
          ))
        )}
      </div>

      <div className="shrink-0 space-y-3 border-t border-slate-200 bg-slate-50/70 p-4 dark:border-[#303030] dark:bg-[#222222]">
        <div className="space-y-1.5 text-xs tabular-nums text-slate-600 dark:text-[#b0b0b0]">
          <div className="flex items-center justify-between gap-3">
            <span>Subtotal</span>
            <span className="font-semibold text-slate-900 dark:text-[#f5f5f5]">
              {formatCurrency(totals.subtotal)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span>GST</span>
            <span className="font-semibold text-slate-900 dark:text-[#f5f5f5]">
              +{formatCurrency(totals.gstTotal)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span>Bill Discount (₹)</span>
            <input
              type="number"
              min="0"
              step="any"
              value={discount || ''}
              placeholder="0"
              onChange={(e) => {
                const val = Number(e.target.value);
                setDiscount(Number.isFinite(val) && val >= 0 ? val : 0);
              }}
              aria-label="Bill discount"
              className="h-7 w-20 rounded border border-slate-300 bg-white px-2 text-right text-xs font-semibold text-slate-900 outline-none focus:border-orange-500 dark:border-[#383838] dark:bg-[#1e1e1e] dark:text-[#f5f5f5]"
            />
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5 pt-1">
          {QUICK_PAYMENT_METHODS.map((pm) => {
            const Icon = pm.icon;
            const active = paymentMethod === pm.id;
            return (
              <button
                key={pm.id}
                type="button"
                onClick={() => setPaymentMethod(pm.id)}
                className={`flex flex-col items-center gap-1 rounded-md border py-1.5 text-[11px] font-semibold transition-colors ${active
                    ? 'border-orange-600 bg-orange-600 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:border-orange-400 hover:text-orange-700 dark:border-[#383838] dark:bg-[#242424] dark:text-[#d4d4d4]'
                  }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{pm.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-3 dark:border-[#303030]">
          <div className="min-w-0 tabular-nums">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-[#b0b0b0]">
              Grand Total
            </p>
            <p className="mt-0.5 truncate text-xl font-bold text-slate-900 dark:text-[#f5f5f5]">
              {formatCurrency(totals.grandTotal)}
            </p>
          </div>

          <Button
            variant="primary"
            size="md"
            disabled={
              cart.length === 0 || hasUnavailableItems || checkoutLoading
            }
            onClick={() => setIsCheckoutOpen(true)}
            icon={CheckCircle2}
          >
            Proceed to Payment
          </Button>
        </div>
      </div>
    </>
  );

  return (
    <div
      className={`flex min-h-[540px] flex-col gap-3 overflow-x-hidden pb-20 text-slate-900 lg:pb-0 dark:text-[#f5f5f5] ${isFullscreen ? 'lg:h-[calc(100dvh-1.5rem)]' : 'lg:h-[calc(100dvh-5.5rem)]'
        }`}
    >
      <SEO
        title="Point of Sale | Vyapix"
        description="Fast supermarket-style POS billing with one-click variant selection and persistent cart autosave."
        path="/billing"
        noIndex={true}
      />

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2.5 dark:border-[#303030] dark:bg-[#1e1e1e]">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
            <ShoppingCart className="h-4 w-4" />
          </div>

          <div className="min-w-0">
            <h1 className="text-sm font-semibold text-slate-900 sm:text-base dark:text-[#f5f5f5]">
              Point of Sale
            </h1>
            <p className="text-[11px] text-slate-600 dark:text-[#b0b0b0]">
              Operator:{' '}
              <span className="font-semibold text-slate-900 dark:text-[#f5f5f5]">
                {user?.employeeName || user?.name || 'Cashier'}
              </span>
              <span className="hidden sm:inline"> • F2 Search • F4 Cart • F8 Pay</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="xs"
            onClick={() => setIsShortcutsOpen(true)}
            icon={Keyboard}
            className="shrink-0"
          >
            <span className="hidden sm:inline">Shortcuts</span>
          </Button>

          {isOwner && (
            <label className="flex items-center gap-1.5 rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs dark:border-[#383838] dark:bg-[#242424]">
              <Monitor className="h-3.5 w-3.5 shrink-0 text-orange-600 dark:text-orange-400" />
              <span className="hidden font-medium text-slate-600 sm:inline dark:text-[#b0b0b0]">
                Counter:
              </span>
              <select
                value={selectedCounterId}
                onChange={(e) => handleCounterSelect(e.target.value)}
                aria-label="Select billing counter"
                className="bg-transparent font-semibold text-slate-900 outline-none dark:text-[#f5f5f5]"
              >
                <option value="">Owner Desk</option>
                {counters.map((acc) => (
                  <option key={acc._id} value={acc._id}>
                    {acc.name}
                    {acc.employeeName ? ` (${acc.employeeName})` : ''}
                  </option>
                ))}
              </select>
            </label>
          )}

          {cart.length > 0 && (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => setClearConfirmOpen(true)}
              icon={RotateCcw}
              className="shrink-0 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            >
              Clear Cart
            </Button>
          )}
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,68%)_minmax(0,32%)]">
        <section className="flex min-h-[420px] flex-col overflow-hidden rounded-lg border border-slate-200 bg-white p-3 dark:border-[#303030] dark:bg-[#1e1e1e]">
          <ProductSelector
            onAddToCart={handleAddToCart}
            onProductsLoaded={handleProductsLoaded}
            cartItems={cart}
            isOwner={isOwner}
            refreshTrigger={refreshTrigger}
            activeZone={activeZone}
            onActivateZone={setActiveZone}
            isAnyModalOpen={isAnyModalOpen}
          />
        </section>

        <section
          ref={cartSectionRef}
          onClick={() => setActiveZone('cart')}
          className={`hidden min-h-0 flex-col overflow-hidden rounded-lg border bg-white transition-colors lg:flex dark:bg-[#1e1e1e] ${activeZone === 'cart'
              ? 'border-orange-500 ring-1 ring-orange-500/30'
              : 'border-slate-200 dark:border-[#303030]'
            }`}
        >
          {cartPanelContent}
        </section>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3 shadow-lg lg:hidden dark:border-[#303030] dark:bg-[#181818]">
        <div className="tabular-nums">
          <p className="text-[11px] font-medium text-slate-600 dark:text-[#b0b0b0]">
            {totals.totalItems} {totals.totalItems === 1 ? 'item' : 'items'}
          </p>
          <p className="text-base font-bold text-slate-900 dark:text-[#f5f5f5]">
            {formatCurrency(totals.grandTotal)}
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => setMobileCartOpen(true)}
          icon={ShoppingCart}
        >
          View Cart
        </Button>
      </div>

      {mobileCartOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileCartOpen(false)}
        >
          <div
            className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {cartPanelContent}
          </div>
        </div>
      )}

      <CheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        totals={totals}
        discount={discount}
        setDiscount={setDiscount}
        initialPaymentMethod={paymentMethod}
        onConfirmCheckout={handleConfirmCheckout}
        loading={checkoutLoading}
      />

      <InvoiceReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        bill={createdBill}
        isOwner={isOwner}
        onNewSale={() => {
          setIsReceiptOpen(false);
          setCreatedBill(null);
        }}
      />

      <ConfirmModal
        isOpen={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        onConfirm={handleClearCart}
        title="Clear Current Cart"
        message="Are you sure you want to remove all items from the active sale?"
        confirmText="Clear Cart"
        variant="warning"
      />

      <KeyboardShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />
    </div>
  );
};

export default PosBillingPage;
