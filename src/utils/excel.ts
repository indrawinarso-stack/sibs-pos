import * as XLSX from 'xlsx';
import {
  PRODUCT_CATEGORIES,
  PRODUCT_UNITS,
  Product,
  ProductCategory,
} from '../types/pos';
import { getLocalDateKey } from './format';

export interface ParsedExcelRow {
  rowNumber: number;
  barcode: string;
  itemCode: string;
  hasExplicitItemCode: boolean;
  name: string;
  category: ProductCategory;
  explicitCategory?: ProductCategory;
  unit: string;
  buyPrice: number;
  sellPrice: number;
  stock: number;
  minStock: number;
  explicitMinStock?: number;
  status: 'new' | 'update' | 'invalid';
  existingProductId?: string;
  errors: string[];
  warnings: string[];
}

export interface ExcelParseResult {
  rows: ParsedExcelRow[];
  totalRows: number;
  validCount: number;
  newCount: number;
  updateCount: number;
  invalidCount: number;
}

const HEADER_ALIASES: Record<string, string[]> = {
  barcode: ['barcode', 'ean', 'ean13', 'ean-13', 'kode barcode', 'kode barang'],
  itemCode: ['item code', 'itemcode', 'kode item', 'sku', 'plu', 'kode'],
  name: ['nama produk', 'nama', 'product name', 'nama barang', 'produk', 'item'],
  category: ['kategori', 'category', 'kelompok'],
  unit: ['satuan', 'unit', 'uom'],
  buyPrice: ['harga modal', 'modal', 'harga beli', 'buy price', 'hpp'],
  sellPrice: ['harga jual', 'jual', 'harga', 'sell price', 'price'],
  stock: ['stok', 'stock', 'qty', 'jumlah'],
  minStock: ['stok minimum', 'stok min', 'min stok', 'min stock', 'batas min'],
};

function normalizeHeader(raw: string): string {
  return raw.trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
}

function resolveFieldKey(header: string): string | null {
  const norm = normalizeHeader(header);
  for (const [key, aliases] of Object.entries(HEADER_ALIASES)) {
    if (aliases.includes(norm)) return key;
  }
  return null;
}

function isBlankCell(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    (typeof value === 'string' && value.trim() === '')
  );
}

function parseNumericCell(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? Math.round(value) : null;
  }
  if (typeof value === 'string') {
    const cleaned = value
      .replace(/rp/gi, '')
      .replace(/\s+/g, '')
      .replace(/\./g, '')
      .replace(/,/g, '.');
    if (!cleaned) return 0;
    const num = Number(cleaned);
    return Number.isFinite(num) ? Math.round(num) : null;
  }
  return null;
}

function parseCodeCell(value: unknown): string {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '';
    return value.toLocaleString('en-US', {
      useGrouping: false,
      maximumFractionDigits: 0,
    });
  }
  if (typeof value === 'string') {
    return value.trim();
  }
  return '';
}

function normalizeCategory(
  raw: unknown,
  fallbackCategory: ProductCategory
): {
  category: ProductCategory;
  explicitCategory?: ProductCategory;
  invalidNonEmpty: boolean;
} {
  if (isBlankCell(raw)) {
    return {
      category: fallbackCategory,
      explicitCategory: undefined,
      invalidNonEmpty: false,
    };
  }
  const str = String(raw).trim().toLowerCase();
  const found = PRODUCT_CATEGORIES.find((c) => c.toLowerCase() === str);
  if (found) {
    return {
      category: found,
      explicitCategory: found,
      invalidNonEmpty: false,
    };
  }
  return {
    category: 'Lainnya',
    explicitCategory: 'Lainnya',
    invalidNonEmpty: true,
  };
}

function normalizeUnit(raw: unknown, fallbackUnit = 'pcs'): string {
  const str = String(raw ?? '').trim().toLowerCase();
  if (!str) return fallbackUnit;
  const found = PRODUCT_UNITS.find((u) => u.toLowerCase() === str);
  return found ?? str.slice(0, 20);
}

