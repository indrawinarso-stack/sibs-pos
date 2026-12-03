import { jsPDF } from 'jspdf';
import { PaymentMethod, Transaction } from '../types/pos';
import { formatDateTimeID, formatIDR } from './format';

export type PrintFormat = 'thermal80' | 'a4';

async function loadLogoDataUrl(): Promise<{
  dataUrl: string;
  aspectRatio: number;
} | null> {
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Logo gagal dimuat'));
      img.src = '/assets/aistudio/logo_SIBS-mart_07e37887.jpeg';
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || 200;
    canvas.height = img.naturalHeight || 200;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    return {
      dataUrl: canvas.toDataURL('image/jpeg', 0.92),
      aspectRatio: canvas.height / Math.max(1, canvas.width),
    };
  } catch {
    return null;
  }
}

export async function downloadReceiptPdf(
  transaction: Transaction,
  format: PrintFormat,
  cashierName = 'Shift Utama'
): Promise<void> {
  const logo = await loadLogoDataUrl();

  if (format === 'thermal80') {
    await generateThermal80Pdf(transaction, cashierName, logo);
    return;
  }

  await generateA4InvoicePdf(transaction, cashierName, logo);
}

async function generateThermal80Pdf(
  transaction: Transaction,
  cashierName: string,
  logo: { dataUrl: string; aspectRatio: number } | null
): Promise<void> {
  // Estimate height dynamically so single thermal receipt fits cleanly on one continuous page
  const itemHeightEstimate = transaction.items.reduce(
    (sum, item) => sum + 10 + (item.discount > 0 ? 4 : 0),
    0
  );
  const logoH = logo ? 16 * logo.aspectRatio : 0;
  const pageHeight = Math.max(115, 76 + logoH + itemHeightEstimate);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [80, pageHeight],
  });

  const left = 5;
  const right = 75;
  const center = 40;
  let y = 6;

  if (logo) {
    const w = 16;
    const h = w * logo.aspectRatio;
    doc.addImage(logo.dataUrl, 'JPEG', center - w / 2, y, w, h);
    y += h + 3;
  }

  doc.setTextColor(15, 23, 42);
  doc.setFont('courier', 'bold');
  doc.setFontSize(11);
  doc.text('SIBS MART', center, y, { align: 'center' });
  y += 4;

  doc.setFont('courier', 'normal');
  doc.setFontSize(8);
  doc.text('Mini Market Pesantren Situwangi', center, y, { align: 'center' });
  y += 3;

  const drawDashed = () => {
    doc.setDrawColor(148, 163, 184);
    doc.setLineDashPattern([1, 1], 0);
    doc.line(left, y, right, y);
    doc.setLineDashPattern([], 0);
    y += 4;
  };

  drawDashed();

  const row = (label: string, value: string, bold = false) => {
    doc.setFont('courier', bold ? 'bold' : 'normal');
    doc.setFontSize(8);
    doc.text(label, left, y);
    doc.text(value, right, y, { align: 'right' });
    y += 3.8;
  };

  row('No. Struk', transaction.receiptNo);
  row('Waktu', formatDateTimeID(transaction.createdAt));
  row('Kasir', cashierName);
  y -= 0.5;
  drawDashed();

  for (const item of transaction.items) {
    doc.setFont('courier', 'bold');
    doc.setFontSize(8);
    const wrappedName = doc.splitTextToSize(item.name, right - left) as string[];
    for (const line of wrappedName) {
      doc.text(line, left, y);
      y += 3.5;
    }

    row(
      `${item.qty} ${item.unit} x ${formatIDR(item.sellPrice)}`,
      formatIDR(item.sellPrice * item.qty)
    );

    if (item.discount > 0) {
      row('  Diskon Item', `-${formatIDR(item.discount)}`);
    }
  }

  drawDashed();

  row('Subtotal', formatIDR(transaction.subtotal));
  if (transaction.totalDiscount > 0) {
    row('Total Diskon', `-${formatIDR(transaction.totalDiscount)}`);
  }
  if (transaction.ppnEnabled) {
    row('PPN (11%)', formatIDR(transaction.taxAmount));
  }

  doc.setFont('courier', 'bold');
  doc.setFontSize(9.5);
  doc.text('TOTAL', left, y + 0.5);
  doc.text(formatIDR(transaction.grandTotal), right, y + 0.5, { align: 'right' });
  y += 4.5;

  drawDashed();

  row('Metode', transaction.paymentMethod);
  row('Dibayar', formatIDR(transaction.cashReceived));
  if (transaction.paymentMethod === 'Tunai') {
    row('Kembalian', formatIDR(transaction.change), true);
  }
  if (transaction.referenceNo) {
    row('Ref', transaction.referenceNo);
  }

  drawDashed();

  doc.setFont('courier', 'bold');
  doc.setFontSize(7.5);
  doc.text('TERIMA KASIH ATAS KUNJUNGAN ANDA', center, y, { align: 'center' });
  y += 3.5;
  doc.setFont('courier', 'normal');
  doc.setFontSize(7);
  doc.text('Barang yang sudah dibeli', center, y, { align: 'center' });
  y += 3.2;
  doc.text('tidak dapat ditukar/dikembalikan', center, y, { align: 'center' });

  doc.save(`Struk-${transaction.receiptNo}-80mm.pdf`);
}

