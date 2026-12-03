import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { CashierView } from './components/CashierView';
import { CheckoutModal } from './components/CheckoutModal';
import { HeldCartsModal, HoldNoteModal } from './components/HeldCartsModal';
import { InventoryView } from './components/InventoryView';
import { SalesReportView } from './components/SalesReportView';
import { StaffAccessModal } from './components/StaffAccessModal';
import { ThermalReceiptModal } from './components/ThermalReceiptModal';
import { Sidebar } from './components/Sidebar';
import { usePosStore } from './hooks/usePosStore';
import { AppView, Transaction } from './types/pos';

export default function App() {
  const {
    firebaseUser,
    googleEmail,
    unauthorizedEmail,
    isAdmin,
    isAuthenticated,
    authReady,
    defaultUsername,
    username,
    staffEmails,
    authError,
    isAuthSubmitting,
    storeLoading,
    signInWithGoogle,
    signOutGoogle,
    loginWithCredentials,
    changeCashierPassword,
    updateStaffEmails,
    signOutUser,
    products,
    cart,
    ppnEnabled,
    setPpnEnabled,
    heldCarts,
    transactions,
    stockLogs,
    toasts,
    dismissToast,
    cartSummary,
    lowStockCount,
    addToCart,
    addByBarcode,
    updateCartQty,
    updateCartDiscount,
    removeFromCart,
    clearCart,
    holdCurrentCart,
    resumeHeldCart,
    deleteHeldCart,
    completeCheckout,
    addProduct,
    updateProduct,
    deleteProduct,
    restockProduct,
    importProductsFromExcel,
    resetDemoData,
  } = usePosStore();

  const [activeView, setActiveView] = useState<AppView>('cashier');
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isHoldPromptOpen, setIsHoldPromptOpen] = useState(false);
  const [isHeldCartsOpen, setIsHeldCartsOpen] = useState(false);
  const [isStaffAccessOpen, setIsStaffAccessOpen] = useState(false);
  const [receiptTx, setReceiptTx] = useState<Transaction | null>(null);
  const [focusSearchTrigger, setFocusSearchTrigger] = useState(0);

  // Global keyboard shortcuts for fast cashier workflow
  useEffect(() => {
    if (!isAuthenticated) return;
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        if (activeView !== 'cashier') {
          setActiveView('cashier');
        }
        if (cart.length > 0 && !receiptTx) {
          setIsCheckoutOpen(true);
        }
      } else if (e.key === 'F4') {
        e.preventDefault();
        if (activeView === 'cashier' && cart.length > 0 && !isCheckoutOpen) {
          setIsHoldPromptOpen(true);
        }
      } else if (e.key === 'F8') {
        e.preventDefault();
        setIsHeldCartsOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [activeView, cart.length, isAuthenticated, isCheckoutOpen, receiptTx]);

  if (!authReady || !isAuthenticated || storeLoading) {
    return (
      <AuthGate
        authReady={authReady}
        hasGoogleAuth={Boolean(firebaseUser)}
        googleEmail={googleEmail}
        unauthorizedEmail={unauthorizedEmail}
        isAuthenticated={isAuthenticated}
        defaultUsername={defaultUsername}
        storeLoading={storeLoading}
        authError={authError}
        isSubmitting={isAuthSubmitting}
        onGoogleSignIn={signInWithGoogle}
        onGoogleSignOut={signOutGoogle}
        onLogin={loginWithCredentials}
      />
    );
  }

  const handleConfirmPayment = async (
    params: Parameters<typeof completeCheckout>[0]
  ) => {
    const createdTx = await completeCheckout(params);
    if (createdTx) {
      setIsCheckoutOpen(false);
      setReceiptTx(createdTx);
    }
  };

  const handleCloseReceipt = () => {
    setReceiptTx(null);
    if (activeView === 'cashier') {
      setFocusSearchTrigger((n) => n + 1);
    }
  };

  const lastTransaction = transactions[0] ?? null;

  return (
    <div className="min-h-screen bg-[#EFF6FF] text-slate-900 flex flex-col lg:flex-row">
      <Sidebar
        activeView={activeView}
        onChangeView={(view) => {
          setActiveView(view);
          if (view === 'cashier') {
            setFocusSearchTrigger((n) => n + 1);
          }
        }}
        heldCount={heldCarts.length}
        lowStockCount={lowStockCount}
        username={username}
        onOpenHeldCarts={() => setIsHeldCartsOpen(true)}
        onOpenStaffAccess={() => setIsStaffAccessOpen(true)}
        onSignOut={signOutUser}
      />

      <main className="flex-1 min-w-0">
        {activeView === 'cashier' && (
          <CashierView
            products={products}
            cart={cart}
            ppnEnabled={ppnEnabled}
            onTogglePpn={setPpnEnabled}
            cartSummary={cartSummary}
            heldCount={heldCarts.length}
            lastTransaction={lastTransaction}
            onAddToCart={addToCart}
            onAddByBarcode={addByBarcode}
            onUpdateQty={updateCartQty}
            onUpdateDiscount={updateCartDiscount}
            onRemoveItem={removeFromCart}
            onClearCart={clearCart}
            onOpenHoldPrompt={() => setIsHoldPromptOpen(true)}
            onOpenHeldCarts={() => setIsHeldCartsOpen(true)}
            onOpenCheckout={() => setIsCheckoutOpen(true)}
            onReprintLastReceipt={() => {
              if (lastTransaction) setReceiptTx(lastTransaction);
            }}
            shouldFocusSearchTrigger={focusSearchTrigger}
          />
        )}

        {activeView === 'inventory' && (
          <InventoryView
            products={products}
            stockLogs={stockLogs}
            onAddProduct={addProduct}
            onUpdateProduct={updateProduct}
            onDeleteProduct={deleteProduct}
            onRestockProduct={restockProduct}
            onImportExcel={importProductsFromExcel}
            onOpenStaffAccess={() => setIsStaffAccessOpen(true)}
          />
        )}

        {activeView === 'report' && (
          <SalesReportView
            transactions={transactions}
            isAdmin={isAdmin}
            onViewReceipt={(tx) => setReceiptTx(tx)}
            onResetDemoData={resetDemoData}
          />
        )}
      </main>

      {/* Modals */}
      <CheckoutModal
        isOpen={isCheckoutOpen}
        grandTotal={cartSummary.grandTotal}
        totalItems={cartSummary.totalItems}
        onClose={() => {
          setIsCheckoutOpen(false);
          setFocusSearchTrigger((n) => n + 1);
        }}
        onConfirmPayment={handleConfirmPayment}
      />

      <ThermalReceiptModal
        transaction={receiptTx}
        cashierName={username}
        onClose={handleCloseReceipt}
      />

      <HoldNoteModal
        isOpen={isHoldPromptOpen}
        onClose={() => {
          setIsHoldPromptOpen(false);
          setFocusSearchTrigger((n) => n + 1);
        }}
        onConfirmHold={(note) => holdCurrentCart(note)}
      />

      <HeldCartsModal
        isOpen={isHeldCartsOpen}
        heldCarts={heldCarts}
        onClose={() => {
          setIsHeldCartsOpen(false);
          if (activeView === 'cashier') {
            setFocusSearchTrigger((n) => n + 1);
          }
        }}
        onResume={(heldId) => {
          resumeHeldCart(heldId);
          setActiveView('cashier');
          setFocusSearchTrigger((n) => n + 1);
        }}
        onDelete={deleteHeldCart}
      />

      <StaffAccessModal
        isOpen={isStaffAccessOpen}
        username={username}
        googleEmail={googleEmail}
        isAdmin={isAdmin}
        staffEmails={staffEmails}
        onClose={() => setIsStaffAccessOpen(false)}
        onChangePassword={changeCashierPassword}
        onUpdateStaffEmails={updateStaffEmails}
        onSignOut={signOutUser}
        onGoogleSignOut={signOutGoogle}
      />

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-24 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pointer-events-auto px-3.5 py-2.5 rounded-xl border shadow-lg flex items-center justify-between gap-3 text-xs font-semibold ${
                toast.type === 'error'
                  ? 'bg-red-600 border-red-700 text-white'
                  : toast.type === 'success'
                    ? 'bg-[#0B1E38] border-blue-900 text-white'
                    : 'bg-white border-blue-200 text-slate-900'
              }`}
            >
              <div className="flex items-center gap-2">
                {toast.type === 'error' && (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                {toast.type === 'success' && (
                  <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
                )}
                {toast.type === 'info' && (
                  <Info className="w-4 h-4 text-blue-600 shrink-0" />
                )}
                <span>{toast.text}</span>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Tutup notifikasi"
                className="opacity-75 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
