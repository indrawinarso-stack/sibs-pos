import { Transaction } from '../types/pos';

export function formatIDR(amount: number): string {
  const rounded = Math.round(amount);
  const absFormatted = new Intl.NumberFormat('id-ID').format(Math.abs(rounded));
  return rounded < 0 ? `-Rp ${absFormatted}` : `Rp ${absFormatted}`;
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat('id-ID').format(num);
}

export function formatTimeID(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function formatDateTimeID(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function getLocalDateKey(isoOrDate: string | Date = new Date()): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function generateReceiptNumber(existingTransactions: Transaction[]): string {
  const now = new Date();
  const datePart = getLocalDateKey(now).replace(/-/g, '');
  const todayPrefix = `INV-${datePart}-`;
  const todayCount = existingTransactions.filter((t) =>
    t.receiptNo.startsWith(todayPrefix)
  ).length;
  const sequence = String(todayCount + 1).padStart(3, '0');
  return `${todayPrefix}${sequence}`;
}

export function exportTransactionsToCSV(
  transactions: Transaction[],
  dateLabel: string
): void {
  const headers = [
    'No Struk',
    'Waktu',
    'Daftar Barang',
    'Total Item',
    'Metode Bayar',
    'Subtotal (Rp)',
    'Diskon (Rp)',
    'PPN 11% (Rp)',
    'Total Bayar (Rp)',
    'Modal (Rp)',
    'Laba Kotor (Rp)',
    'Uang Diterima (Rp)',
    'Kembalian (Rp)',
  ];

  const escapeCSV = (value: string | number) => {
    const str = String(value);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = transactions.map((tx) => {
    const itemsSummary = tx.items
      .map((item) => `${item.name} x${item.qty}`)
      .join('; ');
    const totalQty = tx.items.reduce((sum, item) => sum + item.qty, 0);

    return [
      tx.receiptNo,
      formatDateTimeID(tx.createdAt),
      itemsSummary,
      totalQty,
      tx.paymentMethod,
      tx.subtotal,
      tx.totalDiscount,
      tx.taxAmount,
      tx.grandTotal,
      tx.totalCost,
      tx.profit,
      tx.cashReceived,
      tx.change,
    ]
      .map(escapeCSV)
      .join(',');
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `laporan-kasir-${dateLabel}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
