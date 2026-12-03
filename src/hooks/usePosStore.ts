import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  User as FirebaseUser,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  WriteBatch,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { createInitialTransactions, INITIAL_PRODUCTS } from '../data/seedData';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../lib/firebase';
import {
  CartItem,
  HeldCart,
  PRODUCT_CATEGORIES,
  PaymentMethod,
  Product,
  ProductCategory,
  StockInLog,
  ToastMessage,
  Transaction,
  TransactionItem,
} from '../types/pos';
import { ParsedExcelRow } from '../utils/excel';
import { getLocalDateKey } from '../utils/format';

const DEFAULT_STORE_ID = 'sibs-mart-main';
const ADMIN_EMAIL = 'amanstore231@gmail.com';
const DEFAULT_CASHIER_USERNAME = 'kasir 01';
const DEFAULT_CASHIER_PASSWORD = '123';

const LOCAL_KEYS = {
  CART: 'sibs_mart_active_cart_v1',
  PPN: 'sibs_mart_active_ppn_v1',
};

const ALLOWED_CATEGORIES = new Set<string>(PRODUCT_CATEGORIES);

interface StoreMeta {
  name: string;
  ownerUid: string;
  ownerEmail: string;
  staffEmails: string[];
  seeded: boolean;
  cashierUsername: string;
  cashierPassSalt: string;
  cashierPassHash: string;
}

function readLocalStorage<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback();
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

function sanitizeIdPart(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-');
  return cleaned.slice(0, 64) || 'item';
}

function makeDocId(prefix: string, idx = 0): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return sanitizeIdPart(`${prefix}-${Date.now()}-${idx}-${rand}`).slice(0, 120);
}

function sanitizeCategory(raw: unknown): ProductCategory {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (ALLOWED_CATEGORIES.has(trimmed)) {
      return trimmed as ProductCategory;
    }
    const matched = PRODUCT_CATEGORIES.find(
      (cat) => cat.toLowerCase() === trimmed.toLowerCase()
    );
    if (matched) return matched;
  }
  return 'Lainnya';
}

function sanitizeNonNegInt(raw: unknown, fallback = 0): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Math.round(num);
}

function timestampToIso(value: unknown, fallback?: string): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  return fallback || new Date().toISOString();
}

function generateSaltHex(): string {
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const digest = await window.crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, '0')
  ).join('');
}

async function hashCashierPassword(
  salt: string,
  password: string
): Promise<string> {
  return sha256Hex(`${salt}:${password}`);
}

async function commitBatchedOperations(
  operations: Array<(batch: WriteBatch) => void>
): Promise<void> {
  const CHUNK_SIZE = 350;
  for (let i = 0; i < operations.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    const chunk = operations.slice(i, i + CHUNK_SIZE);
    for (const op of chunk) {
      op(batch);
    }
    await batch.commit();
  }
}