export function downloadImportTemplateExcel(): void {
  const templateRows = [
    {
      Barcode: '8996001300125',
      'Item Code': 'ITM-002',
      'Nama Produk': 'Aqua Air Mineral 600ml',
      Satuan: 'btl',
      'Harga Modal': 2400,
      'Harga Jual': 3500,
      Stok: 35,
    },
    {
      Barcode: '8991002101122',
      'Item Code': 'ITM-003',
      'Nama Produk': 'Beras Setra Ramos Wangi 5kg',
      Satuan: 'sak',
      'Harga Modal': 64000,
      'Harga Jual': 72500,
      Stok: 6,
    },
  ];

  const guideRows = [
    {
      Kolom: 'Barcode',
      Status: 'Wajib',
      Keterangan: 'Kode EAN-13 atau barcode unik barang (maks 64 karakter).',
      Contoh: '8996001300125',
    },
    {
      Kolom: 'Item Code',
      Status: 'Wajib/Disarankan',
      Keterangan: 'Kode internal / SKU toko untuk pencarian cepat kasir (maks 40 karakter).',
      Contoh: 'ITM-002',
    },
    {
      Kolom: 'Nama Produk',
      Status: 'Wajib',
      Keterangan: 'Nama lengkap produk (maks 160 karakter).',
      Contoh: 'Aqua Air Mineral 600ml',
    },
    {
      Kolom: 'Satuan',
      Status: 'Wajib',
      Keterangan: 'Satuan jual: pcs, pack, dus, btl, pch, sak, bks, kg.',
      Contoh: 'btl',
    },
    {
      Kolom: 'Harga Modal',
      Status: 'Wajib',
      Keterangan: 'Angka bulat Rupiah tanpa titik/Rp (>= 0).',
      Contoh: '2400',
    },
    {
      Kolom: 'Harga Jual',
      Status: 'Wajib',
      Keterangan: 'Angka bulat Rupiah tanpa titik/Rp (>= 0).',
      Contoh: '3500',
    },
    {
      Kolom: 'Stok',
      Status: 'Wajib',
      Keterangan: 'Jumlah stok saat ini (>= 0).',
      Contoh: '35',
    },
    {
      Kolom: 'Kategori',
      Status: 'Opsional',
      Keterangan:
        'Tidak wajib diisi. Jika dikosongkan, produk baru memakai "Lainnya" dan produk lama tetap mempertahankan kategorinya.',
      Contoh: 'Minuman',
    },
    {
      Kolom: 'Stok Minimum',
      Status: 'Opsional',
      Keterangan:
        'Tidak wajib diisi. Jika dikosongkan, produk baru memakai 5 dan produk lama tetap mempertahankan stok minimumnya.',
      Contoh: '12',
    },
  ];

  const wb = XLSX.utils.book_new();

  const wsData = XLSX.utils.json_to_sheet(templateRows);
  wsData['!cols'] = [
    { wch: 18 },
    { wch: 14 },
    { wch: 34 },
    { wch: 10 },
    { wch: 14 },
    { wch: 14 },
    { wch: 10 },
  ];
  XLSX.utils.book_append_sheet(wb, wsData, 'Daftar_Produk');

  const wsGuide = XLSX.utils.json_to_sheet(guideRows);
  wsGuide['!cols'] = [{ wch: 16 }, { wch: 18 }, { wch: 64 }, { wch: 28 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Panduan_Pengisian');

  XLSX.writeFile(wb, 'template-import-produk-sibs-mart.xlsx');
}

export function exportProductsToExcel(products: Product[]): void {
  const rows = products.map((p) => ({
    Barcode: p.barcode,
    'Item Code': p.itemCode ?? '',
    'Nama Produk': p.name,
    Satuan: p.unit,
    'Harga Modal': p.buyPrice,
    'Harga Jual': p.sellPrice,
    Stok: p.stock,
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 18 },
    { wch: 14 },
    { wch: 36 },
    { wch: 10 },
    { wch: 14 },
    { wch: 14 },
    { wch: 10 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Daftar_Produk');

  const dateStr = getLocalDateKey(new Date());
  XLSX.writeFile(wb, `sibs-mart-daftar-produk-${dateStr}.xlsx`);
}

export async function parseProductsExcelFile(
  file: File,
  existingProducts: Product[]
): Promise<ExcelParseResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return {
      rows: [],
      totalRows: 0,
      validCount: 0,
      newCount: 0,
      updateCount: 0,
      invalidCount: 0,
    };
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
  });

  const existingByBarcode = new Map<string, Product>();
  for (const p of existingProducts) {
    existingByBarcode.set(p.barcode.trim().toLowerCase(), p);
  }

  const seenBarcodesInFile = new Set<string>();
  const parsedRows: ParsedExcelRow[] = [];

  rawObjects.forEach((rawRow, idx) => {
    const mapped: Record<string, unknown> = {};
    for (const [colName, colVal] of Object.entries(rawRow)) {
      const key = resolveFieldKey(colName);
      if (key) {
        mapped[key] = colVal;
      }
    }

    const barcode = parseCodeCell(mapped.barcode);
    const name = String(mapped.name ?? '').trim();
    const normBarcode = barcode.toLowerCase();
    const existingMatch = normBarcode
      ? existingByBarcode.get(normBarcode)
      : undefined;

    const rawItemCode = parseCodeCell(mapped.itemCode).slice(0, 40);
    const hasExplicitItemCode = rawItemCode.length > 0;
    const itemCode = hasExplicitItemCode
      ? rawItemCode
      : existingMatch?.itemCode ?? '';

    const { category, explicitCategory, invalidNonEmpty } = normalizeCategory(
      mapped.category,
      existingMatch?.category ?? 'Lainnya'
    );
    const unit = normalizeUnit(mapped.unit, existingMatch?.unit ?? 'pcs');
    const buyPrice = parseNumericCell(mapped.buyPrice);
    const sellPrice = parseNumericCell(mapped.sellPrice);
    const stock = parseNumericCell(mapped.stock);

    const hasMinStockValue = !isBlankCell(mapped.minStock);
    const parsedMinStock = hasMinStockValue
      ? parseNumericCell(mapped.minStock)
      : existingMatch?.minStock ?? 5;

    // Skip completely blank trailing rows
    if (!barcode && !name) {
      return;
    }

    const errors: string[] = [];
    const warnings: string[] = [];

    if (!barcode) {
      errors.push('Barcode kosong');
    } else if (barcode.length > 64) {
      errors.push('Barcode maksimal 64 karakter');
    }

    if (!name) {
      errors.push('Nama produk kosong');
    } else if (name.length > 160) {
      errors.push('Nama produk maksimal 160 karakter');
    }

    if (buyPrice === null || buyPrice < 0) {
      errors.push('Harga modal tidak valid');
    }
    if (sellPrice === null || sellPrice < 0) {
      errors.push('Harga jual tidak valid');
    }
    if (stock === null || stock < 0) {
      errors.push('Stok tidak valid');
    }
    if (hasMinStockValue && (parsedMinStock === null || parsedMinStock < 0)) {
      errors.push('Stok minimum tidak valid');
    }

    if (normBarcode && seenBarcodesInFile.has(normBarcode)) {
      errors.push('Barcode duplikat di dalam file Excel');
    } else if (normBarcode) {
      seenBarcodesInFile.add(normBarcode);
    }

    if (invalidNonEmpty) {
      warnings.push(`Kategori diubah ke "${category}"`);
    }

    const status: ParsedExcelRow['status'] =
      errors.length > 0 ? 'invalid' : existingMatch ? 'update' : 'new';

    parsedRows.push({
      rowNumber: idx + 2,
      barcode,
      itemCode,
      hasExplicitItemCode,
      name,
      category,
      explicitCategory,
      unit,
      buyPrice: buyPrice ?? 0,
      sellPrice: sellPrice ?? 0,
      stock: stock ?? 0,
      minStock: parsedMinStock ?? existingMatch?.minStock ?? 5,
      explicitMinStock:
        hasMinStockValue && parsedMinStock !== null ? parsedMinStock : undefined,
      status,
      existingProductId: existingMatch?.id,
      errors,
      warnings,
    });
  });

  const validRows = parsedRows.filter((r) => r.status !== 'invalid');
  const newCount = parsedRows.filter((r) => r.status === 'new').length;
  const updateCount = parsedRows.filter((r) => r.status === 'update').length;
  const invalidCount = parsedRows.filter((r) => r.status === 'invalid').length;

  return {
    rows: parsedRows,
    totalRows: parsedRows.length,
    validCount: validRows.length,
    newCount,
    updateCount,
    invalidCount,
  };
}
