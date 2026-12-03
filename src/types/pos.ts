export const PRODUCT_CATEGORIES = [
  'Sembako',
  'Minuman',
  'Snack',
  'Kebersihan',
  'Rokok',
  'Lainnya',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const PRODUCT_UNITS = [
  'pcs',
  'pack',
  'dus',
  'btl',
  'pch',
  'sak',
  'bks',
  'kg',
] as const;

export type ProductUnit = (typeof PRODUCT_UNITS)[number];

export interface Product {
  id: string;
  barcode: string;
  itemCode?: string;
  name: string;
  category: ProductCategory;
  unit: string;
  buyPrice: number;
  sellPrice: number;
  stock: number;
  minStock: number;
  updatedAt: string;
}

export interface CartItem {
  productId: string;
  barcode: string;
  name: string;
  unit: string;
  buyPrice: number;
  sellPrice: number;
  qty: number;
  discount: number; // total Rp discount for this line item
}

export interface HeldCart {
  id: string;
  label: string;
  note: string;
  items: CartItem[];
  ppnEnabled: boolean;
  heldAt: string;
}

export type PaymentMethod = 'Tunai' | 'QRIS' | 'Debit/Kartu';

export interface TransactionItem {
  productId: string;
  barcode: string;
  name: string;
  unit: string;
  qty: number;
  buyPrice: number;
  sellPrice: number;
  discount: number;
  lineTotal: number;
}

export interface Transaction {
  id: string;
  receiptNo: string;
  createdAt: string;
  items: TransactionItem[];
  subtotal: number;
  totalDiscount: number;
  ppnEnabled: boolean;
  taxAmount: number;
  grandTotal: number;
  totalCost: number;
  profit: number;
  paymentMethod: PaymentMethod;
  cashReceived: number;
  change: number;
  referenceNo?: string;
}

export interface StockInLog {
  id: string;
  productId: string;
  barcode: string;
  productName: string;
  qtyAdded: number;
  previousStock: number;
  newStock: number;
  buyPrice: number;
  note: string;
  createdAt: string;
}

export type AppView = 'cashier' | 'inventory' | 'report';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}
