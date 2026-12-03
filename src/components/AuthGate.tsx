import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, LogIn, RefreshCw, ShieldCheck, User } from 'lucide-react';

interface AuthGateProps {
  authReady: boolean;
  isAuthenticated: boolean;
  needsSetup: boolean;
  defaultUsername: string;
  storeLoading: boolean;
  authError: string | null;
  isSubmitting: boolean;
  onSetup: (username: string, password: string) => Promise<boolean>;
  onLogin: (username: string, password: string) => Promise<boolean>;
}

export function AuthGate({
  authReady,
  isAuthenticated,
  needsSetup,
  defaultUsername,
  storeLoading,
  authError,
  isSubmitting,
  onSetup,
  onLogin,
}: AuthGateProps) {
  const [usernameInput, setUsernameInput] = useState(defaultUsername || 'kasir 01');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (defaultUsername) {
      setUsernameInput(defaultUsername);
    }
  }, [defaultUsername]);

  if (!authReady || (isAuthenticated && storeLoading)) {
    return (
      <div className="min-h-screen bg-[#EFF6FF] flex items-center justify-center p-4">
        <div className="bg-white border border-blue-100 rounded-2xl p-8 max-w-sm w-full text-center space-y-4">
          <img
            src="/assets/aistudio/logo_SIBS-mart_07e37887.jpeg"
            alt="SIBS Mart"
            className="h-32 w-auto mx-auto object-contain"
          />
          <div className="flex items-center justify-center gap-2 text-xs font-semibold text-slate-600">
            <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
            <span>Menghubungkan ke server SIBS Mart...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (needsSetup) {
        await onSetup(usernameInput, passwordInput);
      } else {
        await onLogin(usernameInput, passwordInput);
      }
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
                {needsSetup
                  ? 'Aktivasi pertama: tetapkan username dan password kasir untuk mengamankan terminal kasir serta sinkronisasi antar perangkat.'
                  : 'Masuk dengan username dan password kasir untuk mengakses terminal kasir dan sinkronisasi stok real-time.'}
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
                {needsSetup ? 'Buat Password Kasir' : 'Password'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoFocus
                  autoComplete={needsSetup ? 'new-password' : 'current-password'}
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
              {needsSetup ? (
                <ShieldCheck className="w-4 h-4" />
              ) : (
                <LogIn className="w-4 h-4" />
              )}
              {isSubmitting
                ? 'Memproses...'
                : needsSetup
                  ? 'Aktifkan & Masuk Kasir'
                  : 'Masuk Kasir'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return null;
}
