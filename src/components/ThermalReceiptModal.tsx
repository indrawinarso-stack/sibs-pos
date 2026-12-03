import { useEffect, useState } from 'react';
import { FileDown, FileText, Printer, Receipt, X } from 'lucide-react';
import { Transaction } from '../types/pos';
import { formatDateTimeID, formatIDR } from '../utils/format';
import { PrintFormat, downloadReceiptPdf } from '../utils/pdf';

interface ThermalReceiptModalProps {
  transaction: Transaction | null;
  cashierName?: string;
  onClose: () => void;
}

export function ThermalReceiptModal({
  transaction,
  cashierName = 'Shift Utama',
  onClose,
}: ThermalReceiptModalProps) {
  const [printFormat, setPrintFormat] = useState<PrintFormat>('thermal80');
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  useEffect(() => {
    if (!transaction) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [transaction, onClose]);

  if (!transaction) return null;

  const handleSavePdf = async () => {
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await downloadReceiptPdf(transaction, printFormat, cashierName);
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
    >
      {/* Dynamic @page size rule synced with selected format */}
      <style>
        {printFormat === 'thermal80'
          ? '@media print { @page { size: 80mm auto; margin: 0; } }'
          : '@media print { @page { size: A4 portrait; margin: 10mm; } }'}
      </style>

      <div
        className={`bg-slate-100 border border-blue-100 rounded-2xl w-full overflow-hidden shadow-2xl transition-all ${
          printFormat === 'a4' ? 'max-w-2xl' : 'max-w-md'
        }`}
      >
        {/* Modal Header */}
        <div className="px-5 py-3.5 bg-white border-b border-slate-200 flex items-center justify-between gap-3">
          <h2
            id="receipt-modal-title"
            className="text-sm font-bold text-slate-900"
          >
            {printFormat === 'thermal80'
              ? 'Pratinjau Struk Thermal (80mm)'
              : 'Pratinjau Nota Penjualan (A4 / PDF)'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup struk"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Format Selection Bar (Thermal 80mm vs Nota A4 / PDF) */}
        <div className="px-5 py-2.5 bg-blue-50/70 border-b border-blue-100 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700">
            Pilih Format Cetak / PDF:
          </span>
          <div className="flex items-center gap-1 p-1 bg-white border border-blue-100 rounded-xl">
            <button
              type="button"
              onClick={() => setPrintFormat('thermal80')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                printFormat === 'thermal80'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <Receipt className="w-3.5 h-3.5 shrink-0" />
              <span>Thermal 80mm</span>
            </button>
            <button
              type="button"
              onClick={() => setPrintFormat('a4')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                printFormat === 'a4'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span>Nota A4 (PDF)</span>
            </button>
          </div>
        </div>

        {/* Printable Document Preview */}
        <div className="p-5 flex justify-center max-h-[62vh] overflow-y-auto bg-[#EFF6FF]/60">
          {printFormat === 'thermal80' ? (
            /* 80mm Thermal Receipt Preview */
            <div
              id="thermal-receipt-print"
              data-print-format="thermal80"
              className="w-[302px] bg-white text-slate-950 font-mono text-[11px] leading-relaxed p-4 border border-slate-200 shadow-sm h-fit"
            >
              <div className="text-center space-y-0.5 pb-2.5 border-b border-dashed border-slate-400">
                <img
                  src="/assets/aistudio/logo_SIBS-mart_07e37887.jpeg"
                  alt="SIBS Mart"
                  className="w-16 h-auto mx-auto mb-1.5 object-contain grayscale contrast-125"
                />
                <div className="text-sm font-bold tracking-tight">
                  SIBS MART
                </div>
                <div>Mini Market Pesantren Situwangi</div>
              </div>

              <div className="py-2 space-y-0.5 border-b border-dashed border-slate-400">
                <div className="flex justify-between">
                  <span>No. Struk</span>
                  <span className="font-semibold">{transaction.receiptNo}</span>
                </div>
                <div className="flex justify-between">
                  <span>Waktu</span>
                  <span>{formatDateTimeID(transaction.createdAt)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Kasir</span>
                  <span>{cashierName}</span>
                </div>
              </div>

              <div className="py-2.5 space-y-2 border-b border-dashed border-slate-400">
                {transaction.items.map((item, idx) => (
                  <div key={`${item.productId}-${idx}`} className="space-y-0.5">
                    <div className="font-semibold">{item.name}</div>
                    <div className="flex justify-between tabular-nums">
                      <span>
                        {item.qty} {item.unit} x {formatIDR(item.sellPrice)}
                      </span>
                      <span>{formatIDR(item.sellPrice * item.qty)}</span>
                    </div>
                    {item.discount > 0 && (
                      <div className="flex justify-between text-slate-600 tabular-nums">
                        <span> Diskon Item</span>
                        <span>-{formatIDR(item.discount)}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="py-2.5 space-y-1 border-b border-dashed border-slate-400 tabular-nums">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatIDR(transaction.subtotal)}</span>
                </div>
                {transaction.totalDiscount > 0 && (
                  <div className="flex justify-between">
                    <span>Total Diskon</span>
                    <span>-{formatIDR(transaction.totalDiscount)}</span>
                  </div>
                )}
                {transaction.ppnEnabled && (
                  <div className="flex justify-between">
                    <span>PPN (11%)</span>
                    <span>{formatIDR(transaction.taxAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-xs font-bold pt-1 border-t border-dotted border-slate-300">
                  <span>TOTAL</span>
                  <span>{formatIDR(transaction.grandTotal)}</span>
                </div>
              </div>

              <div className="py-2.5 space-y-1 border-b border-dashed border-slate-400 tabular-nums">
                <div className="flex justify-between">
                  <span>Metode</span>
                  <span className="font-semibold">
                    {transaction.paymentMethod}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Dibayar</span>
                  <span>{formatIDR(transaction.cashReceived)}</span>
                </div>
                {transaction.paymentMethod === 'Tunai' && (
                  <div className="flex justify-between font-bold">
                    <span>Kembalian</span>
                    <span>{formatIDR(transaction.change)}</span>
                  </div>
                )}
                {transaction.referenceNo && (
                  <div className="flex justify-between">
                    <span>Ref</span>
                    <span>{transaction.referenceNo}</span>
                  </div>
                )}
              </div>

              <div className="pt-3 text-center space-y-0.5 text-[10px] text-slate-600">
                <div className="font-semibold text-slate-900">
                  TERIMA KASIH ATAS KUNJUNGAN ANDA
                </div>
                <div>Barang yang sudah dibeli</div>
                <div>tidak dapat ditukar/dikembalikan</div>
              </div>
            </div>
          ) : (
            /* A4 Invoice / Nota PDF Preview */
            <div
              id="thermal-receipt-print"
              data-print-format="a4"
              className="w-full max-w-[590px] bg-white text-slate-900 p-6 border border-blue-100 shadow-sm space-y-5 h-fit"
            >
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-blue-100">
                <div className="flex items-center gap-3">
                  <img
                    src="/assets/aistudio/logo_SIBS-mart_07e37887.jpeg"
                    alt="SIBS Mart"
                    className="h-16 w-auto object-contain shrink-0"
                  />
                  <div>
                    <div className="text-base font-extrabold text-[#0B1E38]">
                      SIBS MART
                    </div>
                    <div className="text-xs text-slate-500">
                      Mini Market Pesantren Situwangi
                    </div>
                  </div>
                </div>
                <div className="text-right text-xs space-y-0.5 tabular-nums">
                  <div className="text-sm font-extrabold text-blue-600">
                    NOTA PENJUALAN
                  </div>
                  <div className="font-mono font-semibold text-slate-800">
                    {transaction.receiptNo}
                  </div>
                  <div className="text-slate-500">
                    {formatDateTimeID(transaction.createdAt)}
                  </div>
                  <div className="text-slate-500">Kasir: {cashierName}</div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-blue-50 text-blue-900 border-b border-blue-100">
                      <th className="py-2 px-2.5 font-bold">Produk</th>
                      <th className="py-2 px-2.5 text-right font-bold">Qty</th>
                      <th className="py-2 px-2.5 text-right font-bold">Harga</th>
                      <th className="py-2 px-2.5 text-right font-bold">Diskon</th>
                      <th className="py-2 px-2.5 text-right font-bold">
                        Subtotal
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transaction.items.map((item, idx) => {
                      const lineNet = Math.max(
                        0,
                        item.sellPrice * item.qty - item.discount
                      );
                      return (
                        <tr key={`${item.productId}-${idx}`}>
                          <td className="py-2 px-2.5 font-semibold text-slate-900">
                            {item.name}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                            {item.qty} {item.unit}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                            {formatIDR(item.sellPrice)}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                            {item.discount > 0
                              ? `-${formatIDR(item.discount)}`
                              : '-'}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                            {formatIDR(lineNet)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end pt-2 border-t border-slate-200">
                <div className="w-full max-w-xs space-y-1.5 text-xs tabular-nums">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span>{formatIDR(transaction.subtotal)}</span>
                  </div>
                  {transaction.totalDiscount > 0 && (
                    <div className="flex justify-between text-blue-700">
                      <span>Total Diskon Item</span>
                      <span>-{formatIDR(transaction.totalDiscount)}</span>
                    </div>
                  )}
                  {transaction.ppnEnabled && (
                    <div className="flex justify-between text-slate-600">
                      <span>Pajak PPN (11%)</span>
                      <span>{formatIDR(transaction.taxAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm font-extrabold text-[#0B1E38] pt-1.5 border-t border-blue-100">
                    <span>TOTAL BAYAR</span>
                    <span>{formatIDR(transaction.grandTotal)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600 pt-1">
                    <span>Metode ({transaction.paymentMethod})</span>
                    <span>{formatIDR(transaction.cashReceived)}</span>
                  </div>
                  {transaction.paymentMethod === 'Tunai' && (
                    <div className="flex justify-between font-bold text-slate-900">
                      <span>Kembalian</span>
                      <span>{formatIDR(transaction.change)}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 text-center text-[11px] text-slate-500">
                <span className="font-semibold text-slate-700">
                  Terima kasih atas kunjungan Anda.
                </span>{' '}
                Barang yang sudah dibeli tidak dapat ditukar atau dikembalikan.
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions: Print & Save as PDF */}
        <div className="px-5 py-3.5 bg-white border-t border-slate-200 flex flex-wrap sm:flex-nowrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 py-2.5 px-4 bg-[#0B1E38] hover:bg-blue-950 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span>
              {printFormat === 'thermal80'
                ? 'Cetak (80mm)'
                : 'Cetak (A4)'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleSavePdf}
            disabled={isExportingPdf}
            className="flex-1 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <FileDown className="w-4 h-4 shrink-0" />
            <span>
              {isExportingPdf
                ? 'Membuat PDF...'
                : printFormat === 'thermal80'
                  ? 'Simpan PDF (80mm)'
                  : 'Simpan PDF (A4)'}
            </span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold rounded-xl whitespace-nowrap cursor-pointer"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}
