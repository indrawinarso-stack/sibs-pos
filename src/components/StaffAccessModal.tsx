import React, { useEffect, useState } from 'react';
import { KeyRound, LogOut, RefreshCw, X } from 'lucide-react';

interface StaffAccessModalProps {
  isOpen: boolean;
  username: string;
  envManaged: boolean;
  onClose: () => void;
  onChangePassword: (params: {
    currentPassword: string;
    newUsername: string;
    newPassword: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onSignOut: () => void;
}

export function StaffAccessModal({
  isOpen,
  username,
  envManaged,
  onClose,
  onChangePassword,
  onSignOut,
}: StaffAccessModalProps) {
  const [newUsername, setNewUsername] = useState(username);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setNewUsername(username);
      setCurrentPassword('');
      setNewPassword('');
      setError(null);
      setIsSaving(false);
    }
  }, [isOpen, username]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSaving(true);
    try {
      const res = await onChangePassword({
        currentPassword,
        newUsername,
        newPassword,
      });
      if (res.ok) {
        onClose();
      } else {
        setError(res.error ?? 'Gagal memperbarui kredensial.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-access-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-blue-700" />
            <h2
              id="staff-access-title"
              className="text-base font-bold text-slate-900"
            >
              Akun Kasir &amp; Sinkronisasi
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-slate-500">
                Kasir Aktif
              </div>
              <div className="text-sm font-bold text-slate-900 truncate">
                {username}
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="px-3 py-1.5 text-xs font-semibold text-red-600 bg-white border border-slate-200 hover:bg-red-50 rounded-lg inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Keluar
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-blue-50/80 border border-blue-200 flex items-start gap-2.5 text-xs text-blue-950">
            <RefreshCw className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Semua perangkat yang masuk ke aplikasi ini terhubung langsung ke
              server SIBS Mart dan menerima pembaruan daftar produk, stok, serta
              transaksi secara otomatis.
            </p>
          </div>

          {!envManaged ? (
            <form onSubmit={handleSubmit} className="space-y-3 pt-1">
              <h3 className="text-xs font-bold text-slate-900">
                Ubah Username / Password Kasir
              </h3>

              {error && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-600">
                  Username
                </label>
                <input
                  type="text"
                  required
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="w-full px-3 py-2 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-600">
                  Password Saat Ini
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3 py-2 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-600">
                  Password Baru
                </label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600"
                />
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="w-full py-2.5 px-4 bg-[#0B1E38] hover:bg-blue-950 disabled:bg-slate-300 text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                {isSaving ? 'Menyimpan...' : 'Simpan Perubahan Akun'}
              </button>
            </form>
          ) : (
            <p className="text-[11px] text-slate-500">
              Username dan password dikelola melalui pengaturan Secrets server
              (`KASIR_USERNAME` / `KASIR_PASSWORD`).
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