export function usePosStore() {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [unauthorizedEmail, setUnauthorizedEmail] = useState<string | null>(null);
  const [activeStoreId, setActiveStoreId] = useState<string | null>(null);
  const [storeMeta, setStoreMeta] = useState<StoreMeta | null>(null);
  const [terminalUnlocked, setTerminalUnlocked] = useState(false);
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

  // Resolve or initialize the store document for the authenticated Google user
  const resolveStoreForUser = useCallback(async (user: FirebaseUser) => {
    const email = (user.email ?? '').trim().toLowerCase();
    if (!email) {
      setUnauthorizedEmail('Akun Google tidak memiliki email terverifikasi.');
      setActiveStoreId(null);
      return;
    }

    if (email === ADMIN_EMAIL) {
      const storeRef = doc(db, 'stores', DEFAULT_STORE_ID);
      let snap;
      try {
        snap = await getDoc(storeRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `stores/${DEFAULT_STORE_ID}`);
      }

      if (!snap.exists()) {
        const salt = generateSaltHex();
        const passHash = await hashCashierPassword(salt, DEFAULT_CASHIER_PASSWORD);
        const initialStaff = [ADMIN_EMAIL];
        try {
          await setDoc(storeRef, {
            name: 'SIBS Mart',
            ownerUid: user.uid,
            ownerEmail: email,
            staffEmails: initialStaff,
            seeded: false,
            cashierUsername: DEFAULT_CASHIER_USERNAME,
            cashierPassSalt: salt,
            cashierPassHash: passHash,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(
            err,
            OperationType.CREATE,
            `stores/${DEFAULT_STORE_ID}`
          );
        }

        // Seed initial sample inventory & transactions atomically
        const ops: Array<(batch: WriteBatch) => void> = [];
        for (const p of INITIAL_PRODUCTS) {
          const prodRef = doc(db, 'stores', DEFAULT_STORE_ID, 'products', p.id);
          ops.push((batch) =>
            batch.set(prodRef, {
              barcode: p.barcode.slice(0, 64),
              itemCode: (p.itemCode ?? '').slice(0, 64),
              name: p.name.slice(0, 160),
              category: sanitizeCategory(p.category),
              unit: p.unit.slice(0, 20),
              buyPrice: sanitizeNonNegInt(p.buyPrice, 0),
              sellPrice: sanitizeNonNegInt(p.sellPrice, 0),
              stock: sanitizeNonNegInt(p.stock, 0),
              minStock: sanitizeNonNegInt(p.minStock, 5),
              staffEmails: initialStaff,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
        }
        for (const tx of createInitialTransactions()) {
          const txRef = doc(db, 'stores', DEFAULT_STORE_ID, 'transactions', tx.id);
          ops.push((batch) =>
            batch.set(txRef, {
              receiptNo: tx.receiptNo.slice(0, 40),
              createdAtIso: tx.createdAt.slice(0, 40),
              items: tx.items,
              subtotal: sanitizeNonNegInt(tx.subtotal, 0),
              totalDiscount: sanitizeNonNegInt(tx.totalDiscount, 0),
              ppnEnabled: Boolean(tx.ppnEnabled),
              taxAmount: sanitizeNonNegInt(tx.taxAmount, 0),
              grandTotal: sanitizeNonNegInt(tx.grandTotal, 0),
              totalCost: sanitizeNonNegInt(tx.totalCost, 0),
              profit: Math.round(tx.profit),
              paymentMethod: tx.paymentMethod,
              cashReceived: sanitizeNonNegInt(tx.cashReceived, 0),
              change: sanitizeNonNegInt(tx.change, 0),
              referenceNo: (tx.referenceNo ?? '').slice(0, 80),
              cashierEmail: email,
              staffEmails: initialStaff,
              createdAt: serverTimestamp(),
            })
          );
        }
        ops.push((batch) =>
          batch.update(storeRef, {
            seeded: true,
            updatedAt: serverTimestamp(),
          })
        );
        try {
          await commitBatchedOperations(ops);
        } catch (err) {
          handleFirestoreError(
            err,
            OperationType.WRITE,
            `stores/${DEFAULT_STORE_ID}`
          );
        }
      } else {
        const existingData = snap.data();
        if (
          !existingData.cashierUsername ||
          !existingData.cashierPassSalt ||
          !existingData.cashierPassHash
        ) {
          const salt = generateSaltHex();
          const passHash = await hashCashierPassword(
            salt,
            DEFAULT_CASHIER_PASSWORD
          );
          try {
            await updateDoc(storeRef, {
              cashierUsername: DEFAULT_CASHIER_USERNAME,
              cashierPassSalt: salt,
              cashierPassHash: passHash,
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(
              err,
              OperationType.UPDATE,
              `stores/${DEFAULT_STORE_ID}`
            );
          }
        }
      }

      setUnauthorizedEmail(null);
      setActiveStoreId(DEFAULT_STORE_ID);
      return;
    }

    // Non-admin staff email lookup
    try {
      const q = query(
        collection(db, 'stores'),
        where('staffEmails', 'array-contains', email)
      );
      const snap = await getDocs(q);
      if (snap.empty) {
        setUnauthorizedEmail(email);
        setActiveStoreId(null);
        return;
      }
      setUnauthorizedEmail(null);
      setActiveStoreId(snap.docs[0].id);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'stores');
    }
  }, []);

  // Listen for Firebase Auth session
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setAuthError(null);
      if (!user) {
        setFirebaseUser(null);
        setActiveStoreId(null);
        setStoreMeta(null);
        setUnauthorizedEmail(null);
        setTerminalUnlocked(false);
        setProducts([]);
        setHeldCarts([]);
        setTransactions([]);
        setStockLogs([]);
        setStoreLoading(false);
        setAuthReady(true);
        return;
      }

      setFirebaseUser(user);
      setStoreLoading(true);
      try {
        await resolveStoreForUser(user);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Gagal memuat konfigurasi toko dari Firestore.';
        setAuthError(msg);
      } finally {
        setStoreLoading(false);
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, [resolveStoreForUser]);

  // Real-time Firestore listeners once Google user & storeId are resolved
  useEffect(() => {
    const userEmail = (firebaseUser?.email ?? '').trim().toLowerCase();
    if (!firebaseUser || !activeStoreId || !userEmail) return;

    setStoreLoading(true);
    let gotStore = false;
    let gotProducts = false;
    let gotHeld = false;
    let gotTx = false;
    let gotLogs = false;

    const checkAllLoaded = () => {
      if (gotStore && gotProducts && gotHeld && gotTx && gotLogs) {
        setStoreLoading(false);
      }
    };

    const storePath = `stores/${activeStoreId}`;
    const unsubStore = onSnapshot(
      doc(db, 'stores', activeStoreId),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setStoreMeta({
            name: String(d.name ?? 'SIBS Mart'),
            ownerUid: String(d.ownerUid ?? ''),
            ownerEmail: String(d.ownerEmail ?? ADMIN_EMAIL),
            staffEmails: Array.isArray(d.staffEmails)
              ? d.staffEmails.map(String)
              : [ADMIN_EMAIL],
            seeded: Boolean(d.seeded),
            cashierUsername: String(
              d.cashierUsername ?? DEFAULT_CASHIER_USERNAME
            ),
            cashierPassSalt: String(d.cashierPassSalt ?? ''),
            cashierPassHash: String(d.cashierPassHash ?? ''),
          });
        }
        gotStore = true;
        checkAllLoaded();
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, storePath);
      }
    );

    const productsPath = `stores/${activeStoreId}/products`;
    const productsQuery = query(
      collection(db, 'stores', activeStoreId, 'products'),
      where('staffEmails', 'array-contains', userEmail)
    );
    const unsubProducts = onSnapshot(
      productsQuery,
      (snap) => {
        const next: Product[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          const itemCode = String(d.itemCode ?? '').trim();
          return {
            id: docSnap.id,
            barcode: String(d.barcode ?? ''),
            ...(itemCode ? { itemCode } : {}),
            name: String(d.name ?? ''),
            category: sanitizeCategory(d.category),
            unit: String(d.unit ?? 'pcs'),
            buyPrice: Number(d.buyPrice ?? 0),
            sellPrice: Number(d.sellPrice ?? 0),
            stock: Number(d.stock ?? 0),
            minStock: Number(d.minStock ?? 5),
            updatedAt: timestampToIso(d.updatedAt),
          };
        });
        next.sort((a, b) => a.name.localeCompare(b.name, 'id'));
        setProducts(next);
        gotProducts = true;
        checkAllLoaded();
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, productsPath);
      }
    );

    const heldPath = `stores/${activeStoreId}/heldCarts`;
    const heldQuery = query(
      collection(db, 'stores', activeStoreId, 'heldCarts'),
      where('staffEmails', 'array-contains', userEmail)
    );
    const unsubHeld = onSnapshot(
      heldQuery,
      (snap) => {
        const next: HeldCart[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            label: String(d.label ?? 'Antrean'),
            note: String(d.note ?? ''),
            items: Array.isArray(d.items) ? (d.items as CartItem[]) : [],
            ppnEnabled: Boolean(d.ppnEnabled),
            heldAt: String(d.heldAt ?? timestampToIso(d.createdAt)),
          };
        });
        next.sort((a, b) => b.heldAt.localeCompare(a.heldAt));
        setHeldCarts(next);
        gotHeld = true;
        checkAllLoaded();
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, heldPath);
      }
    );

    const txPath = `stores/${activeStoreId}/transactions`;
    const txQuery = query(
      collection(db, 'stores', activeStoreId, 'transactions'),
      where('staffEmails', 'array-contains', userEmail)
    );
    const unsubTx = onSnapshot(
      txQuery,
      (snap) => {
        const next: Transaction[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          const refNo = String(d.referenceNo ?? '').trim();
          return {
            id: docSnap.id,
            receiptNo: String(d.receiptNo ?? ''),
            createdAt: String(d.createdAtIso ?? timestampToIso(d.createdAt)),
            items: Array.isArray(d.items) ? (d.items as TransactionItem[]) : [],
            subtotal: Number(d.subtotal ?? 0),
            totalDiscount: Number(d.totalDiscount ?? 0),
            ppnEnabled: Boolean(d.ppnEnabled),
            taxAmount: Number(d.taxAmount ?? 0),
            grandTotal: Number(d.grandTotal ?? 0),
            totalCost: Number(d.totalCost ?? 0),
            profit: Number(d.profit ?? 0),
            paymentMethod: (d.paymentMethod as PaymentMethod) || 'Tunai',
            cashReceived: Number(d.cashReceived ?? 0),
            change: Number(d.change ?? 0),
            ...(refNo ? { referenceNo: refNo } : {}),
          };
        });
        next.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setTransactions(next);
        gotTx = true;
        checkAllLoaded();
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, txPath);
      }
    );

    const logsPath = `stores/${activeStoreId}/stockLogs`;
    const logsQuery = query(
      collection(db, 'stores', activeStoreId, 'stockLogs'),
      where('staffEmails', 'array-contains', userEmail)
    );
    const unsubLogs = onSnapshot(
      logsQuery,
      (snap) => {
        const next: StockInLog[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            productId: String(d.productId ?? ''),
            barcode: String(d.barcode ?? ''),
            productName: String(d.productName ?? ''),
            qtyAdded: Number(d.qtyAdded ?? 0),
            previousStock: Number(d.previousStock ?? 0),
            newStock: Number(d.newStock ?? 0),
            buyPrice: Number(d.buyPrice ?? 0),
            note: String(d.note ?? ''),
            createdAt: timestampToIso(d.createdAt),
          };
        });
        next.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setStockLogs(next);
        gotLogs = true;
        checkAllLoaded();
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, logsPath);
      }
    );

    return () => {
      unsubStore();
      unsubProducts();
      unsubHeld();
      unsubTx();
      unsubLogs();
    };
  }, [firebaseUser, activeStoreId]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setIsAuthSubmitting(true);
    try {
      await signInWithPopup(auth, googleProvider);
      return true;
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code: string }).code)
          : '';
      if (code === 'auth/unauthorized-domain') {
        const host = window.location.hostname;
        setAuthError(
          `Domain "${host}" belum diizinkan di Firebase Authentication. Tambahkan "${host}" di Firebase Console > Authentication > Settings > Authorized domains.`
        );
      } else if (code === 'auth/popup-closed-by-user') {
        setAuthError('Login Google dibatalkan sebelum selesai.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Popup login diblokir browser. Izinkan popup untuk situs ini lalu coba lagi.');
      } else {
        setAuthError(
          err instanceof Error ? err.message : 'Gagal masuk dengan Google.'
        );
      }
      return false;
    } finally {
      setIsAuthSubmitting(false);
    }
  }, []);

  const signOutGoogle = useCallback(async () => {
    setAuthError(null);
    setTerminalUnlocked(false);
    await signOut(auth);
  }, []);

  const lockTerminal = useCallback(() => {
    setAuthError(null);
    setTerminalUnlocked(false);
  }, []);

  const loginWithCredentials = useCallback(
    async (inputUsername: string, inputPassword: string): Promise<boolean> => {
      setAuthError(null);
      if (!storeMeta) {
        setAuthError('Data toko belum siap. Tunggu sebentar lalu coba lagi.');
        return false;
      }
      setIsAuthSubmitting(true);
      try {
        const expectedUser = (
          storeMeta.cashierUsername || DEFAULT_CASHIER_USERNAME
        )
          .trim()
          .toLowerCase();
        const enteredUser = inputUsername.trim().toLowerCase();

        if (!enteredUser || enteredUser !== expectedUser) {
          setAuthError('Username atau password salah.');
          return false;
        }

        const candidateHash = await hashCashierPassword(
          storeMeta.cashierPassSalt,
          inputPassword
        );
        if (candidateHash !== storeMeta.cashierPassHash) {
          setAuthError('Username atau password salah.');
          return false;
        }

        setTerminalUnlocked(true);
        return true;
      } catch {
        setAuthError('Gagal memverifikasi kredensial kasir.');
        return false;
      } finally {
        setIsAuthSubmitting(false);
      }
    },
    [storeMeta]
  );

  const isAdmin = useMemo(() => {
    const email = (firebaseUser?.email ?? '').trim().toLowerCase();
    return Boolean(email && email === ADMIN_EMAIL);
  }, [firebaseUser]);

  const changeCashierPassword = useCallback(
    async (params: {
      currentPassword: string;
      newUsername: string;
      newPassword: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      if (!activeStoreId || !storeMeta) {
        return { ok: false, error: 'Toko belum terhubung.' };
      }
      if (!isAdmin) {
        return {
          ok: false,
          error: `Hanya akun pemilik (${ADMIN_EMAIL}) yang dapat mengubah kredensial kasir.`,
        };
      }

      const trimmedUser = params.newUsername.trim().slice(0, 60);
      if (!trimmedUser) {
        return { ok: false, error: 'Username kasir tidak boleh kosong.' };
      }
      if (!params.newPassword.trim()) {
        return { ok: false, error: 'Password baru tidak boleh kosong.' };
      }

      const currentHash = await hashCashierPassword(
        storeMeta.cashierPassSalt,
        params.currentPassword
      );
      if (currentHash !== storeMeta.cashierPassHash) {
        return { ok: false, error: 'Password saat ini tidak sesuai.' };
      }

      const newSalt = generateSaltHex();
      const newHash = await hashCashierPassword(newSalt, params.newPassword);
      const path = `stores/${activeStoreId}`;
      try {
        await updateDoc(doc(db, 'stores', activeStoreId), {
          cashierUsername: trimmedUser,
          cashierPassSalt: newSalt,
          cashierPassHash: newHash,
          updatedAt: serverTimestamp(),
        });
        pushToast('success', 'Username & password kasir berhasil diperbarui.');
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [activeStoreId, isAdmin, pushToast, storeMeta]
  );

  const updateStaffEmails = useCallback(
    async (rawEmails: string[]): Promise<{ ok: boolean; error?: string }> => {
      if (!activeStoreId || !storeMeta) {
        return { ok: false, error: 'Toko belum terhubung.' };
      }
      if (!isAdmin) {
        return {
          ok: false,
          error: `Hanya pemilik (${ADMIN_EMAIL}) yang dapat mengelola daftar email staf.`,
        };
      }

      const deduped = Array.from(
        new Set([
          ADMIN_EMAIL,
          ...rawEmails
            .map((e) => e.trim().toLowerCase())
            .filter((e) => e.includes('@') && e.length >= 3 && e.length <= 160),
        ])
      ).slice(0, 20);

      const storeRef = doc(db, 'stores', activeStoreId);
      const ops: Array<(batch: WriteBatch) => void> = [
        (batch) =>
          batch.update(storeRef, {
            name: storeMeta.name,
            staffEmails: deduped,
            updatedAt: serverTimestamp(),
          }),
      ];

      for (const p of products) {
        const ref = doc(db, 'stores', activeStoreId, 'products', p.id);
        ops.push((batch) =>
          batch.update(ref, {
            itemCode: (p.itemCode ?? '').slice(0, 64),
            staffEmails: deduped,
            updatedAt: serverTimestamp(),
          })
        );
      }
      for (const h of heldCarts) {
        const ref = doc(db, 'stores', activeStoreId, 'heldCarts', h.id);
        ops.push((batch) => batch.update(ref, { staffEmails: deduped }));
      }
      for (const tx of transactions) {
        const ref = doc(db, 'stores', activeStoreId, 'transactions', tx.id);
        ops.push((batch) => batch.update(ref, { staffEmails: deduped }));
      }
      for (const log of stockLogs) {
        const ref = doc(db, 'stores', activeStoreId, 'stockLogs', log.id);
        ops.push((batch) => batch.update(ref, { staffEmails: deduped }));
      }

      try {
        await commitBatchedOperations(ops);
        pushToast('success', 'Daftar akses Google staf berhasil disinkronkan.');
        return { ok: true };
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `stores/${activeStoreId}`
        );
      }
    },
    [
      activeStoreId,
      heldCarts,
      isAdmin,
      products,
      pushToast,
      stockLogs,
      storeMeta,
      transactions,
    ]
  );

  // Local Cart Operations (zero-stock scanning & selling allowed)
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

  const updateCartQty = useCallback((productId: string, requestedQty: number) => {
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
  }, []);

  const updateCartDiscount = useCallback(
    (productId: string, discountValue: number) => {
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
    },
    []
  );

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

  const activeStaffEmails = useMemo(() => {
    const email = (firebaseUser?.email ?? ADMIN_EMAIL).trim().toLowerCase();
    const list = storeMeta?.staffEmails?.length
      ? storeMeta.staffEmails
      : [email];
    return Array.from(new Set(list)).slice(0, 20);
  }, [firebaseUser?.email, storeMeta?.staffEmails]);

  // Hold / Resume synced across all devices in Firestore
  const holdCurrentCart = useCallback(
    async (note: string = '') => {
      if (!activeStoreId) return;
      if (cart.length === 0) {
        pushToast('error', 'Keranjang kosong, tidak ada transaksi untuk ditahan.');
        return;
      }

      const heldId = makeDocId('held');
      const label = `Antrean #${heldCarts.length + 1}`.slice(0, 60);
      const path = `stores/${activeStoreId}/heldCarts/${heldId}`;
      try {
        await setDoc(doc(db, 'stores', activeStoreId, 'heldCarts', heldId), {
          label,
          note: note.trim().slice(0, 200),
          items: cart.slice(0, 100),
          ppnEnabled: Boolean(ppnEnabled),
          heldAt: new Date().toISOString().slice(0, 40),
          staffEmails: activeStaffEmails,
          createdAt: serverTimestamp(),
        });
        setCart([]);
        setPpnEnabled(false);
        pushToast('info', `${label} berhasil ditahan.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [
      activeStaffEmails,
      activeStoreId,
      cart,
      heldCarts.length,
      ppnEnabled,
      pushToast,
    ]
  );

  const resumeHeldCart = useCallback(
    async (heldId: string) => {
      if (!activeStoreId) return;
      const target = heldCarts.find((h) => h.id === heldId);
      if (!target) {
        pushToast('error', 'Antrean tertahan tidak ditemukan.');
        return;
      }

      const ops: Array<(batch: WriteBatch) => void> = [
        (batch) =>
          batch.delete(doc(db, 'stores', activeStoreId, 'heldCarts', heldId)),
      ];

      if (cart.length > 0) {
        const swapId = makeDocId('held');
        ops.push((batch) =>
          batch.set(doc(db, 'stores', activeStoreId, 'heldCarts', swapId), {
            label: `Antrean #${Math.max(1, heldCarts.length)}`.slice(0, 60),
            note: 'Ditahan otomatis saat lanjut antrean',
            items: cart.slice(0, 100),
            ppnEnabled: Boolean(ppnEnabled),
            heldAt: new Date().toISOString().slice(0, 40),
            staffEmails: activeStaffEmails,
            createdAt: serverTimestamp(),
          })
        );
      }

      try {
        await commitBatchedOperations(ops);
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.WRITE,
          `stores/${activeStoreId}/heldCarts/${heldId}`
        );
      }

      const adjustedItems: CartItem[] = [];
      for (const item of target.items) {
        const liveProduct = products.find((p) => p.id === item.productId);
        if (!liveProduct) continue;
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
    },
    [
      activeStaffEmails,
      activeStoreId,
      cart,
      heldCarts,
      ppnEnabled,
      products,
      pushToast,
    ]
  );

  const deleteHeldCart = useCallback(
    async (heldId: string) => {
      if (!activeStoreId) return;
      const path = `stores/${activeStoreId}/heldCarts/${heldId}`;
      try {
        await deleteDoc(doc(db, 'stores', activeStoreId, 'heldCarts', heldId));
        pushToast('info', 'Antrean tertahan dihapus.');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [activeStoreId, pushToast]
  );

  // Checkout (atomic Firestore batch: create transaction + deduct stock >= 0)
  const completeCheckout = useCallback(
    async (params: {
      paymentMethod: PaymentMethod;
      cashReceived: number;
      referenceNo?: string;
    }): Promise<Transaction | null> => {
      if (!activeStoreId || !firebaseUser?.email) return null;
      if (cart.length === 0) {
        pushToast('error', 'Keranjang kosong.');
        return null;
      }

      const txItems: TransactionItem[] = [];
      for (const item of cart) {
        const liveProduct = products.find((p) => p.id === item.productId);
        if (!liveProduct) {
          pushToast('error', `Produk "${item.name}" tidak ditemukan di database.`);
          return null;
        }
        const qty = Math.max(1, Math.round(item.qty));
        const unitSell = liveProduct.sellPrice;
        const unitBuy = liveProduct.buyPrice;
        const lineGross = unitSell * qty;
        const discount = Math.min(Math.max(0, Math.round(item.discount)), lineGross);
        const lineTotal = lineGross - discount;

        txItems.push({
          productId: liveProduct.id,
          barcode: liveProduct.barcode,
          name: liveProduct.name,
          unit: liveProduct.unit,
          qty,
          buyPrice: unitBuy,
          sellPrice: unitSell,
          discount,
          lineTotal,
        });
      }

      const subtotal = txItems.reduce((s, i) => s + i.sellPrice * i.qty, 0);
      const totalDiscount = txItems.reduce((s, i) => s + i.discount, 0);
      const netAfterDiscount = Math.max(0, subtotal - totalDiscount);
      const taxAmount = ppnEnabled ? Math.round(netAfterDiscount * 0.11) : 0;
      const grandTotal = netAfterDiscount + taxAmount;
      const totalCost = txItems.reduce((s, i) => s + i.buyPrice * i.qty, 0);
      const profit = netAfterDiscount - totalCost;

      const cashReceived =
        params.paymentMethod === 'Tunai'
          ? Math.max(0, Math.round(params.cashReceived))
          : grandTotal;
      if (params.paymentMethod === 'Tunai' && cashReceived < grandTotal) {
        pushToast('error', 'Uang tunai diterima kurang dari total tagihan.');
        return null;
      }
      const change =
        params.paymentMethod === 'Tunai'
          ? Math.max(0, cashReceived - grandTotal)
          : 0;

      const now = new Date();
      const nowIso = now.toISOString().slice(0, 40);
      const dateCompact = getLocalDateKey(now).replace(/-/g, '');
      const prefix = `INV-${dateCompact}-`;
      let maxSeq = 0;
      for (const tx of transactions) {
        if (tx.receiptNo.startsWith(prefix)) {
          const seq = Number(tx.receiptNo.slice(prefix.length));
          if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
        }
      }
      const receiptNo = `${prefix}${String(maxSeq + 1).padStart(3, '0')}`.slice(
        0,
        40
      );
      const txId = makeDocId('tx');
      const refNo = (params.referenceNo ?? '').trim().slice(0, 80);

      const ops: Array<(batch: WriteBatch) => void> = [
        (batch) =>
          batch.set(doc(db, 'stores', activeStoreId, 'transactions', txId), {
            receiptNo,
            createdAtIso: nowIso,
            items: txItems.slice(0, 200),
            subtotal,
            totalDiscount,
            ppnEnabled: Boolean(ppnEnabled),
            taxAmount,
            grandTotal,
            totalCost,
            profit,
            paymentMethod: params.paymentMethod,
            cashReceived,
            change,
            referenceNo: refNo,
            cashierEmail: firebaseUser.email!.trim().toLowerCase(),
            staffEmails: activeStaffEmails,
            createdAt: serverTimestamp(),
          }),
      ];

      for (const item of txItems) {
        const liveProduct = products.find((p) => p.id === item.productId);
        if (!liveProduct) continue;
        const nextStock = Math.max(0, liveProduct.stock - item.qty);
        ops.push((batch) =>
          batch.update(
            doc(db, 'stores', activeStoreId, 'products', item.productId),
            {
              itemCode: (liveProduct.itemCode ?? '').slice(0, 64),
              stock: nextStock,
              updatedAt: serverTimestamp(),
            }
          )
        );
      }

      try {
        await commitBatchedOperations(ops);
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.WRITE,
          `stores/${activeStoreId}/transactions/${txId}`
        );
      }

      setCart([]);
      setPpnEnabled(false);

      const createdTx: Transaction = {
        id: txId,
        receiptNo,
        createdAt: nowIso,
        items: txItems,
        subtotal,
        totalDiscount,
        ppnEnabled,
        taxAmount,
        grandTotal,
        totalCost,
        profit,
        paymentMethod: params.paymentMethod,
        cashReceived,
        change,
        ...(refNo ? { referenceNo: refNo } : {}),
      };

      return createdTx;
    },
    [
      activeStaffEmails,
      activeStoreId,
      cart,
      firebaseUser?.email,
      ppnEnabled,
      products,
      pushToast,
      transactions,
    ]
  );

  // Inventory CRUD
  const addProduct = useCallback(
    async (input: Omit<Product, 'id' | 'updatedAt'>): Promise<boolean> => {
      if (!activeStoreId) return false;
      const barcode = input.barcode.trim().slice(0, 64);
      const name = input.name.trim().slice(0, 160);
      if (!barcode || !name) {
        pushToast('error', 'Barcode dan nama produk wajib diisi.');
        return false;
      }

      const duplicate = products.some(
        (p) => p.barcode.toLowerCase() === barcode.toLowerCase()
      );
      if (duplicate) {
        pushToast('error', `Barcode "${barcode}" sudah terdaftar.`);
        return false;
      }

      const prodId = makeDocId('prod');
      const itemCode = (input.itemCode ?? '').trim().slice(0, 64);
      const path = `stores/${activeStoreId}/products/${prodId}`;
      try {
        await setDoc(doc(db, 'stores', activeStoreId, 'products', prodId), {
          barcode,
          itemCode,
          name,
          category: sanitizeCategory(input.category),
          unit: input.unit.trim().slice(0, 20) || 'pcs',
          buyPrice: sanitizeNonNegInt(input.buyPrice, 0),
          sellPrice: sanitizeNonNegInt(input.sellPrice, 0),
          stock: sanitizeNonNegInt(input.stock, 0),
          minStock: sanitizeNonNegInt(input.minStock, 5),
          staffEmails: activeStaffEmails,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        pushToast('success', `Produk "${name}" ditambahkan.`);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [activeStaffEmails, activeStoreId, products, pushToast]
  );

  const updateProduct = useCallback(
    async (
      id: string,
      input: Omit<Product, 'id' | 'updatedAt'>
    ): Promise<boolean> => {
      if (!activeStoreId) return false;
      const barcode = input.barcode.trim().slice(0, 64);
      const name = input.name.trim().slice(0, 160);
      if (!barcode || !name) {
        pushToast('error', 'Barcode dan nama produk wajib diisi.');
        return false;
      }

      const duplicate = products.some(
        (p) => p.id !== id && p.barcode.toLowerCase() === barcode.toLowerCase()
      );
      if (duplicate) {
        pushToast('error', `Barcode "${barcode}" sudah dipakai produk lain.`);
        return false;
      }

      const itemCode = (input.itemCode ?? '').trim().slice(0, 64);
      const unit = input.unit.trim().slice(0, 20) || 'pcs';
      const buyPrice = sanitizeNonNegInt(input.buyPrice, 0);
      const sellPrice = sanitizeNonNegInt(input.sellPrice, 0);
      const path = `stores/${activeStoreId}/products/${id}`;

      try {
        await updateDoc(doc(db, 'stores', activeStoreId, 'products', id), {
          barcode,
          itemCode,
          name,
          category: sanitizeCategory(input.category),
          unit,
          buyPrice,
          sellPrice,
          stock: sanitizeNonNegInt(input.stock, 0),
          minStock: sanitizeNonNegInt(input.minStock, 5),
          updatedAt: serverTimestamp(),
        });
        setCart((prev) =>
          prev.map((c) =>
            c.productId === id
              ? {
                  ...c,
                  barcode,
                  name,
                  unit,
                  buyPrice,
                  sellPrice,
                }
              : c
          )
        );
        pushToast('success', `Produk "${name}" diperbarui.`);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [activeStoreId, products, pushToast]
  );

  const deleteProduct = useCallback(
    async (id: string) => {
      if (!activeStoreId) return;
      const target = products.find((p) => p.id === id);
      const path = `stores/${activeStoreId}/products/${id}`;
      try {
        await deleteDoc(doc(db, 'stores', activeStoreId, 'products', id));
        setCart((prev) => prev.filter((c) => c.productId !== id));
        if (target) {
          pushToast('info', `Produk "${target.name}" dihapus.`);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [activeStoreId, products, pushToast]
  );

  const restockProduct = useCallback(
    async (
      id: string,
      qtyAdded: number,
      newBuyPrice?: number,
      note: string = ''
    ): Promise<boolean> => {
      if (!activeStoreId || !firebaseUser?.email) return false;
      const target = products.find((p) => p.id === id);
      if (!target) {
        pushToast('error', 'Produk tidak ditemukan.');
        return false;
      }

      const cleanQty = Math.round(qtyAdded);
      if (!Number.isFinite(cleanQty) || cleanQty <= 0) {
        pushToast('error', 'Jumlah tambah stok harus lebih dari 0.');
        return false;
      }

      const cleanBuy =
        newBuyPrice !== undefined && Number.isFinite(newBuyPrice) && newBuyPrice >= 0
          ? Math.round(newBuyPrice)
          : target.buyPrice;
      const previousStock = target.stock;
      const nextStock = previousStock + cleanQty;
      const logId = makeDocId('restock');

      const ops: Array<(batch: WriteBatch) => void> = [
        (batch) =>
          batch.update(doc(db, 'stores', activeStoreId, 'products', id), {
            itemCode: (target.itemCode ?? '').slice(0, 64),
            stock: nextStock,
            buyPrice: cleanBuy,
            updatedAt: serverTimestamp(),
          }),
        (batch) =>
          batch.set(doc(db, 'stores', activeStoreId, 'stockLogs', logId), {
            productId: target.id,
            barcode: target.barcode.slice(0, 64),
            productName: target.name.slice(0, 160),
            qtyAdded: cleanQty,
            previousStock,
            newStock: nextStock,
            buyPrice: cleanBuy,
            note: (note.trim() || 'Stok masuk supplier').slice(0, 200),
            actorEmail: firebaseUser.email!.trim().toLowerCase(),
            staffEmails: activeStaffEmails,
            createdAt: serverTimestamp(),
          }),
      ];

      try {
        await commitBatchedOperations(ops);
        pushToast(
          'success',
          `+${cleanQty} ${target.unit} ${target.name} (Stok sekarang: ${nextStock})`
        );
        return true;
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.WRITE,
          `stores/${activeStoreId}/products/${id}`
        );
      }
    },
    [activeStaffEmails, activeStoreId, firebaseUser?.email, products, pushToast]
  );

  const importProductsFromExcel = useCallback(
    async (
      validRows: ParsedExcelRow[],
      mode: 'upsert' | 'add_only'
    ): Promise<{ added: number; updated: number; skipped: number }> => {
      if (!activeStoreId || !firebaseUser?.email) {
        return { added: 0, updated: 0, skipped: validRows.length };
      }

      const existingByBarcode = new Map<string, Product>();
      for (const p of products) {
        existingByBarcode.set(p.barcode.trim().toLowerCase(), p);
      }

      let added = 0;
      let updated = 0;
      let skipped = 0;
      const ops: Array<(batch: WriteBatch) => void> = [];
      const actorEmail = firebaseUser.email.trim().toLowerCase();

      validRows.forEach((row, idx) => {
        const barcode = row.barcode.trim().slice(0, 64);
        const name = row.name.trim().slice(0, 160);
        if (!barcode || !name) return;

        const rawItemCode = (row.itemCode ?? '').trim().slice(0, 64);
        const hasExplicitItemCode = Boolean(row.hasExplicitItemCode) || rawItemCode.length > 0;
        const unit = row.unit.trim().slice(0, 20) || 'pcs';
        const buyPrice = sanitizeNonNegInt(row.buyPrice, 0);
        const sellPrice = sanitizeNonNegInt(row.sellPrice, 0);
        const stock = sanitizeNonNegInt(row.stock, 0);

        const existing = existingByBarcode.get(barcode.toLowerCase());
        if (existing) {
          if (mode === 'add_only') {
            skipped += 1;
            return;
          }

          const nextItemCode =
            hasExplicitItemCode && rawItemCode
              ? rawItemCode
              : (existing.itemCode ?? '').slice(0, 64);
          const nextCategory = row.explicitCategory
            ? sanitizeCategory(row.explicitCategory)
            : existing.category;
          const nextMinStock =
            row.explicitMinStock !== undefined
              ? sanitizeNonNegInt(row.explicitMinStock, existing.minStock)
              : existing.minStock;
          const prevStock = existing.stock;

          const prodRef = doc(db, 'stores', activeStoreId, 'products', existing.id);
          ops.push((batch) =>
            batch.update(prodRef, {
              barcode,
              itemCode: nextItemCode,
              name,
              category: nextCategory,
              unit,
              buyPrice,
              sellPrice,
              stock,
              minStock: nextMinStock,
              updatedAt: serverTimestamp(),
            })
          );
          updated += 1;

          if (stock > prevStock) {
            const logId = makeDocId('excel-restock', idx);
            ops.push((batch) =>
              batch.set(doc(db, 'stores', activeStoreId, 'stockLogs', logId), {
                productId: existing.id,
                barcode,
                productName: name,
                qtyAdded: stock - prevStock,
                previousStock: prevStock,
                newStock: stock,
                buyPrice,
                note: 'Impor Excel (Update Stok)',
                actorEmail,
                staffEmails: activeStaffEmails,
                createdAt: serverTimestamp(),
              })
            );
          }
        } else {
          const newId = makeDocId('prod', idx);
          const nextCategory = row.explicitCategory
            ? sanitizeCategory(row.explicitCategory)
            : 'Lainnya';
          const nextMinStock =
            row.explicitMinStock !== undefined
              ? sanitizeNonNegInt(row.explicitMinStock, 5)
              : 5;

          const newProd: Product = {
            id: newId,
            barcode,
            ...(rawItemCode ? { itemCode: rawItemCode } : {}),
            name,
            category: nextCategory,
            unit,
            buyPrice,
            sellPrice,
            stock,
            minStock: nextMinStock,
            updatedAt: new Date().toISOString(),
          };
          existingByBarcode.set(barcode.toLowerCase(), newProd);

          const prodRef = doc(db, 'stores', activeStoreId, 'products', newId);
          ops.push((batch) =>
            batch.set(prodRef, {
              barcode,
              itemCode: rawItemCode,
              name,
              category: nextCategory,
              unit,
              buyPrice,
              sellPrice,
              stock,
              minStock: nextMinStock,
              staffEmails: activeStaffEmails,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
          added += 1;

          if (stock > 0) {
            const logId = makeDocId('excel-new', idx);
            ops.push((batch) =>
              batch.set(doc(db, 'stores', activeStoreId, 'stockLogs', logId), {
                productId: newId,
                barcode,
                productName: name,
                qtyAdded: stock,
                previousStock: 0,
                newStock: stock,
                buyPrice,
                note: 'Impor Excel (Produk Baru)',
                actorEmail,
                staffEmails: activeStaffEmails,
                createdAt: serverTimestamp(),
              })
            );
          }
        }
      });

      if (ops.length > 0) {
        try {
          await commitBatchedOperations(ops);
        } catch (err) {
          handleFirestoreError(
            err,
            OperationType.WRITE,
            `stores/${activeStoreId}/products`
          );
        }
      }

      pushToast(
        'success',
        `Impor Excel selesai: ${added} produk baru, ${updated} diperbarui${
          skipped > 0 ? `, ${skipped} dilewati` : ''
        }.`
      );
      return { added, updated, skipped };
    },
    [activeStaffEmails, activeStoreId, firebaseUser?.email, products, pushToast]
  );

  const resetDemoData = useCallback(async () => {
    if (!activeStoreId || !firebaseUser?.email) return;
    if (!isAdmin) {
      pushToast(
        'error',
        `Hanya akun pemilik (${ADMIN_EMAIL}) yang dapat mereset data demo.`
      );
      return;
    }

    const email = firebaseUser.email.trim().toLowerCase();
    const ops: Array<(batch: WriteBatch) => void> = [];

    for (const p of products) {
      ops.push((batch) =>
        batch.delete(doc(db, 'stores', activeStoreId, 'products', p.id))
      );
    }
    for (const h of heldCarts) {
      ops.push((batch) =>
        batch.delete(doc(db, 'stores', activeStoreId, 'heldCarts', h.id))
      );
    }
    for (const tx of transactions) {
      ops.push((batch) =>
        batch.delete(doc(db, 'stores', activeStoreId, 'transactions', tx.id))
      );
    }
    for (const log of stockLogs) {
      ops.push((batch) =>
        batch.delete(doc(db, 'stores', activeStoreId, 'stockLogs', log.id))
      );
    }

    for (const p of INITIAL_PRODUCTS) {
      ops.push((batch) =>
        batch.set(doc(db, 'stores', activeStoreId, 'products', p.id), {
          barcode: p.barcode.slice(0, 64),
          itemCode: (p.itemCode ?? '').slice(0, 64),
          name: p.name.slice(0, 160),
          category: sanitizeCategory(p.category),
          unit: p.unit.slice(0, 20),
          buyPrice: sanitizeNonNegInt(p.buyPrice, 0),
          sellPrice: sanitizeNonNegInt(p.sellPrice, 0),
          stock: sanitizeNonNegInt(p.stock, 0),
          minStock: sanitizeNonNegInt(p.minStock, 5),
          staffEmails: activeStaffEmails,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }

    for (const tx of createInitialTransactions()) {
      ops.push((batch) =>
        batch.set(doc(db, 'stores', activeStoreId, 'transactions', tx.id), {
          receiptNo: tx.receiptNo.slice(0, 40),
          createdAtIso: tx.createdAt.slice(0, 40),
          items: tx.items,
          subtotal: sanitizeNonNegInt(tx.subtotal, 0),
          totalDiscount: sanitizeNonNegInt(tx.totalDiscount, 0),
          ppnEnabled: Boolean(tx.ppnEnabled),
          taxAmount: sanitizeNonNegInt(tx.taxAmount, 0),
          grandTotal: sanitizeNonNegInt(tx.grandTotal, 0),
          totalCost: sanitizeNonNegInt(tx.totalCost, 0),
          profit: Math.round(tx.profit),
          paymentMethod: tx.paymentMethod,
          cashReceived: sanitizeNonNegInt(tx.cashReceived, 0),
          change: sanitizeNonNegInt(tx.change, 0),
          referenceNo: (tx.referenceNo ?? '').slice(0, 80),
          cashierEmail: email,
          staffEmails: activeStaffEmails,
          createdAt: serverTimestamp(),
        })
      );
    }

    try {
      await commitBatchedOperations(ops);
      setCart([]);
      setPpnEnabled(false);
      pushToast('info', 'Data demo dikembalikan ke pengaturan awal.');
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `stores/${activeStoreId}`
      );
    }
  }, [
    activeStaffEmails,
    activeStoreId,
    firebaseUser?.email,
    heldCarts,
    isAdmin,
    products,
    pushToast,
    stockLogs,
    transactions,
  ]);

  const lowStockCount = useMemo(
    () => products.filter((p) => p.stock <= p.minStock).length,
    [products]
  );

  return {
    firebaseUser,
    googleEmail: firebaseUser?.email ?? null,
    unauthorizedEmail,
    isAdmin,
    isAuthenticated: Boolean(firebaseUser && activeStoreId && terminalUnlocked),
    authReady,
    defaultUsername: storeMeta?.cashierUsername || DEFAULT_CASHIER_USERNAME,
    username: storeMeta?.cashierUsername || DEFAULT_CASHIER_USERNAME,
    staffEmails: activeStaffEmails,
    authError,
    isAuthSubmitting,
    storeLoading,
    signInWithGoogle,
    signOutGoogle,
    loginWithCredentials,
    changeCashierPassword,
    updateStaffEmails,
    signOutUser: lockTerminal,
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
