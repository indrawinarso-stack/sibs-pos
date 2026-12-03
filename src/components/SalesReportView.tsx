import { useMemo, useState } from 'react';
import { Download, FileDown, Printer, RotateCcw } from 'lucide-react';
import { PaymentMethod, Transaction } from '../types/pos';
import {
  exportTransactionsToCSV,
  formatIDR,
  formatTimeID,
  getLocalDateKey,
} from '../utils/format';
import { downloadShiftReportPdf } from '../utils/pdf';

interface SalesReportViewProps {
  transactions: Transaction[];
  isAdmin: boolean;
  onViewReceipt: (tx: Transaction) => void;
  onResetDemoData: () => void;
}

export function SalesReportView({
  transactions,
  isAdmin,
  onViewReceipt,
  onResetDemoData,
}: SalesReportViewProps) {
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getLocalDateKey(new Date())
  );
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const filteredTransactions = useMemo(() => {
    return transactions.filter(
      (tx) => getLocalDateKey(tx.createdAt) === selectedDate
    );
  }, [transactions, selectedDate]);

  const summary = useMemo(() => {
    let totalSales = 0;
    let totalProfit = 0;
    let totalItems = 0;

    const byMethod: Record<
      PaymentMethod,
      { count: number; total: number }
    > = {
      Tunai: { count: 0, total: 0 },
      QRIS: { count: 0, total: 0 },
      'Debit/Kartu': { count: 0, total: 0 },
    };

    for (const tx of filteredTransactions) {
      totalSales += tx.grandTotal;
      totalProfit += tx.profit;
      totalItems += tx.items.reduce((s, item) => s + item.qty, 0);
      byMethod[tx.paymentMethod].count += 1;
      byMethod[tx.paymentMethod].total += tx.grandTotal;
    }

    const txCount = filteredTransactions.length;
    const avgBasket = txCount > 0 ? Math.round(totalSales / txCount) : 0;
    const marginPercent =
      totalSales > 0 ? ((totalProfit / totalSales) * 100).toFixed(1) : '0.0';

    const nonCashTotal = byMethod.QRIS.total + byMethod['Debit/Kartu'].total;
    const nonCashCount = byMethod.QRIS.count + byMethod['Debit/Kartu'].count;

    return {
      totalSales,
      totalProfit,
      totalItems,
      txCount,
      avgBasket,
      marginPercent,
      byMethod,
      nonCashTotal,
      nonCashCount,
    };
  }, [filteredTransactions]);

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
            Laporan Shift &amp; Penjualan Harian
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Ringkasan omzet, laba kotor, dan rincian metode pembayaran per hari.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            aria-label="Pilih tanggal laporan"
            className="px-3 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600 cursor-pointer"
          />
          <button
            type="button"
            onClick={() =>
              exportTransactionsToCSV(filteredTransactions, selectedDate)
            }
            disabled={filteredTransactions.length === 0}
            className="px-4 py-2 bg-[#0B1E38] hover:bg-blue-950 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Ekspor CSV
          </button>
          <button
            type="button"
            onClick={() =>
              downloadShiftReportPdf(filteredTransactions, selectedDate, summary)
            }
            disabled={filteredTransactions.length === 0}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <FileDown className="w-4 h-4" />
            Ekspor PDF
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="px-3 py-2 bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 text-xs font-semibold rounded-xl flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Demo
            </button>
          )}
        </div>
      </div>

      {/* 4-Column KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-xs font-medium text-slate-500">
            Total Penjualan
          </div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
            {formatIDR(summary.totalSales)}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {summary.txCount} transaksi <span aria-hidden="true">·</span>{' '}
            {summary.totalItems} unit terjual
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-xs font-medium text-slate-500">
            Total Laba Kotor (Profit)
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 tabular-nums">
            {formatIDR(summary.totalProfit)}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            Margin bersih {summary.marginPercent}% dari omzet
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-xs font-medium text-slate-500">
            Tunai (Cash Drawer)
          </div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
            {formatIDR(summary.byMethod.Tunai.total)}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {summary.byMethod.Tunai.count} transaksi tunai
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-xs font-medium text-slate-500">
            Non-Tunai (QRIS &amp; Kartu)
          </div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
            {formatIDR(summary.nonCashTotal)}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {summary.nonCashCount} transaksi <span aria-hidden="true">·</span>{' '}
            Rata-rata {formatIDR(summary.avgBasket)}
          </div>
        </div>
      </div>

      {/* Breakdown by Payment Method */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h2 className="text-sm font-bold text-slate-900">
          Rincian Metode Pembayaran
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
          {(['Tunai', 'QRIS', 'Debit/Kartu'] as const).map((method) => {
            const data = summary.byMethod[method];
            const pct =
              summary.totalSales > 0
                ? Math.round((data.total / summary.totalSales) * 100)
                : 0;
            return (
              <div
                key={method}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900">{method}</span>
                  <span className="text-slate-500 tabular-nums">
                    {data.count} trx ({pct}%)
                  </span>
                </div>
                <div className="text-lg font-extrabold text-slate-900 tabular-nums">
                  {formatIDR(data.total)}
                </div>
                <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Transaction Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">
            Riwayat Transaksi ({filteredTransactions.length})
          </h2>
          <span className="text-xs text-slate-500 tabular-nums">
            Tanggal: {selectedDate}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500">
                <th className="py-3 px-4 whitespace-nowrap">No. Struk</th>
                <th className="py-3 px-4 whitespace-nowrap">Waktu</th>
                <th className="py-3 px-4">Barang Terjual</th>
                <th className="py-3 px-4 whitespace-nowrap">Metode</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  Total Bayar
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  Laba Kotor
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  Struk
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-4 text-center">
                    <p className="text-sm font-semibold text-slate-800">
                      Belum ada transaksi pada tanggal {selectedDate}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Transaksi yang diselesaikan dari layar Kasir akan tercatat
                      otomatis di sini.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {tx.receiptNo}
                    </td>
                    <td className="py-3 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                      {formatTimeID(tx.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-slate-700 max-w-md">
                      <div className="truncate">
                        {tx.items
                          .map((i) => `${i.name} (${i.qty} ${i.unit})`)
                          .join(', ')}
                      </div>
                      {(tx.totalDiscount > 0 || tx.ppnEnabled) && (
                        <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                          {tx.totalDiscount > 0 &&
                            `Diskon ${formatIDR(tx.totalDiscount)}`}
                          {tx.totalDiscount > 0 && tx.ppnEnabled && ' · '}
                          {tx.ppnEnabled && `PPN ${formatIDR(tx.taxAmount)}`}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-800 whitespace-nowrap">
                      {tx.paymentMethod}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatIDR(tx.grandTotal)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                      {formatIDR(tx.profit)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onViewReceipt(tx)}
                        className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Cetak
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirm Reset Demo Data Modal */}
      {confirmResetOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-xl">
            <h2 className="text-base font-bold text-slate-900">
              Reset ke Data Demo?
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Semua produk, stok, antrean tertahan, dan riwayat transaksi akan
              dikembalikan ke 12 produk contoh awal.
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="flex-1 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetDemoData();
                  setConfirmResetOpen(false);
                }}
                className="flex-1 py-2 text-xs font-bold text-white bg-[#0B1E38] hover:bg-blue-950 rounded-xl cursor-pointer"
              >
                Ya, Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
