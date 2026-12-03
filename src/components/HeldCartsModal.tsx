import React, { useEffect, useRef, useState } from 'react';
import { Play, Trash2, X } from 'lucide-react';
import { HeldCart } from '../types/pos';
import { formatIDR, formatTimeID } from '../utils/format';

interface HoldNoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmHold: (note: string) => void;
}

export function HoldNoteModal({
  isOpen,
  onClose,
  onConfirmHold,
}: HoldNoteModalProps) {
  const [note, setNote] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setNote('');
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirmHold(note);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hold-note-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm overflow-hidden shadow-xl">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h2 id="hold-note-title" className="text-sm font-bold text-slate-900">
            Tahan Transaksi
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="hold-note-input"
              className="block text-xs font-semibold text-slate-700"
            >
              Catatan Pelanggan (Opsional)
            </label>
            <input
              ref={inputRef}
              id="hold-note-input"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: Ibu jaket biru - ambil kecap"
              className="w-full px-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600"
            />
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex-1 py-2 px-4 text-xs font-bold text-white bg-[#0B1E38] hover:bg-blue-950 rounded-xl cursor-pointer"
            >
              Simpan ke Antrean
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface HeldCartsModalProps {
  isOpen: boolean;
  heldCarts: HeldCart[];
  onClose: () => void;
  onResume: (heldId: string) => void;
  onDelete: (heldId: string) => void;
}

export function HeldCartsModal({
  isOpen,
  heldCarts,
  onClose,
  onResume,
  onDelete,
}: HeldCartsModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="held-carts-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2
              id="held-carts-title"
              className="text-base font-bold text-slate-900"
            >
              Antrean Transaksi Tertahan
            </h2>
            <p className="text-xs text-slate-500">
              Lanjutkan transaksi pelanggan yang sempat dijeda.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup daftar antrean"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto divide-y divide-slate-100">
          {heldCarts.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-semibold text-slate-800">
                Tidak ada transaksi tertahan
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Tekan tombol Tahan (F4) di keranjang kasir untuk menyimpan sementara belanjaan pelanggan.
              </p>
            </div>
          ) : (
            heldCarts.map((held) => {
              const itemCount = held.items.reduce((sum, i) => sum + i.qty, 0);
              const netTotal = held.items.reduce(
                (sum, i) => sum + (i.sellPrice * i.qty - i.discount),
                0
              );
              const grandTotal = held.ppnEnabled
                ? netTotal + Math.round(netTotal * 0.11)
                : netTotal;

              return (
                <div
                  key={held.id}
                  className="p-4 flex items-center justify-between gap-4 hover:bg-slate-50/70"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {held.label}
                      </span>
                      <span className="text-xs text-slate-400 tabular-nums">
                        {formatTimeID(held.heldAt)}
                      </span>
                    </div>
                    {held.note && (
                      <p className="text-xs font-medium text-amber-800">
                        Catatan: {held.note}
                      </p>
                    )}
                    <p className="text-xs text-slate-500 truncate">
                      {itemCount} unit ·{' '}
                      {held.items.map((i) => `${i.name} (${i.qty})`).join(', ')}
                    </p>
                    <p className="text-sm font-bold text-slate-900 tabular-nums">
                      {formatIDR(grandTotal)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onResume(held.id);
                        onClose();
                      }}
                      className="px-3 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-lg flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Lanjutkan
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(held.id)}
                      aria-label={`Hapus ${held.label}`}
                      className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
