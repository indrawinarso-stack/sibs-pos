import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  FileSpreadsheet,
  PackagePlus,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  PRODUCT_CATEGORIES,
  PRODUCT_UNITS,
  Product,
  ProductCategory,
  StockInLog,
} from '../types/pos';
import {
  ParsedExcelRow,
  downloadImportTemplateExcel,
  exportProductsToExcel,
} from '../utils/excel';
import { formatDateTimeID, formatIDR } from '../utils/format';
import { ExcelImportModal } from './ExcelImportModal';

interface InventoryViewProps {
  products: Product[];
  stockLogs: StockInLog[];
  onAddProduct: (input: Omit<Product, 'id' | 'updatedAt'>) => Promise<boolean>;
  onUpdateProduct: (
    id: string,
    input: Omit<Product, 'id' | 'updatedAt'>
  ) => Promise<boolean>;
  onDeleteProduct: (id: string) => Promise<void> | void;
  onRestockProduct: (
    id: string,
    qtyAdded: number,
    newBuyPrice?: number,
    note?: string
  ) => Promise<boolean>;
  onImportExcel: (
    rows: ParsedExcelRow[],
    mode: 'upsert' | 'add_only'
  ) => Promise<{ added: number; updated: number; skipped: number }>;
  onOpenStaffAccess: () => void;
}

type StockFilter = 'all' | 'low' | 'out';

