import React, { useEffect, useState } from 'react';
import {
  KeyRound,
  LogOut,
  Plus,
  RefreshCw,
  Trash2,
  Users,
  X,
} from 'lucide-react';

interface StaffAccessModalProps {
  isOpen: boolean;
  username: string;
  googleEmail: string | null;
  isAdmin: boolean;
  staffEmails: string[];
  onClose: () => void;
  onChangePassword: (params: {
    currentPassword: string;
    newUsername: string;
    newPassword: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onUpdateStaffEmails: (
    emails: string[]
  ) => Promise<{ ok: boolean; error?: string }>;
  onSignOut: () => void;
  onGoogleSignOut: () => Promise<void>;
}

export function StaffAccessModal({
  isOpen,
  username,
  googleEmail,
  isAdmin,
  staffEmails,
  onClose,
  onChangePassword,
  onUpdateStaffEmails,
  onSignOut,
  onGoogleSignOut,
}: StaffAccessModalProps) {
  const [newUsername, setNewUsername] = useState(username);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [staffError, setStaffError] = useState<string | null>(null);
  const [isUpdatingStaff, setIsUpdatingStaff] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setNewUsername(username);
      setCurrentPassword('');
      setNewPassword('');
      setError(null);
      setIsSaving(false);
      setNewStaffEmail('');
      setStaffError(null);
      setIsUpdatingStaff(false);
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

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffError(null);
    const cleaned = newStaffEmail.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@')) {
      setStaffError('Masukkan alamat email Google yang valid.');
      return;
    }
    if (staffEmails.includes(cleaned)) {
      setStaffError('Email ini sudah terdaftar.');
      return;
    }
    if (staffEmails.length >= 20) {
      setStaffError('Maksimal 20 akun staf terdaftar.');
      return;
    }

    setIsUpdatingStaff(true);
    try {
      const res = await onUpdateStaffEmails([...staffEmails, cleaned]);
      if (res.ok) {
        setNewStaffEmail('');
      } else {
        setStaffError(res.error ?? 'Gagal menambahkan email staf.');
      }
    } finally {
      setIsUpdatingStaff(false);
    }
  };

  const handleRemoveStaff = async (emailToRemove: string) => {
    setStaffError(null);
    setIsUpdatingStaff(true);
    try {
      const next = staffEmails.filter((email) => email !== emailToRemove);
      const res = await onUpdateStaffEmails(next);
      if (!res.ok) {
        setStaffError(res.error ?? 'Gagal menghapus email staf.');
      }
    } finally {
      setIsUpdatingStaff(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-access-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md overflow-hidden shadow-xl my-auto">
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

        <div className="p-5 space-y-5 max-h-[82vh] overflow-y-auto">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-slate-500">
                  Kasir Aktif
                </div>
                <div className="text-sm font-bold text-slate-900 truncate">
                  {username}
                </div>
                {googleEmail && (
                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                    Cloud: {googleEmail}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="px-3 py-1.5 text-xs font-semibold text-blue-700 bg-white border border-slate-200 hover:bg-blue-50 rounded-lg inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Kunci Kasir
              </button>
            </div>

            <div className="pt-2 border-t border-slate-200 flex items-center justify-end">
              <button
                type="button"
                onClick={() => void onGoogleSignOut()}
                className="text-[11px] font-semibold text-red-600 hover:text-red-700 cursor-pointer"
              >
                Keluar dari Akun Google
              </button>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-blue-50/80 border border-blue-200 flex items-start gap-2.5 text-xs text-blue-950">
            <RefreshCw className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Semua perangkat yang masuk dengan akun Google terdaftar terhubung
              langsung ke Firebase Cloud dan menerima pembaruan daftar produk,
              stok, serta transaksi secara real-time.
            </p>
          </div>

          {isAdmin && (
            <div className="space-y-3 pt-1 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-700" />
                <h3 className="text-xs font-bold text-slate-900">
                  Akses Google Multi-Perangkat ({staffEmails.length}/20)
                </h3>
              </div>

              {staffError && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                  {staffError}
                </div>
              )}

              <form onSubmit={handleAddStaff} className="flex gap-2">
                <input
                  type="email"
                  value={newStaffEmail}
                  onChange={(e) => setNewStaffEmail(e.target.value)}
                  placeholder="Tambah email Gmail kasir lain..."
                  className="flex-1 min-w-0 px-3 py-2 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600"
                />
                <button
                  type="submit"
                  disabled={isUpdatingStaff}
                  className="px-3 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs font-bold rounded-xl inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah
                </button>
              </form>

              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                {staffEmails.map((email) => {
                  const isOwner = email === 'amanstore231@gmail.com';
                  return (
                    <div
                      key={email}
                      className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-medium text-slate-800 truncate">
                        {email}
                        {isOwner && (
                          <span className="ml-1.5 text-[10px] font-bold text-blue-700">
                            (Pemilik)
                          </span>
                        )}
                      </span>
                      {!isOwner && (
                        <button
                          type="button"
                          disabled={isUpdatingStaff}
                          onClick={() => void handleRemoveStaff(email)}
                          aria-label={`Hapus akses ${email}`}
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {isAdmin ? (
            <form
              onSubmit={handleSubmit}
              className="space-y-3 pt-3 border-t border-slate-100"
            >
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
              Pengaturan kredensial terminal &amp; daftar email staf dikelola
              oleh pemilik toko (amanstore231@gmail.com).
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