async function generateA4InvoicePdf(
  transaction: Transaction,
  cashierName: string,
  logo: { dataUrl: string; aspectRatio: number } | null
): Promise<void> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const left = 16;
  const right = 194;
  let y = 16;

  // Header Brand & Title
  if (logo) {
    const w = 24;
    const h = w * logo.aspectRatio;
    doc.addImage(logo.dataUrl, 'JPEG', left, y, w, h);
  }

  const textX = logo ? left + 29 : left;
  doc.setTextColor(11, 30, 56);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('SIBS MART', textX, y + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Mini Market Pesantren Situwangi', textX, y + 12.5);

  // Right side Invoice Label
  doc.setTextColor(37, 99, 235);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('NOTA PENJUALAN', right, y + 7, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text(`No. Struk: ${transaction.receiptNo}`, right, y + 13, {
    align: 'right',
  });
  doc.text(`Tanggal: ${formatDateTimeID(transaction.createdAt)}`, right, y + 18, {
    align: 'right',
  });
  doc.text(`Kasir: ${cashierName}`, right, y + 23, { align: 'right' });

  y += Math.max(28, logo ? 24 * logo.aspectRatio + 4 : 28);

  // Divider line
  doc.setDrawColor(219, 234, 254);
  doc.setLineWidth(0.5);
  doc.line(left, y, right, y);
  y += 7;

  // Table Header
  doc.setFillColor(239, 246, 255);
  doc.rect(left, y, right - left, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 58, 138);
  doc.text('No', left + 3, y + 5.3);
  doc.text('Nama Produk', left + 12, y + 5.3);
  doc.text('Qty', left + 98, y + 5.3, { align: 'right' });
  doc.text('Harga', left + 127, y + 5.3, { align: 'right' });
  doc.text('Diskon', left + 152, y + 5.3, { align: 'right' });
  doc.text('Subtotal', right - 3, y + 5.3, { align: 'right' });
  y += 8;

  // Table Rows
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  transaction.items.forEach((item, index) => {
    if (y > 255) {
      doc.addPage();
      y = 18;
    }

    const lineNet = Math.max(0, item.sellPrice * item.qty - item.discount);
    const wrappedName = doc.splitTextToSize(item.name, 74) as string[];
    const rowHeight = Math.max(7.5, wrappedName.length * 4.5 + 3);

    doc.setTextColor(15, 23, 42);
    doc.text(String(index + 1), left + 3, y + 5);
    doc.text(wrappedName, left + 12, y + 5);
    doc.text(`${item.qty} ${item.unit}`, left + 98, y + 5, { align: 'right' });
    doc.text(formatIDR(item.sellPrice), left + 127, y + 5, { align: 'right' });
    doc.text(
      item.discount > 0 ? `-${formatIDR(item.discount)}` : '-',
      left + 152,
      y + 5,
      { align: 'right' }
    );
    doc.setFont('helvetica', 'bold');
    doc.text(formatIDR(lineNet), right - 3, y + 5, { align: 'right' });
    doc.setFont('helvetica', 'normal');

    y += rowHeight;
    doc.setDrawColor(241, 245, 249);
    doc.line(left, y, right, y);
  });

  y += 6;

  // Summary Block (Right-aligned)
  const summaryLeft = 118;
  const printSummaryRow = (label: string, val: string, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 10.5 : 9);
    doc.setTextColor(bold ? 11 : 71, bold ? 30 : 85, bold ? 56 : 105);
    doc.text(label, summaryLeft, y);
    doc.text(val, right - 3, y, { align: 'right' });
    y += bold ? 6.5 : 5.5;
  };

  printSummaryRow('Subtotal', formatIDR(transaction.subtotal));
  if (transaction.totalDiscount > 0) {
    printSummaryRow('Total Diskon Item', `-${formatIDR(transaction.totalDiscount)}`);
  }
  if (transaction.ppnEnabled) {
    printSummaryRow('Pajak PPN (11%)', formatIDR(transaction.taxAmount));
  }

  doc.setDrawColor(191, 219, 254);
  doc.line(summaryLeft, y - 2, right, y - 2);
  y += 2;
  printSummaryRow('TOTAL BAYAR', formatIDR(transaction.grandTotal), true);

  y += 2;
  printSummaryRow('Metode Pembayaran', transaction.paymentMethod);
  printSummaryRow('Uang Dibayar', formatIDR(transaction.cashReceived));
  if (transaction.paymentMethod === 'Tunai') {
    printSummaryRow('Kembalian', formatIDR(transaction.change), true);
  }
  if (transaction.referenceNo) {
    printSummaryRow('No. Referensi', transaction.referenceNo);
  }

  y += 10;
  doc.setDrawColor(226, 232, 240);
  doc.line(left, y, right, y);
  y += 6;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text('TERIMA KASIH ATAS KUNJUNGAN ANDA', 105, y, { align: 'center' });
  y += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Barang yang sudah dibeli tidak dapat ditukar atau dikembalikan.',
    105,
    y,
    { align: 'center' }
  );

  doc.save(`Nota-${transaction.receiptNo}-A4.pdf`);
}

