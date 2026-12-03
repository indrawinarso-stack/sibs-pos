import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CartItem,
  HeldCart,
  PaymentMethod,
  Product,
  StockInLog,
  ToastMessage,
  Transaction,
} from '../types/pos';
import { ParsedExcelRow } from '../utils/excel';

const LOCAL_KEYS = {
  CART: 'sibs_mart_active_cart_v1',
  PPN: 'sibs_mart_active_ppn_v1',
};

function readLocalStorage<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback();
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

interface AuthStatusResponse {
  needsSetup: boolean;
  defaultUsername: string;
  envManaged: boolean;
}

interface SyncStatePayload {
  products: Product[];
  heldCarts: HeldCart[];
  transactions: Transaction[];
  stockLogs: StockInLog[];
}

export function usePosStore() {
  // Auth token kept strictly in React memory (never persisted in Web Storage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [username, setUsername] = useState<string>('kasir 01');
  const [envManaged, setEnvManaged] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [defaultUsername, setDefaultUsername] = useState('kasir 01');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthSubmitting, setIsAuthSubmitting] = useState(false);

  const [storeLoading, setStoreLoading] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [heldCarts, setHeldCarts] = useState<HeldCart[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [stockLogs, setStockLogs] = useState<StockInLog[]>([]);

  // Per-register active cart stays device-local
  const [cart, setCart] = useState<CartItem[]>(() =>
    readLocalStorage<CartItem[]>(LOCAL_KEYS.CART, () => [])
  );
  const [ppnEnabled, setPpnEnabled] = useState<boolean>(() =>
    readLocalStorage<boolean>(LOCAL_KEYS.PPN, () => false)
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const tokenRef = useRef<string | null>(null);
  tokenRef.current = authToken;

  useEffect(() => {
    localStorage.setItem(LOCAL_KEYS.CART, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem(LOCAL_KEYS.PPN, JSON.stringify(ppnEnabled));
  }, [ppnEnabled]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (type: ToastMessage['type'], text: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
      setTimeout(() => {
        dismissToast(id);
      }, 3200);
    },
    [dismissToast]
  );

  // Check server auth status on boot
  const fetchAuthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/status');
      if (!res.ok) throw new Error('Gagal memeriksa status login.');
      const data = (await res.json()) as AuthStatusResponse;
      setNeedsSetup(Boolean(data.needsSetup));
      setDefaultUsername(data.defaultUsername || 'kasir 01');
      setEnvManaged(Boolean(data.envManaged));
    } catch {
      setAuthError('Tidak dapat terhubung ke server aplikasi.');
    } finally {
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    fetchAuthStatus();
  }, [fetchAuthStatus]);

  const signOutUser = useCallback(() => {
    setAuthToken(null);
    setProducts([]);
    setHeldCarts([]);
    setTransactions([]);
    setStockLogs([]);
    setAuthError(null);
    fetchAuthStatus();
  }, [fetchAuthStatus]);

  const apiFetch = useCallback(
    async <T,>(url: string, init?: RequestInit): Promise<T> => {
      const currentToken = tokenRef.current;
      const headers = new Headers(init?.headers);
      if (currentToken) {
        headers.set('Authorization', `Bearer ${currentToken}`);
      }
      if (init?.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }

      const res = await fetch(url, { ...init, headers });
      if (res.status === 401) {
        signOutUser();
        throw new Error('Sesi berakhir. Silakan login kembali.');
      }

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof payload?.error === 'string'
            ? payload.error
            : 'Permintaan gagal diproses.'
        );
      }
      return payload as T;
    },
    [signOutUser]
  );

  const setupCashierCredentials = useCallback(
    async (inputUsername: string, inputPassword: string) => {
      setAuthError(null);
      setIsAuthSubmitting(true);
      try {
        const res = await fetch('/api/auth/setup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: inputUsername,
            password: inputPassword,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setAuthError(data.error || 'Aktivasi akun gagal.');
          return false;
        }
        setNeedsSetup(false);
        setUsername(data.username || inputUsername);
        setEnvManaged(Boolean(data.envManaged));
        setAuthToken(data.token);
        return true;
      } catch {
        setAuthError('Gagal menghubungi server.');
        return false;
      } finally {
        setIsAuthSubmitting(false);
      }
    },
    []
  );

  const loginWithCredentials = useCallback(
    async (inputUsername: string, inputPassword: string) => {
      setAuthError(null);
      setIsAuthSubmitting(true);
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: inputUsername,
            password: inputPassword,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setAuthError(data.error || 'Username atau password salah.');
          return false;
        }
        setUsername(data.username || inputUsername);
        setEnvManaged(Boolean(data.envManaged));
        setAuthToken(data.token);
        return true;
      } catch {
        setAuthError('Gagal menghubungi server.');
        return false;
      } finally {
        setIsAuthSubmitting(false);
      }
    },
    []
  );

  const changeCashierPassword = useCallback(
    async (params: {
      currentPassword: string;
      newUsername: string;
      newPassword: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      try {
        const data = await apiFetch<{ token: string; username: string }>(
          '/api/auth/change-password',
          {
            method: 'POST',
            body: JSON.stringify(params),
          }
        );
        setAuthToken(data.token);
        setUsername(data.username);
        setDefaultUsername(data.username);
        pushToast('success', 'Username & password kasir berhasil diperbarui.');
        return { ok: true };
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Gagal memperbarui password.';
        return { ok: false, error: msg };
      }
    },
    [apiFetch, pushToast]
  );

  // Real-time SSE sync over Bearer-authenticated fetch stream
  useEffect(() => {
    if (!authToken) return;

    let cancelled = false;
    const abortController = new AbortController();
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const applySnapshot = (data: SyncStatePayload) => {
      setProducts(Array.isArray(data.products) ? data.products : []);
      setHeldCarts(Array.isArray(data.heldCarts) ? data.heldCarts : []);
      setTransactions(
        Array.isArray(data.transactions) ? data.transactions : []
      );
      setStockLogs(Array.isArray(data.stockLogs) ? data.stockLogs : []);
      setStoreLoading(false);
    };

    const connectStream = async () => {
      setStoreLoading(true);
      try {
        // Fetch initial state immediately
        const initial = await apiFetch<SyncStatePayload>('/api/pos/state');
        if (!cancelled) {
          applySnapshot(initial);
        }

        // Subscribe to real-time SSE stream
        const response = await fetch('/api/pos/stream', {
          headers: { Authorization: `Bearer ${authToken}` },
          signal: abortController.signal,
        });

        if (response.status === 401) {
          if (!cancelled) signOutUser();
          return;
        }
        if (!response.body) return;

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!cancelled) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split('\n\n');
          buffer = events.pop() ?? '';

          for (const rawEvent of events) {
            const lines = rawEvent.split('\n');
            const dataLine = lines.find((l) => l.startsWith('data: '));
            if (dataLine) {
              try {
                const parsed = JSON.parse(
                  dataLine.slice(6)
                ) as SyncStatePayload;
                if (!cancelled) {
                  applySnapshot(parsed);
                }
              } catch {
                // Ignore malformed heartbeat/event
              }
            }
          }
        }
      } catch (err) {
        if (cancelled) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        reconnectTimer = setTimeout(connectStream, 2500);
      }
    };

    connectStream();

    return () => {
      cancelled = true;
      abortController.abort();
      if (reconnectTimer) clearTimeout(reconnectTimer);
    };
  }, [authToken, apiFetch, signOutUser]);

  // Local Cart Operations
  const addToCart = useCallback(
    (productId: string): boolean => {
      const product = products.find((p) => p.id === productId);
      if (!product) {
        pushToast('error', 'Produk tidak ditemukan.');
        return false;
      }

      setCart((prev) => {
        const idx = prev.findIndex((i) => i.productId === productId);
        if (idx === -1) {
          return [
            ...prev,
            {
              productId: product.id,
              barcode: product.barcode,
              name: product.name,
              unit: product.unit,
              buyPrice: product.buyPrice,
              sellPrice: product.sellPrice,
              qty: 1,
              discount: 0,
            },
          ];
        }
        return prev.map((item, i) =>
          i === idx
            ? {
                ...item,
                qty: item.qty + 1,
                sellPrice: product.sellPrice,
                buyPrice: product.buyPrice,
              }
            : item
        );
      });

      return true;
    },
    [products, pushToast]
  );

  const addByBarcode = useCallback(
    (rawBarcode: string): { matched: boolean; added: boolean; product?: Product } => {
      const clean = rawBarcode.trim().toLowerCase();
      if (!clean) return { matched: false, added: false };
      const exactProduct = products.find(
        (p) =>
          p.barcode.toLowerCase() === clean ||
          (p.itemCode && p.itemCode.trim().toLowerCase() === clean)
      );
      if (!exactProduct) {
        return { matched: false, added: false };
      }
      const added = addToCart(exactProduct.id);
      if (added) {
        pushToast('success', `+1 ${exactProduct.name}`);
      }
      return { matched: true, added, product: exactProduct };
    },
    [addToCart, products, pushToast]
  );

  const updateCartQty = useCallback(
    (productId: string, requestedQty: number) => {
      if (requestedQty <= 0) {
        setCart((prev) => prev.filter((item) => item.productId !== productId));
        return;
      }

      setCart((prev) =>
        prev.map((item) => {
          if (item.productId !== productId) return item;
          const maxDisc = requestedQty * item.sellPrice;
          return {
            ...item,
            qty: requestedQty,
            discount: Math.min(item.discount, maxDisc),
          };
        })
      );
    },
    []
  );

  const updateCartDiscount = useCallback((productId: string, discountValue: number) => {
    const cleanDisc = Number.isFinite(discountValue)
      ? Math.max(0, Math.round(discountValue))
      : 0;
    setCart((prev) =>
      prev.map((item) => {
        if (item.productId !== productId) return item;
        const maxDisc = item.qty * item.sellPrice;
        return {
          ...item,
          discount: Math.min(cleanDisc, maxDisc),
        };
      })
    );
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const cartSummary = useMemo(() => {
    const subtotal = cart.reduce((sum, item) => sum + item.sellPrice * item.qty, 0);
    const totalDiscount = cart.reduce((sum, item) => sum + item.discount, 0);
    const netAfterDiscount = Math.max(0, subtotal - totalDiscount);
    const taxAmount = ppnEnabled ? Math.round(netAfterDiscount * 0.11) : 0;
    const grandTotal = netAfterDiscount + taxAmount;
    const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);

    return {
      subtotal,
      totalDiscount,
      netAfterDiscount,
      taxAmount,
      grandTotal,
      totalItems,
    };
  }, [cart, ppnEnabled]);

  // Hold / Resume synced across devices
  const holdCurrentCart = useCallback(
    async (note: string = '') => {
      if (cart.length === 0) {
        pushToast('error', 'Keranjang kosong, tidak ada transaksi untuk ditahan.');
        return;
      }
      try {
        const res = await apiFetch<{ heldCart: HeldCart }>('/api/pos/held-carts', {
          method: 'POST',
          body: JSON.stringify({ note, items: cart, ppnEnabled }),
        });
        setCart([]);
        setPpnEnabled(false);
        pushToast('info', `${res.heldCart.label} berhasil ditahan.`);
      } catch (err) {
        pushToast(
          'error',
          err instanceof Error ? err.message : 'Gagal menahan transaksi.'
        );
      }
    },
    [apiFetch, cart, ppnEnabled, pushToast]
  );

  const resumeHeldCart = useCallback(
    async (heldId: string) => {
      try {
        const res = await apiFetch<{ resumed: HeldCart }>(
          `/api/pos/held-carts/${encodeURIComponent(heldId)}/resume`,
          {
            method: 'POST',
            body: JSON.stringify({
              activeCartItems: cart,
              activePpnEnabled: ppnEnabled,
            }),
          }
        );

        const target = res.resumed;
        const adjustedItems: CartItem[] = [];

        for (const item of target.items) {
          const liveProduct = products.find((p) => p.id === item.productId);
          if (!liveProduct) {
            continue;
          }
          adjustedItems.push({
            ...item,
            sellPrice: liveProduct.sellPrice,
            buyPrice: liveProduct.buyPrice,
            discount: Math.min(item.discount, item.qty * liveProduct.sellPrice),
          });
        }

        setCart(adjustedItems);
        setPpnEnabled(target.ppnEnabled);
        pushToast('success', `${target.label} dilanjutkan.`);
      } catch (err) {
        pushToast(
          'error',
          err instanceof Error ? err.message : 'Gagal melanjutkan antrean.'
        );
      }
    },
    [apiFetch, cart, ppnEnabled, products, pushToast]
  );

  const deleteHeldCart = useCallback(
    async (heldId: string) => {
      try {
        await apiFetch(`/api/pos/held-carts/${encodeURIComponent(heldId)}`, {
          method: 'DELETE',
        });
        pushToast('info', 'Antrean tertahan dihapus.');
      } catch (err) {
        pushToast(
          'error',
          err instanceof Error ? err.message : 'Gagal menghapus antrean.'
        );
      }
    },
    [apiFetch, pushToast]
  );

  // Checkout
  const completeCheckout = useCallback(
    async (params: {
      paymentMethod: PaymentMethod;
      cashReceived: number;
      referenceNo?: string;
    }): Promise<Transaction | null> => {
      if (cart.length === 0) {
        pushToast('error', 'Keranjang kosong.');
        return null;
      }

      try {
        const res = await apiFetch<{ transaction: Transaction }>(
          '/api/pos/checkout',
          {
            method: 'POST',
            body: JSON.stringify({
              items: cart,
              ppnEnabled,
              paymentMethod: params.paymentMethod,
              cashReceived: params.cashReceived,
              referenceNo: params.referenceNo,
            }),
          }
        );
        setCart([]);
        setPpnEnabled(false);
        return res.transaction;
      } catch (err) {
        pushToast(
          'error',
          err instanceof Error ? err.message : 'Pembayaran gagal.'
        );
        return null;
      }
    },
    [apiFetch, cart, ppnEnabled, pushToast]
  );

  // Inventory CRUD
  const addProduct = useCallback(
    async (input: Omit<Product, 'id' | 'updatedAt'>): Promise<boolean> => {
      try {
        await apiFetch('/api/pos/products', {
          method: 'POST',
          body: JSON.stringify(input),
        });
        pushToast('success', `Produk "${input.name.trim()}" ditambahkan.`);
        return true;
      } catch (err) {
        pushToast(
          'error',
          err instanceof Error ? err.message : 'Gagal menambah produk.'
        );
        return false;
      }
    },
    [apiFetch, pushToast]
  );

  const updateProduct = useCallback(
    async (
      id: string,
      input: Omit<Product, 'id' | 'updatedAt'>
    ): Promise<boolean> => {
      try {
        await apiFetch(`/api/pos/products/${encodeURIComponent(id)}`, {
          method: 'PUT',
          body: JSON.stringify(input),
        });
        setCart((prev) =>
          prev.map((c) =>
            c.productId === id
              ? {
                  ...c,
                  barcode: input.barcode.trim(),
                  name: input.name.trim(),
                  unit: input.unit,
                  buyPrice: input.buyPrice,
                  sellPrice: input.sellPrice,
                }
              : c
          )
        );
        pushToast('success', `Produk "${input.name.trim()}" diperbarui.`);
        return true;
      } catch (err) {
        pushToast(
          'error',
          err instanceof Error ? err.message : 'Gagal memperbarui produk.'
        );
        return false;
      }
    },
    [apiFetch, pushToast]
  );

  const deleteProduct = useCallback(
    async (id: string) => {
      const target = products.find((p) => p.id === id);
      try {
        await apiFetch(`/api/pos/products/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        });
        setCart((prev) => prev.filter((c) => c.productId !== id));
        if (target) {
          pushToast('info', `Produk "${target.name}" dihapus.`);
        }
      } catch (err) {
        pushToast(
          'error',
          err instanceof Error ? err.message : 'Gagal menghapus produk.'
        );
      }
    },
    [apiFetch, products, pushToast]
  );

  const restockProduct = useCallback(
    async (
      id: string,
      qtyAdded: number,
      newBuyPrice?: number,
      note: string = ''
    ): Promise<boolean> => {
      const target = products.find((p) => p.id === id);
      try {
        const res = await apiFetch<{ product: Product }>(
          `/api/pos/products/${encodeURIComponent(id)}/restock`,
          {
            method: 'POST',
            body: JSON.stringify({ qtyAdded, newBuyPrice, note }),
          }
        );
        pushToast(
          'success',
          `+${qtyAdded} ${target?.unit ?? 'pcs'} ${res.product.name} (Stok sekarang: ${res.product.stock})`
        );
        return true;
      } catch (err) {
        pushToast(
          'error',
          err instanceof Error ? err.message : 'Gagal menambah stok.'
        );
        return false;
      }
    },
    [apiFetch, products, pushToast]
  );

  const importProductsFromExcel = useCallback(
    async (
      validRows: ParsedExcelRow[],
      mode: 'upsert' | 'add_only'
    ): Promise<{ added: number; updated: number; skipped: number }> => {
      const res = await apiFetch<{
        added: number;
        updated: number;
        skipped: number;
      }>('/api/pos/products/import', {
        method: 'POST',
        body: JSON.stringify({ rows: validRows, mode }),
      });

      pushToast(
        'success',
        `Impor Excel selesai: ${res.added} produk baru, ${res.updated} diperbarui${
          res.skipped > 0 ? `, ${res.skipped} dilewati` : ''
        }.`
      );
      return res;
    },
    [apiFetch, pushToast]
  );

  const resetDemoData = useCallback(async () => {
    try {
      await apiFetch('/api/pos/reset-demo', { method: 'POST' });
      setCart([]);
      setPpnEnabled(false);
      pushToast('info', 'Data demo dikembalikan ke pengaturan awal.');
    } catch (err) {
      pushToast(
        'error',
        err instanceof Error ? err.message : 'Gagal mereset data demo.'
      );
    }
  }, [apiFetch, pushToast]);

  const lowStockCount = useMemo(
    () => products.filter((p) => p.stock <= p.minStock).length,
    [products]
  );

  return {
    isAuthenticated: Boolean(authToken),
    authReady,
    needsSetup,
    defaultUsername,
    username,
    envManaged,
    authError,
    isAuthSubmitting,
    storeLoading,
    setupCashierCredentials,
    loginWithCredentials,
    changeCashierPassword,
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
    pushToast,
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
  };
}
