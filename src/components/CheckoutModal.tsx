import React, { useEffect, useRef, useState } from 'react';
import { Banknote, CreditCard, QrCode, X } from 'lucide-react';
import { PaymentMethod } from '../types/pos';
import { formatIDR } from '../utils/format';

interface CheckoutModalProps {
  isOpen: boolean;
  grandTotal: number;
  totalItems: number;
  onClose: () => void;
  onConfirmPayment: (params: {
    paymentMethod: PaymentMethod;
    cashReceived: number;
    referenceNo?: string;
  }) => void;
}

export function CheckoutModal({
  isOpen,
  grandTotal,
  totalItems,
  onClose,
  onConfirmPayment,
}: CheckoutModalProps) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Tunai');
  const [cashInput, setCashInput] = useState<string>('');
  const [referenceNo, setReferenceNo] = useState<string>('');
  const cashInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setPaymentMethod('Tunai');
      setCashInput(String(grandTotal));
      setReferenceNo('');
      setTimeout(() => {
        cashInputRef.current?.focus();
        cashInputRef.current?.select();
      }, 40);
    }
  }, [isOpen, grandTotal]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const parsedCash = parseInt(cashInput.replace(/\D/g, ''), 10) || 0;
  const change = parsedCash - grandTotal;
  const isCashValid = paymentMethod !== 'Tunai' || parsedCash >= grandTotal;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCashValid) return;
    onConfirmPayment({
      paymentMethod,
      cashReceived: paymentMethod === 'Tunai' ? parsedCash : grandTotal,
      referenceNo: paymentMethod !== 'Tunai' ? referenceNo : undefined,
    });
  };

  const quickCashOptions = [
    { label: 'Uang Pas', value: grandTotal },
    { label: 'Rp 20.000', value: 20000 },
    { label: 'Rp 50.000', value: 50000 },
    { label: 'Rp 100.000', value: 100000 },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2
              id="checkout-modal-title"
              className="text-base font-bold text-slate-900"
            >
              Pembayaran Transaksi
            </h2>
            <p className="text-xs text-slate-500 tabular-nums">
              {totalItems} unit barang
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal pembayaran"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          {/* Total Tagihan Banner */}
          <div className="bg-[#0B1E38] text-white rounded-xl p-4 flex items-center justify-between">
            <span className="text-xs font-semibold text-blue-200">
              Total Tagihan
            </span>
            <span className="text-2xl font-extrabold tabular-nums">
              {formatIDR(grandTotal)}
            </span>
          </div>

          {/* Payment Method Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              Metode Pembayaran
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'Tunai', label: 'Tunai', icon: Banknote },
                  { id: 'QRIS', label: 'QRIS', icon: QrCode },
                  { id: 'Debit/Kartu', label: 'Debit / Kartu', icon: CreditCard },
                ] as const
              ).map((method) => {
                const Icon = method.icon;
                const active = paymentMethod === method.id;
                return (
                  <button
                    key={method.id}
                    type="button"
                    onClick={() => {
                      setPaymentMethod(method.id);
                      if (method.id === 'Tunai') {
                        setTimeout(() => cashInputRef.current?.focus(), 20);
                      }
                    }}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      active
                        ? 'bg-blue-50 border-blue-600 text-blue-800'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="whitespace-nowrap">{method.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tunai Payment Section */}
          {paymentMethod === 'Tunai' ? (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="cash-received-input"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Uang Tunai Diterima (Rp)
                </label>
                <input
                  ref={cashInputRef}
                  id="cash-received-input"
                  type="number"
                  min={0}
                  step={500}
                  value={cashInput}
                  onChange={(e) => setCashInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-lg font-bold font-mono text-slate-900 bg-slate-50 border border-slate-300 rounded-xl tabular-nums focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {quickCashOptions.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setCashInput(String(opt.value))}
                    className={`py-2 px-2.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                      parsedCash === opt.value
                        ? 'bg-[#0B1E38] border-[#0B1E38] text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div
                className={`p-3.5 rounded-xl border flex items-center justify-between ${
                  change >= 0
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                <span className="text-xs font-semibold">
                  {change >= 0 ? 'Kembalian' : 'Uang Kurang'}
                </span>
                <span className="text-lg font-extrabold tabular-nums">
                  {formatIDR(Math.abs(change))}
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                Pastikan pembayaran{' '}
                <strong className="font-bold text-slate-900">
                  {paymentMethod}
                </strong>{' '}
                sebesar{' '}
                <strong className="font-bold text-slate-900 tabular-nums">
                  {formatIDR(grandTotal)}
                </strong>{' '}
                telah berhasil diverifikasi di mesin EDC atau layar QRIS.
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="payment-ref-input"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Nomor Referensi / Approval (Opsional)
                </label>
                <input
                  id="payment-ref-input"
                  type="text"
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  placeholder="Contoh: REF-102938"
                  className="w-full px-3.5 py-2 text-sm font-mono text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>
          )}

          {/* Footer Buttons */}
          <div className="pt-2 flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-3 text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 cursor-pointer"
            >
              Batal (Esc)
            </button>
            <button
              type="submit"
              disabled={!isCashValid}
              className="flex-1 py-3 px-4 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-xl transition-colors cursor-pointer"
            >
              Selesaikan Pembayaran &amp; Cetak Struk
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