export async function downloadShiftReportPdf(
  transactions: Transaction[],
  dateKey: string,
  summary: {
    totalSales: number;
    totalProfit: number;
    txCount: number;
    totalItems: number;
    byMethod: Record<PaymentMethod, { count: number; total: number }>;
  }
): Promise<void> {
  const logo = await loadLogoDataUrl();
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const left = 16;
  const right = 194;
  let y = 16;

  if (logo) {
    const w = 20;
    const h = w * logo.aspectRatio;
    doc.addImage(logo.dataUrl, 'JPEG', left, y, w, h);
  }

  const textX = logo ? left + 25 : left;
  doc.setTextColor(11, 30, 56);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('LAPORAN PENJUALAN HARIAN - SIBS MART', textX, y + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Mini Market Pesantren Situwangi · Tanggal: ${dateKey}`,
    textX,
    y + 12
  );

  y += Math.max(24, logo ? 20 * logo.aspectRatio + 4 : 24);

  // Summary metrics bar
  doc.setFillColor(239, 246, 255);
  doc.rect(left, y, right - left, 18, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 58, 138);
  doc.text('TOTAL PENJUALAN', left + 4, y + 6);
  doc.text('LABA KOTOR', left + 56, y + 6);
  doc.text('TUNAI', left + 106, y + 6);
  doc.text('NON-TUNAI (QRIS/KARTU)', left + 144, y + 6);

  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(formatIDR(summary.totalSales), left + 4, y + 13);
  doc.text(formatIDR(summary.totalProfit), left + 56, y + 13);
  doc.text(formatIDR(summary.byMethod.Tunai.total), left + 106, y + 13);
  doc.text(
    formatIDR(summary.byMethod.QRIS.total + summary.byMethod['Debit/Kartu'].total),
    left + 144,
    y + 13
  );

  y += 24;

  // Transactions Table Header
  doc.setFillColor(11, 30, 56);
  doc.rect(left, y, right - left, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text('No. Struk', left + 3, y + 5.2);
  doc.text('Metode', left + 44, y + 5.2);
  doc.text('Item', left + 74, y + 5.2);
  doc.text('Total Bayar', right - 34, y + 5.2, { align: 'right' });
  doc.text('Laba', right - 3, y + 5.2, { align: 'right' });
  y += 8;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);

  for (const tx of transactions) {
    if (y > 272) {
      doc.addPage();
      y = 18;
    }

    const itemSummary = tx.items.map((i) => `${i.name} (${i.qty})`).join(', ');
    const wrappedItems = doc.splitTextToSize(itemSummary, 64) as string[];
    const rowH = Math.max(7, wrappedItems.length * 4 + 2.5);

    doc.setTextColor(15, 23, 42);
    doc.text(tx.receiptNo, left + 3, y + 4.5);
    doc.text(tx.paymentMethod, left + 44, y + 4.5);
    doc.text(wrappedItems, left + 74, y + 4.5);
    doc.text(formatIDR(tx.grandTotal), right - 34, y + 4.5, { align: 'right' });
    doc.text(formatIDR(tx.profit), right - 3, y + 4.5, { align: 'right' });

    y += rowH;
    doc.setDrawColor(241, 245, 249);
    doc.line(left, y, right, y);
  }

  doc.save(`Laporan-Shift-SIBS-Mart-${dateKey}.pdf`);
}
