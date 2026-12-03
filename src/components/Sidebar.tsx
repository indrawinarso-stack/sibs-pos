import { useState } from 'react';
import {
  BarChart3,
  Clock,
  LogOut,
  Menu,
  Package,
  ShoppingCart,
  UserCog,
  Wifi,
  X,
} from 'lucide-react';
import { AppView } from '../types/pos';

interface SidebarProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  heldCount: number;
  lowStockCount: number;
  username: string;
  onOpenHeldCarts: () => void;
  onOpenStaffAccess: () => void;
  onSignOut: () => void;
}

export function Sidebar({
  activeView,
  onChangeView,
  heldCount,
  lowStockCount,
  username,
  onOpenHeldCarts,
  onOpenStaffAccess,
  onSignOut,
}: SidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelectView = (view: AppView) => {
    onChangeView(view);
    setMobileOpen(false);
  };

  const navContent = (
    <div className="flex flex-col h-full bg-[#0B1E38] text-white select-none">
      {/* Top White Brand Block with 1.5x Larger SIBS Mart Logo */}
      <div className="bg-white px-4 py-3.5 border-b border-blue-100 flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => handleSelectView('cashier')}
          aria-label="SIBS Mart — Kembali ke Kasir"
          className="flex items-center shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 rounded-md"
        >
          <img
            src="/assets/aistudio/logo_SIBS-mart_07e37887.jpeg"
            alt="SIBS Mart Mini Market Pesantren Situwangi"
            className="h-[72px] w-auto object-contain shrink-0"
          />
        </button>
        <span className="text-[11px] font-bold tracking-wider text-slate-600 uppercase whitespace-nowrap shrink-0">
          KASIR
        </span>
      </div>

      {/* Navigation Links */}
      <nav
        aria-label="Navigasi Utama"
        className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto"
      >
        <button
          type="button"
          onClick={() => handleSelectView('cashier')}
          className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-3 transition-colors whitespace-nowrap cursor-pointer ${
            activeView === 'cashier'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
          }`}
        >
          <ShoppingCart className="w-4 h-4 shrink-0" />
          <span>Kasir (POS)</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectView('inventory')}
          className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-between gap-2 transition-colors whitespace-nowrap cursor-pointer ${
            activeView === 'inventory'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
          }`}
        >
          <span className="flex items-center gap-3 min-w-0">
            <Package className="w-4 h-4 shrink-0" />
            <span className="truncate">Inventaris &amp; Stok</span>
          </span>
          {lowStockCount > 0 && (
            <span className="text-xs font-bold text-amber-300 tabular-nums shrink-0">
              ({lowStockCount})
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => handleSelectView('report')}
          className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-3 transition-colors whitespace-nowrap cursor-pointer ${
            activeView === 'report'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
          }`}
        >
          <BarChart3 className="w-4 h-4 shrink-0" />
          <span>Laporan Shift</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenHeldCarts();
            setMobileOpen(false);
          }}
          className="w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-between gap-2 text-blue-100/80 hover:bg-white/10 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
        >
          <span className="flex items-center gap-3 min-w-0">
            <Clock className="w-4 h-4 shrink-0" />
            <span className="truncate">Antrean Tertahan</span>
          </span>
          <span
            className={`text-xs font-bold tabular-nums shrink-0 ${
              heldCount > 0 ? 'text-amber-300' : 'text-blue-200/70'
            }`}
          >
            ({heldCount})
          </span>
        </button>
      </nav>

      {/* Bottom Status, Cashier Account & Sign Out */}
      <div className="p-3.5 border-t border-white/10 space-y-3 shrink-0">
        <div className="flex items-center gap-2 text-xs font-medium text-sky-300 px-1">
          <Wifi className="w-3.5 h-3.5 shrink-0" />
          <span>Online · Sinkron</span>
        </div>

        <button
          type="button"
          onClick={() => {
            onOpenStaffAccess();
            setMobileOpen(false);
          }}
          className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-white/10 transition-colors flex items-center justify-between gap-2 cursor-pointer"
        >
          <div className="min-w-0">
            <div className="text-sm font-bold text-white truncate">
              Kasir Aktif
            </div>
            <div className="text-xs text-blue-200/80 truncate">
              @{username}
            </div>
          </div>
          <UserCog className="w-4 h-4 text-blue-200/70 shrink-0" />
        </button>

        <button
          type="button"
          onClick={onSignOut}
          className="w-full py-2.5 px-3 bg-white hover:bg-blue-50 text-slate-900 text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Keluar</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Compact Header Bar */}
      <header className="lg:hidden sticky top-0 z-30 bg-white border-b border-blue-100 px-4 py-2 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => handleSelectView('cashier')}
          className="flex items-center gap-2.5 shrink-0 cursor-pointer"
        >
          <img
            src="/assets/aistudio/logo_SIBS-mart_07e37887.jpeg"
            alt="SIBS Mart"
            className="h-14 w-auto object-contain"
          />
          <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
            KASIR
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Buka menu navigasi"
          className="p-2 rounded-xl border border-blue-200 bg-blue-50 text-blue-900 hover:bg-blue-100 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>
      </header>

      {/* Mobile Slide-Over Sidebar Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full shadow-2xl z-10 flex flex-col">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Tutup menu"
              className="absolute top-3 right-3 z-20 p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            {navContent}
          </aside>
        </div>
      )}

      {/* Desktop Fixed Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-blue-950/10 flex-col">
        {navContent}
      </aside>
    </>
  );
}
