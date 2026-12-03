import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Minus,
  PauseCircle,
  Plus,
  Printer,
  ScanBarcode,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import {
  CartItem,
  PRODUCT_CATEGORIES,
  Product,
  ProductCategory,
  Transaction,
} from '../types/pos';
import { formatIDR } from '../utils/format';

interface CashierViewProps {
  products: Product[];
  cart: CartItem[];
  ppnEnabled: boolean;
  onTogglePpn: (enabled: boolean) => void;
  cartSummary: {
    subtotal: number;
    totalDiscount: number;
    netAfterDiscount: number;
    taxAmount: number;
    grandTotal: number;
    totalItems: number;
  };
  heldCount: number;
  lastTransaction: Transaction | null;
  onAddToCart: (productId: string) => boolean;
  onAddByBarcode: (barcode: string) => {
    matched: boolean;
    added: boolean;
    product?: Product;
  };
  onUpdateQty: (productId: string, qty: number) => void;
  onUpdateDiscount: (productId: string, discount: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  onOpenHoldPrompt: () => void;
  onOpenHeldCarts: () => void;
  onOpenCheckout: () => void;
  onReprintLastReceipt: () => void;
  shouldFocusSearchTrigger: number;
}

export function CashierView({
  products,
  cart,
  ppnEnabled,
  onTogglePpn,
  cartSummary,
  heldCount,
  lastTransaction,
  onAddToCart,
  onAddByBarcode,
  onUpdateQty,
  onUpdateDiscount,
  onRemoveItem,
  onClearCart,
  onOpenHoldPrompt,
  onOpenHeldCarts,
  onOpenCheckout,
  onReprintLastReceipt,
  shouldFocusSearchTrigger,
}: CashierViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'Semua' | ProductCategory>(
    'Semua'
  );
  const [lastScannedId, setLastScannedId] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const pickerInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isPickerOpen) {
      searchInputRef.current?.focus();
    }
  }, [shouldFocusSearchTrigger, isPickerOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F1') {
        e.preventDefault();
        setIsPickerOpen(false);
        setTimeout(() => {
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        }, 10);
      } else if (e.key === 'F3') {
        e.preventDefault();
        setIsPickerOpen((prev) => !prev);
      } else if (e.key === 'Escape' && isPickerOpen) {
        e.preventDefault();
        setIsPickerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPickerOpen]);

  useEffect(() => {
    if (isPickerOpen) {
      setTimeout(() => pickerInputRef.current?.focus(), 30);
    }
  }, [isPickerOpen]);

  const quickSearchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter(
        (p) =>
          p.barcode.toLowerCase().includes(q) ||
          (p.itemCode?.toLowerCase().includes(q) ?? false) ||
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [products, searchQuery]);

  const pickerFilteredProducts = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat =
        selectedCategory === 'Semua' || p.category === selectedCategory;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        p.barcode.toLowerCase().includes(q) ||
        (p.itemCode?.toLowerCase().includes(q) ?? false) ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, pickerQuery, selectedCategory]);

  const cartQtyMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cart) {
      map.set(item.productId, item.qty);
    }
    return map;
  }, [cart]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;

    // 1. Exact barcode match immediately adds 1 unit and clears input
    const exactResult = onAddByBarcode(trimmed);
    if (exactResult.matched) {
      if (exactResult.added && exactResult.product) {
        setLastScannedId(exactResult.product.id);
        setTimeout(() => setLastScannedId(null), 500);
      }
      setSearchQuery('');
      searchInputRef.current?.focus();
      return;
    }

    // 2. If search narrows down to 1 exact product, add it immediately on Enter
    if (quickSearchMatches.length === 1) {
      const single = quickSearchMatches[0];
      const added = onAddToCart(single.id);
      if (added) {
        setLastScannedId(single.id);
        setTimeout(() => setLastScannedId(null), 500);
      }
      setSearchQuery('');
      searchInputRef.current?.focus();
      return;
    }

    // 3. If multiple matches, open the picker prefilled with the query
    if (quickSearchMatches.length > 1) {
      setPickerQuery(trimmed);
      setSelectedCategory('Semua');
      setIsPickerOpen(true);
    }
  };

  const handleQuickAddProduct = (product: Product, clearMainSearch = false) => {
    const added = onAddToCart(product.id);
    if (added) {
      setLastScannedId(product.id);
      setTimeout(() => setLastScannedId(null), 400);
    }
    if (clearMainSearch) {
      setSearchQuery('');
      searchInputRef.current?.focus();
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-3.75rem)] lg:h-screen bg-[#EFF6FF]">
      {/* Top White Search & Action Header (matches reference layout) */}
      <div className="bg-white border-b border-blue-100 px-4 sm:px-6 pt-3.5 pb-2.5 shrink-0">
        <div className="relative">
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-wrap sm:flex-nowrap items-center gap-2.5"
          >
            <div className="relative flex-1 min-w-[220px]">
              <ScanBarcode className="w-5 h-5 text-blue-700 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onFocus={() => setIsSearchFocused(true)}
                onBlur={() => setTimeout(() => setIsSearchFocused(false), 160)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Scan barcode atau ketik kode/nama barang & tekan Enter... (F1)"
                aria-label="Scan barcode atau ketik kode barang"
                className="w-full pl-11 pr-9 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 bg-white border-2 border-blue-700/80 rounded-xl focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Bersihkan pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="submit"
              className="px-5 py-2.5 bg-[#0B1E38] hover:bg-blue-950 text-white text-sm font-semibold rounded-xl flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPickerQuery(searchQuery);
                setIsPickerOpen(true);
              }}
              className="px-4 py-2.5 bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-950 text-sm font-semibold rounded-xl flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search className="w-4 h-4 text-blue-700" />
              <span>Pilih Barang</span>
            </button>
          </form>

          {/* Instant Autocomplete Dropdown for Partial Name/SKU Typing */}
          {isSearchFocused && searchQuery.trim().length > 0 && quickSearchMatches.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-white border border-blue-200 rounded-xl shadow-lg overflow-hidden max-h-72 overflow-y-auto divide-y divide-slate-100">
              {quickSearchMatches.map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleQuickAddProduct(product, true);
                    }}
                    className="w-full px-4 py-2.5 text-left hover:bg-blue-50/70 flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {product.name}
                      </div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums">
                        {product.barcode}
                        {product.itemCode ? ` · ${product.itemCode}` : ''} ·{' '}
                        {product.category} · Stok {product.stock} {product.unit}
                      </div>
                    </div>
                    <div className="text-sm font-bold text-blue-800 tabular-nums shrink-0">
                      {formatIDR(product.sellPrice)}
                    </div>
                  </button>
                ))}
            </div>
          )}
        </div>

        {/* Subtle Utility Actions Row (matches reference strip) */}
        <div className="mt-2.5 pt-1 flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 text-xs font-medium text-slate-600 px-1">
          <button
            type="button"
            onClick={onOpenHoldPrompt}
            disabled={cart.length === 0}
            className="inline-flex items-center gap-1.5 hover:text-blue-700 disabled:opacity-45 disabled:hover:text-slate-600 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <PauseCircle className="w-3.5 h-3.5 text-blue-700" />
            <span>Tahan Transaksi (F4)</span>
          </button>

          <button
            type="button"
            onClick={onOpenHeldCarts}
            className="inline-flex items-center gap-1.5 hover:text-blue-700 transition-colors cursor-pointer tabular-nums"
          >
            <Clock className="w-3.5 h-3.5 text-blue-700" />
            <span>Antrean Tertahan ({heldCount}) · F8</span>
          </button>

          <button
            type="button"
            onClick={onReprintLastReceipt}
            disabled={!lastTransaction}
            className="inline-flex items-center gap-1.5 hover:text-blue-700 disabled:opacity-45 disabled:hover:text-slate-600 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-blue-700" />
            <span>Cetak Ulang Struk</span>
          </button>
        </div>
      </div>

      {/* Current Sale Sub-header (matches reference "Current sale | 0 items") */}
      <div className="bg-white border-b border-blue-100 px-4 sm:px-6 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <ShoppingCart className="w-4 h-4 text-blue-700" />
          <span>Keranjang Aktif</span>
        </div>
        <div className="text-xs font-medium text-slate-500 tabular-nums">
          {cartSummary.totalItems} barang
          {cart.length > 0 ? ` · ${cart.length} jenis` : ''}
        </div>
      </div>

      {/* Spacious Blue-Tinted Cart Body */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
        {cart.length === 0 ? (
          <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-4">
            <div className="w-12 h-12 rounded-2xl bg-white/80 border border-blue-100 text-slate-400 flex items-center justify-center mb-3">
              <ShoppingCart className="w-6 h-6" />
            </div>
            <p className="text-base font-bold text-slate-800">
              Keranjang masih kosong
            </p>
            <p className="text-xs text-slate-500 mt-1 max-w-xs leading-relaxed">
              Scan barcode pada kolom di atas atau klik tombol Pilih Barang untuk memulai transaksi.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setIsPickerOpen(true)}
                className="px-4 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                Pilih Barang (F3)
              </button>
              {heldCount > 0 && (
                <button
                  type="button"
                  onClick={onOpenHeldCarts}
                  className="px-4 py-2 text-xs font-bold bg-white hover:bg-blue-50 text-blue-900 border border-blue-200 rounded-xl cursor-pointer"
                >
                  Lihat {heldCount} Antrean Tertahan
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-white border border-blue-100 rounded-2xl overflow-hidden">
            <div className="divide-y divide-slate-100">
              {cart.map((item) => {
                const liveProduct = products.find((p) => p.id === item.productId);
                const maxStock = liveProduct?.stock ?? item.qty;
                const lineGross = item.sellPrice * item.qty;
                const lineNet = Math.max(0, lineGross - item.discount);
                const isJustScanned = lastScannedId === item.productId;

                return (
                  <div
                    key={item.productId}
                    className={`p-3.5 sm:px-5 flex flex-col md:flex-row md:items-center justify-between gap-3 transition-colors ${
                      isJustScanned ? 'bg-blue-50/70' : 'hover:bg-slate-50/60'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-slate-900 truncate">
                        {item.name}
                      </div>
                      <div className="text-xs text-slate-500 tabular-nums mt-0.5 flex flex-wrap items-center gap-x-2">
                        <span className="font-mono text-slate-400">
                          {item.barcode}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {formatIDR(item.sellPrice)} / {item.unit}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Stok {maxStock}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between md:justify-end gap-3 sm:gap-4 shrink-0">
                      {/* Quantity Stepper */}
                      <div className="flex items-center border border-slate-200 rounded-xl bg-slate-50">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.productId, item.qty - 1)}
                          aria-label={`Kurangi jumlah ${item.name}`}
                          className="w-9 h-9 flex items-center justify-center text-slate-700 hover:bg-blue-100/70 hover:text-blue-800 rounded-l-xl cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          value={item.qty}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            if (!Number.isNaN(val)) {
                              onUpdateQty(item.productId, val);
                            }
                          }}
                          aria-label={`Jumlah ${item.name}`}
                          className="w-12 h-9 text-center text-xs font-bold text-slate-900 bg-white border-x border-slate-200 tabular-nums focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.productId, item.qty + 1)}
                          aria-label={`Tambah jumlah ${item.name}`}
                          className="w-9 h-9 flex items-center justify-center text-slate-700 hover:bg-blue-100/70 hover:text-blue-800 rounded-r-xl cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Item-level Discount */}
                      <div className="flex items-center gap-1.5">
                        <label
                          htmlFor={`disc-${item.productId}`}
                          className="text-xs font-medium text-slate-500 whitespace-nowrap"
                        >
                          Diskon Rp
                        </label>
                        <input
                          id={`disc-${item.productId}`}
                          type="number"
                          min={0}
                          max={lineGross}
                          step={500}
                          value={item.discount === 0 ? '' : item.discount}
                          placeholder="0"
                          onChange={(e) => {
                            const val = parseInt(e.target.value || '0', 10);
                            onUpdateDiscount(item.productId, val);
                          }}
                          className="w-24 h-9 px-2.5 text-right font-mono text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-xl tabular-nums focus:outline-none focus:bg-white focus:border-blue-600"
                        />
                      </div>

                      {/* Line Total */}
                      <div className="text-right min-w-[96px]">
                        <div className="text-sm font-extrabold text-slate-900 tabular-nums">
                          {formatIDR(lineNet)}
                        </div>
                        {item.discount > 0 && (
                          <div className="text-[11px] text-slate-400 line-through tabular-nums">
                            {formatIDR(lineGross)}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.productId)}
                        aria-label={`Hapus ${item.name}`}
                        className="p-2 text-slate-400 hover:text-red-600 rounded-xl hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Summary & Charge Bar (matches reference footer layout in Blue theme) */}
      <div className="bg-white border-t border-blue-100 px-4 sm:px-6 py-4 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>Subtotal</span>
          <span className="font-semibold text-slate-900 tabular-nums">
            {formatIDR(cartSummary.subtotal)}
          </span>
        </div>

        {cartSummary.totalDiscount > 0 && (
          <div className="flex items-center justify-between text-xs text-blue-700">
            <span>Total Diskon Item</span>
            <span className="font-semibold tabular-nums">
              -{formatIDR(cartSummary.totalDiscount)}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between text-xs text-slate-600">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={ppnEnabled}
              onChange={(e) => onTogglePpn(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600 cursor-pointer"
            />
            <span>Pajak PPN (11%)</span>
          </label>
          <span className="font-semibold text-slate-900 tabular-nums">
            {formatIDR(cartSummary.taxAmount)}
          </span>
        </div>

        <div className="pt-1.5 flex items-baseline justify-between">
          <span className="text-base font-bold text-slate-900">Total</span>
          <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums">
            {formatIDR(cartSummary.grandTotal)}
          </span>
        </div>

        <div className="pt-1 flex items-center gap-3">
          <button
            type="button"
            onClick={onClearCart}
            disabled={cart.length === 0}
            className="px-5 py-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-red-50 hover:border-red-200 hover:text-red-700 disabled:opacity-50 disabled:hover:bg-slate-50 disabled:hover:border-slate-200 disabled:hover:text-slate-400 disabled:cursor-not-allowed text-slate-700 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            Kosongkan
          </button>

          <button
            type="button"
            onClick={onOpenCheckout}
            disabled={cart.length === 0}
            className="flex-1 py-3.5 px-6 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 disabled:bg-blue-300 disabled:cursor-not-allowed text-white font-bold text-sm sm:text-base rounded-xl transition-colors tabular-nums cursor-pointer"
          >
            Bayar {formatIDR(cartSummary.grandTotal)} (F2)
          </button>
        </div>
      </div>

      {/* Product Catalog Picker Modal ("Pilih Barang") */}
      {isPickerOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="picker-modal-title"
        >
          <div className="bg-white border border-blue-100 rounded-2xl w-full max-w-5xl max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
              <div>
                <h2
                  id="picker-modal-title"
                  className="text-base font-bold text-slate-900"
                >
                  Pilih Barang dari Katalog
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Klik produk untuk menambahkan 1 unit ke keranjang ·{' '}
                  {cartSummary.totalItems} unit di keranjang saat ini
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsPickerOpen(false)}
                aria-label="Tutup katalog barang"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 border-b border-slate-200 bg-blue-50/40 space-y-3 shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={pickerInputRef}
                  type="text"
                  value={pickerQuery}
                  onChange={(e) => setPickerQuery(e.target.value)}
                  placeholder="Cari nama produk, barcode, atau kategori..."
                  className="w-full pl-10 pr-9 py-2.5 text-sm font-medium text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                />
                {pickerQuery && (
                  <button
                    type="button"
                    onClick={() => setPickerQuery('')}
                    aria-label="Hapus kata kunci"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {(['Semua', ...PRODUCT_CATEGORIES] as const).map((category) => {
                  const isActive = selectedCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setSelectedCategory(category)}
                      className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-blue-600 text-white'
                          : 'bg-white text-slate-700 border border-slate-200 hover:bg-blue-50'
                      }`}
                    >
                      {category}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 bg-[#EFF6FF]/60">
              {pickerFilteredProducts.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-sm font-bold text-slate-900">
                    Produk tidak ditemukan
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Coba kata kunci lain atau pilih kategori Semua.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {pickerFilteredProducts.map((product) => {
                    const isOutOfStock = product.stock <= 0;
                    const isLowStock =
                      product.stock > 0 && product.stock <= product.minStock;
                    const inCartQty = cartQtyMap.get(product.id) ?? 0;
                    const isJustScanned = lastScannedId === product.id;

                    return (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => handleQuickAddProduct(product)}
                        className={`text-left p-3.5 rounded-xl border transition-all flex flex-col justify-between min-h-[132px] cursor-pointer active:scale-[0.99] ${
                          isJustScanned
                            ? 'bg-blue-50 border-blue-600 ring-2 ring-blue-600/20'
                            : inCartQty > 0
                              ? 'bg-white border-blue-500 hover:border-blue-700'
                              : isOutOfStock
                                ? 'bg-white border-red-200 hover:border-blue-400'
                                : 'bg-white border-slate-200 hover:border-blue-400'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] text-slate-400 tabular-nums truncate">
                              {product.itemCode || product.barcode}
                            </span>
                            <span
                              className={`text-[11px] font-semibold tabular-nums shrink-0 ${
                                isOutOfStock
                                  ? 'text-red-600'
                                  : isLowStock
                                    ? 'text-amber-700'
                                    : 'text-slate-500'
                              }`}
                            >
                              {isOutOfStock
                                ? 'Habis · 0'
                                : isLowStock
                                  ? `Menipis · ${product.stock}`
                                  : `Stok ${product.stock}`}
                            </span>
                          </div>
                          <h3 className="text-sm font-semibold text-slate-900 leading-snug line-clamp-2">
                            {product.name}
                          </h3>
                        </div>

                        <div className="pt-2.5 mt-2 border-t border-slate-100 flex items-end justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-slate-900 tabular-nums">
                              {formatIDR(product.sellPrice)}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {product.category} <span aria-hidden="true">·</span>{' '}
                              {product.unit}
                            </div>
                          </div>
                          {inCartQty > 0 && (
                            <span className="text-xs font-bold text-blue-700 tabular-nums shrink-0">
                              {inCartQty} di keranjang
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-white border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
              <div className="text-xs text-slate-600 tabular-nums">
                Total Keranjang:{' '}
                <strong className="text-slate-900">
                  {formatIDR(cartSummary.grandTotal)}
                </strong>
              </div>
              <button
                type="button"
                onClick={() => setIsPickerOpen(false)}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                Selesai Memilih (Esc)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