export function InventoryView({
  products,
  stockLogs,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onRestockProduct,
  onImportExcel,
  onOpenStaffAccess,
}: InventoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'Semua' | ProductCategory>(
    'Semua'
  );
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');

  // Product Add/Edit Modal
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);

  // Excel Import Modal
  const [isExcelModalOpen, setIsExcelModalOpen] = useState(false);

  // Restock Modal
  const [restockTarget, setRestockTarget] = useState<Product | null>(null);
  const [restockQty, setRestockQty] = useState('12');
  const [restockBuyPrice, setRestockBuyPrice] = useState('');
  const [restockNote, setRestockNote] = useState('');

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  // Form State
  const [formBarcode, setFormBarcode] = useState('');
  const [formItemCode, setFormItemCode] = useState('');
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState<ProductCategory>('Sembako');
  const [formUnit, setFormUnit] = useState('pcs');
  const [formBuyPrice, setFormBuyPrice] = useState('');
  const [formSellPrice, setFormSellPrice] = useState('');
  const [formStock, setFormStock] = useState('0');
  const [formMinStock, setFormMinStock] = useState('5');

  const stats = useMemo(() => {
    const totalSku = products.length;
    const outCount = products.filter((p) => p.stock <= 0).length;
    const lowCount = products.filter(
      (p) => p.stock > 0 && p.stock <= p.minStock
    ).length;
    const totalValuation = products.reduce(
      (sum, p) => sum + p.buyPrice * p.stock,
      0
    );
    return { totalSku, outCount, lowCount, totalValuation };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'Semua' && p.category !== categoryFilter) {
        return false;
      }
      if (stockFilter === 'low' && !(p.stock <= p.minStock)) {
        return false;
      }
      if (stockFilter === 'out' && p.stock > 0) {
        return false;
      }
      if (!q) return true;
      return (
        p.barcode.toLowerCase().includes(q) ||
        (p.itemCode?.toLowerCase().includes(q) ?? false) ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery, categoryFilter, stockFilter]);

  const openAddModal = () => {
    setEditingProduct(null);
    setFormBarcode('');
    setFormItemCode('');
    setFormName('');
    setFormCategory('Sembako');
    setFormUnit('pcs');
    setFormBuyPrice('');
    setFormSellPrice('');
    setFormStock('10');
    setFormMinStock('5');
    setIsProductModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setFormBarcode(product.barcode);
    setFormItemCode(product.itemCode ?? '');
    setFormName(product.name);
    setFormCategory(product.category);
    setFormUnit(product.unit);
    setFormBuyPrice(String(product.buyPrice));
    setFormSellPrice(String(product.sellPrice));
    setFormStock(String(product.stock));
    setFormMinStock(String(product.minStock));
    setIsProductModalOpen(true);
  };

  const openRestockModal = (product: Product) => {
    setRestockTarget(product);
    setRestockQty('12');
    setRestockBuyPrice(String(product.buyPrice));
    setRestockNote('');
  };

  const generateRandomBarcode = () => {
    const randomNine = Math.floor(100000000 + Math.random() * 900000000);
    setFormBarcode(`899${randomNine}1`);
  };

  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formBarcode.trim() || !formName.trim()) return;

    const payload: Omit<Product, 'id' | 'updatedAt'> = {
      barcode: formBarcode.trim(),
      itemCode: formItemCode.trim() || undefined,
      name: formName.trim(),
      category: formCategory,
      unit: formUnit,
      buyPrice: Math.max(0, parseInt(formBuyPrice || '0', 10)),
      sellPrice: Math.max(0, parseInt(formSellPrice || '0', 10)),
      stock: Math.max(0, parseInt(formStock || '0', 10)),
      minStock: Math.max(0, parseInt(formMinStock || '0', 10)),
    };

    const ok = editingProduct
      ? await onUpdateProduct(editingProduct.id, payload)
      : await onAddProduct(payload);

    if (ok) {
      setIsProductModalOpen(false);
    }
  };

  const handleRestockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockTarget) return;
    const qty = parseInt(restockQty || '0', 10);
    const buyPrice = parseInt(restockBuyPrice || '0', 10);
    const ok = await onRestockProduct(
      restockTarget.id,
      qty,
      Number.isNaN(buyPrice) ? undefined : buyPrice,
      restockNote
    );
    if (ok) {
      setRestockTarget(null);
    }
  };

  const formBuyNum = parseInt(formBuyPrice || '0', 10) || 0;
  const formSellNum = parseInt(formSellPrice || '0', 10) || 0;
  const formMargin = formSellNum - formBuyNum;

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
            Inventaris &amp; Manajemen Stok
          </h1>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {stats.totalSku} SKU terdaftar <span aria-hidden="true">·</span>{' '}
            {stats.lowCount} stok menipis <span aria-hidden="true">·</span>{' '}
            {stats.outCount} stok habis <span aria-hidden="true">·</span> Nilai
            aset modal {formatIDR(stats.totalValuation)}{' '}
            <span aria-hidden="true">·</span> Sinkronisasi cloud real-time aktif
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={downloadImportTemplateExcel}
            className="px-3 py-2 bg-white hover:bg-blue-50 text-slate-700 border border-slate-200 text-xs font-semibold rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-blue-700" />
            Template Excel
          </button>

          <button
            type="button"
            onClick={() => exportProductsToExcel(products)}
            disabled={products.length === 0}
            className="px-3 py-2 bg-white hover:bg-blue-50 disabled:opacity-40 text-slate-700 border border-slate-200 text-xs font-semibold rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4 text-blue-700" />
            Ekspor Excel
          </button>

          <button
            type="button"
            onClick={() => setIsExcelModalOpen(true)}
            className="px-3.5 py-2 bg-[#0B1E38] hover:bg-blue-950 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Impor Excel
          </button>

          <button
            type="button"
            onClick={onOpenStaffAccess}
            className="px-3 py-2 bg-white hover:bg-blue-50 text-slate-700 border border-slate-200 text-xs font-semibold rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Users className="w-4 h-4 text-blue-700" />
            Perangkat
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Produk
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari barcode, item code, atau nama produk..."
            className="w-full pl-9 pr-3 py-2 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as 'Semua' | ProductCategory)
            }
            aria-label="Filter kategori"
            className="px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600 cursor-pointer"
          >
            <option value="Semua">Semua Kategori</option>
            {PRODUCT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'low', label: `Perlu Restok (${stats.lowCount + stats.outCount})` },
                { id: 'out', label: `Habis (${stats.outCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStockFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  stockFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500">
                <th className="py-3 px-4 whitespace-nowrap">Barcode (EAN-13)</th>
                <th className="py-3 px-4 whitespace-nowrap">Item Code</th>
                <th className="py-3 px-4">Produk</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  Harga Modal
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  Harga Jual
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  Margin
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  Stok / Min
                </th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 px-4 text-center">
                    <p className="text-sm font-semibold text-slate-800">
                      Tidak ada produk sesuai filter
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Ubah kata kunci pencarian atau tambah produk baru.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => {
                  const isOut = product.stock <= 0;
                  const isLow =
                    product.stock > 0 && product.stock <= product.minStock;
                  const margin = product.sellPrice - product.buyPrice;

                  return (
                    <tr
                      key={product.id}
                      className={`transition-colors ${
                        isOut
                          ? 'bg-red-50/70 hover:bg-red-50'
                          : isLow
                            ? 'bg-amber-50/60 hover:bg-amber-50/90'
                            : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="py-3 px-4 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        {product.barcode}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap">
                        {product.itemCode || '-'}
                      </td>
                      <td className="py-3 px-4 min-w-[200px]">
                        <div className="font-semibold text-slate-900 text-sm">
                          {product.name}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {product.category} <span aria-hidden="true">·</span>{' '}
                          Satuan {product.unit}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        {formatIDR(product.buyPrice)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatIDR(product.sellPrice)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-emerald-700 tabular-nums whitespace-nowrap">
                        {formatIDR(margin)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <span
                          className={`font-bold ${
                            isOut
                              ? 'text-red-700'
                              : isLow
                                ? 'text-amber-800'
                                : 'text-slate-900'
                          }`}
                        >
                          {product.stock}
                        </span>{' '}
                        <span className="text-slate-400">
                          / {product.minStock} {product.unit}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {isOut ? (
                          <span className="inline-flex items-center gap-1 font-bold text-red-700">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Habis
                          </span>
                        ) : isLow ? (
                          <span className="inline-flex items-center gap-1 font-bold text-amber-800">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Stok Menipis
                          </span>
                        ) : (
                          <span className="font-semibold text-emerald-700">
                            Aman
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openRestockModal(product)}
                            className="px-2.5 py-1.5 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                          >
                            <PackagePlus className="w-3.5 h-3.5" />
                            Stok Masuk
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            aria-label={`Edit ${product.name}`}
                            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg border border-slate-200 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(product)}
                            aria-label={`Hapus ${product.name}`}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg border border-slate-200 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Stock-In Logs */}
      {stockLogs.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">
              Riwayat Stok Masuk Terbaru
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500">
                  <th className="py-2.5 px-4">Waktu</th>
                  <th className="py-2.5 px-4">Produk</th>
                  <th className="py-2.5 px-4 text-right">Masuk</th>
                  <th className="py-2.5 px-4 text-right">Stok Akhir</th>
                  <th className="py-2.5 px-4 text-right">Modal Satuan</th>
                  <th className="py-2.5 px-4">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stockLogs.slice(0, 8).map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                      {formatDateTimeID(log.createdAt)}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">
                      {log.productName}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold text-emerald-700 tabular-nums">
                      +{log.qtyAdded}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-700 tabular-nums">
                      {log.previousStock} → {log.newStock}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-600 tabular-nums">
                      {formatIDR(log.buyPrice)}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">{log.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {isProductModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg overflow-hidden shadow-xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingProduct ? 'Edit Data Produk' : 'Tambah Produk Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setIsProductModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleProductSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">
                      Barcode (EAN-13)
                    </label>
                    <button
                      type="button"
                      onClick={generateRandomBarcode}
                      className="text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
                    >
                      Acak (899...)
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={formBarcode}
                    onChange={(e) => setFormBarcode(e.target.value)}
                    placeholder="899xxxxxxxxxx"
                    className="w-full px-3 py-2 text-sm font-mono text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Item Code (Opsional)
                  </label>
                  <input
                    type="text"
                    value={formItemCode}
                    onChange={(e) => setFormItemCode(e.target.value)}
                    placeholder="Contoh: ITM-001"
                    className="w-full px-3 py-2 text-sm font-mono text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Nama Produk
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Contoh: Kecap Manis Bango 520ml"
                  className="w-full px-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Kategori
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) =>
                      setFormCategory(e.target.value as ProductCategory)
                    }
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600"
                  >
                    {PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Satuan
                  </label>
                  <select
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600"
                  >
                    {PRODUCT_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Harga Modal (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={formBuyPrice}
                    onChange={(e) => setFormBuyPrice(e.target.value)}
                    placeholder="0"
                    className="w-full px-3 py-2 text-sm font-mono text-slate-900 bg-slate-50 border border-slate-200 rounded-xl tabular-nums focus:outline-none focus:bg-white focus:border-blue-600"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Harga Jual (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={formSellPrice}
                    onChange={(e) => setFormSellPrice(e.target.value)}
                    placeholder="0"
                    className="w-full px-3 py-2 text-sm font-mono text-slate-900 bg-slate-50 border border-slate-200 rounded-xl tabular-nums focus:outline-none focus:bg-white focus:border-blue-600"
                  />
                </div>
              </div>

              {(formBuyNum > 0 || formSellNum > 0) && (
                <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 flex justify-between tabular-nums">
                  <span>Estimasi Laba per Unit</span>
                  <span
                    className={`font-bold ${
                      formMargin >= 0 ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {formatIDR(formMargin)}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Stok Saat Ini
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={formStock}
                    onChange={(e) => setFormStock(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono text-slate-900 bg-slate-50 border border-slate-200 rounded-xl tabular-nums focus:outline-none focus:bg-white focus:border-blue-600"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Peringatan Stok Minimum
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={formMinStock}
                    onChange={(e) => setFormMinStock(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono text-slate-900 bg-slate-50 border border-slate-200 rounded-xl tabular-nums focus:outline-none focus:bg-white focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsProductModalOpen(false)}
                  className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl cursor-pointer"
                >
                  {editingProduct ? 'Simpan Perubahan' : 'Simpan Produk'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Restock / Stok Masuk Modal */}
      {restockTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md overflow-hidden shadow-xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Stok Masuk (Restock)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {restockTarget.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRestockTarget(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRestockSubmit} className="p-5 space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between text-xs tabular-nums">
                <span className="text-slate-600">Stok Sekarang</span>
                <span className="font-bold text-slate-900">
                  {restockTarget.stock} {restockTarget.unit} →{' '}
                  <span className="text-emerald-700">
                    {restockTarget.stock + (parseInt(restockQty || '0', 10) || 0)}{' '}
                    {restockTarget.unit}
                  </span>
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Jumlah Masuk (+)
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    autoFocus
                    value={restockQty}
                    onChange={(e) => setRestockQty(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl tabular-nums focus:outline-none focus:bg-white focus:border-blue-600"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Harga Modal Baru (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={restockBuyPrice}
                    onChange={(e) => setRestockBuyPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono text-slate-900 bg-slate-50 border border-slate-200 rounded-xl tabular-nums focus:outline-none focus:bg-white focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Catatan Supplier / Faktur (Opsional)
                </label>
                <input
                  type="text"
                  value={restockNote}
                  onChange={(e) => setRestockNote(e.target.value)}
                  placeholder="Contoh: Kiriman PT Indomarco #INV-882"
                  className="w-full px-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600"
                />
              </div>

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setRestockTarget(null)}
                  className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl cursor-pointer"
                >
                  Tambah Stok Masuk
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-xl">
            <h2 className="text-base font-bold text-slate-900">
              Hapus Produk?
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Produk <strong>{deleteTarget.name}</strong> (Barcode{' '}
              <span className="font-mono">{deleteTarget.barcode}</span>) akan
              dihapus permanen dari daftar inventaris.
            </p>
            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="flex-1 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteProduct(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="flex-1 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Excel Import Modal */}
      <ExcelImportModal
        isOpen={isExcelModalOpen}
        existingProducts={products}
        onClose={() => setIsExcelModalOpen(false)}
        onImportConfirm={onImportExcel}
      />
    </div>
  );
}
