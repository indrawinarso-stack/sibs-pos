import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Cloud,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  LogOut,
  RefreshCw,
  User,
} from 'lucide-react';

interface AuthGateProps {
  authReady: boolean;
  hasGoogleAuth: boolean;
  googleEmail: string | null;
  unauthorizedEmail: string | null;
  isAuthenticated: boolean;
  defaultUsername: string;
  storeLoading: boolean;
  authError: string | null;
  isSubmitting: boolean;
  onGoogleSignIn: () => Promise<boolean>;
  onGoogleSignOut: () => Promise<void>;
  onLogin: (username: string, password: string) => Promise<boolean>;
}

export function AuthGate({
  authReady,
  hasGoogleAuth,
  googleEmail,
  unauthorizedEmail,
  isAuthenticated,
  defaultUsername,
  storeLoading,
  authError,
  isSubmitting,
  onGoogleSignIn,
  onGoogleSignOut,
  onLogin,
}: AuthGateProps) {
  const [usernameInput, setUsernameInput] = useState(
    defaultUsername || 'kasir 01'
  );
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (defaultUsername) {
      setUsernameInput(defaultUsername);
    }
  }, [defaultUsername]);

  if (!authReady || (hasGoogleAuth && !unauthorizedEmail && storeLoading)) {
    return (
      <div className="min-h-screen bg-[#EFF6FF] flex items-center justify-center p-4">
        <div className="bg-white border border-blue-100 rounded-2xl p-8 max-w-sm w-full text-center space-y-4 shadow-sm">
          <img
            src="/assets/aistudio/logo_SIBS-mart_07e37887.jpeg"
            alt="SIBS Mart"
            className="h-32 w-auto mx-auto object-contain"
          />
          <div className="flex items-center justify-center gap-2 text-xs font-semibold text-slate-600">
            <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
            <span>Menghubungkan ke cloud database SIBS Mart...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!hasGoogleAuth) {
    return (
      <div className="min-h-screen bg-[#EFF6FF] flex items-center justify-center p-4">
        <div className="bg-white border border-blue-100 rounded-2xl p-8 max-w-md w-full space-y-6 shadow-sm">
          <div className="text-center space-y-3">
            <img
              src="/assets/aistudio/logo_SIBS-mart_07e37887.jpeg"
              alt="SIBS Mart Mini Market Pesantren Situwangi"
              className="h-40 w-auto mx-auto object-contain"
            />
            <div className="space-y-1">
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
                Sistem Kasir SIBS Mart
              </h1>
              <p className="text-xs text-slate-500 leading-relaxed">
                Hubungkan perangkat ke Firebase Cloud Database agar katalog
                produk, stok, dan transaksi selalu sinkron otomatis di semua
                perangkat.
              </p>
            </div>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 leading-relaxed">
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void onGoogleSignIn()}
            className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
          >
            <Cloud className="w-4 h-4" />
            {isSubmitting ? 'Menghubungkan...' : 'Masuk dengan Google (Cloud Sync)'}
          </button>

          <p className="text-[11px] text-center text-slate-500 leading-relaxed">
            Gunakan akun Google pemilik toko (<span className="font-semibold text-slate-700">amanstore231@gmail.com</span>) atau email staf yang sudah didaftarkan.
          </p>
        </div>
      </div>
    );
  }

  if (unauthorizedEmail) {
    return (
      <div className="min-h-screen bg-[#EFF6FF] flex items-center justify-center p-4">
        <div className="bg-white border border-blue-100 rounded-2xl p-8 max-w-md w-full space-y-5 shadow-sm text-center">
          <img
            src="/assets/aistudio/logo_SIBS-mart_07e37887.jpeg"
            alt="SIBS Mart"
            className="h-32 w-auto mx-auto object-contain"
          />
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-left space-y-2">
            <div className="flex items-center gap-2 text-amber-900 text-xs font-bold">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Email Google Belum Terdaftar</span>
            </div>
            <p className="text-xs text-amber-800 leading-relaxed">
              Akun <span className="font-bold">{unauthorizedEmail}</span> belum
              memiliki akses ke toko SIBS Mart. Minta pemilik toko (
              <span className="font-semibold">amanstore231@gmail.com</span>)
              menambahkan email ini pada menu{' '}
              <span className="font-semibold">Akun Kasir &amp; Sinkronisasi</span>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onGoogleSignOut()}
            className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Ganti Akun Google
          </button>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      await onLogin(usernameInput, passwordInput);
    };

    return (
      <div className="min-h-screen bg-[#EFF6FF] flex items-center justify-center p-4">
        <div className="bg-white border border-blue-100 rounded-2xl p-8 max-w-md w-full space-y-6 shadow-sm">
          <div className="text-center space-y-3">
            <img
              src="/assets/aistudio/logo_SIBS-mart_07e37887.jpeg"
              alt="SIBS Mart Mini Market Pesantren Situwangi"
              className="h-40 w-auto mx-auto object-contain"
            />
            <div className="space-y-1">
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
                Sistem Kasir SIBS Mart
              </h1>
              <p className="text-xs text-slate-500 leading-relaxed">
                Masuk dengan username dan password kasir untuk mengakses
                terminal kasir dan sinkronisasi stok real-time.
              </p>
            </div>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {authError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="login-username"
                className="block text-xs font-semibold text-slate-700"
              >
                Username Kasir
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-username"
                  type="text"
                  required
                  autoComplete="username"
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  placeholder="kasir 01"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-slate-700"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoFocus
                  autoComplete="current-password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Masukkan password"
                  className="w-full pl-10 pr-10 py-2.5 text-sm font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? 'Sembunyikan password' : 'Lihat password'
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              {isSubmitting ? 'Memproses...' : 'Masuk Kasir'}
            </button>
          </form>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
            <span className="truncate">
              Cloud: <span className="font-semibold text-slate-700">{googleEmail}</span>
            </span>
            <button
              type="button"
              onClick={() => void onGoogleSignOut()}
              className="text-blue-600 hover:text-blue-800 font-semibold whitespace-nowrap cursor-pointer"
            >
              Ganti Akun
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
