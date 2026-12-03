import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '.data');
const DATA_FILE = path.join(DATA_DIR, 'sibs-mart-store.json');
const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

const ALLOWED_CATEGORIES = new Set([
  'Sembako',
  'Minuman',
  'Snack',
  'Kebersihan',
  'Rokok',
  'Lainnya',
]);

const ALLOWED_PAYMENT_METHODS = new Set(['Tunai', 'QRIS', 'Debit/Kartu']);

interface StoredCredential {
  username: string;
  salt: string;
  passwordHash: string;
}

interface StoredProduct {
  id: string;
  barcode: string;
  itemCode?: string;
  name: string;
  category: string;
  unit: string;
  buyPrice: number;
  sellPrice: number;
  stock: number;
  minStock: number;
  updatedAt: string;
}

interface StoredCartItem {
  productId: string;
  barcode: string;
  name: string;
  unit: string;
  buyPrice: number;
  sellPrice: number;
  qty: number;
  discount: number;
}

interface StoredHeldCart {
  id: string;
  label: string;
  note: string;
  items: StoredCartItem[];
  ppnEnabled: boolean;
  heldAt: string;
}

interface StoredTransactionItem {
  productId: string;
  barcode: string;
  name: string;
  unit: string;
  qty: number;
  buyPrice: number;
  sellPrice: number;
  discount: number;
  lineTotal: number;
}

interface StoredTransaction {
  id: string;
  receiptNo: string;
  createdAt: string;
  items: StoredTransactionItem[];
  subtotal: number;
  totalDiscount: number;
  ppnEnabled: boolean;
  taxAmount: number;
  grandTotal: number;
  totalCost: number;
  profit: number;
  paymentMethod: string;
  cashReceived: number;
  change: number;
  referenceNo?: string;
}

interface StoredStockLog {
  id: string;
  productId: string;
  barcode: string;
  productName: string;
  qtyAdded: number;
  previousStock: number;
  newStock: number;
  buyPrice: number;
  note: string;
  createdAt: string;
}

interface StoreDatabase {
  credential: StoredCredential | null;
  products: StoredProduct[];
  heldCarts: StoredHeldCart[];
  transactions: StoredTransaction[];
  stockLogs: StoredStockLog[];
}

function getLocalDateCompact(d = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

function createSeedProducts(): StoredProduct[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: 'prod-indomie-goreng',
      barcode: '8998866200011',
      itemCode: 'ITM-001',
      name: 'Indomie Goreng Original 85g',
      category: 'Sembako',
      unit: 'pcs',
      buyPrice: 2650,
      sellPrice: 3500,
      stock: 48,
      minStock: 12,
      updatedAt: nowIso,
    },
    {
      id: 'prod-aqua-600',
      barcode: '8996001300125',
      itemCode: 'ITM-002',
      name: 'Aqua Air Mineral 600ml',
      category: 'Minuman',
      unit: 'btl',
      buyPrice: 2400,
      sellPrice: 3500,
      stock: 36,
      minStock: 12,
      updatedAt: nowIso,
    },
    {
      id: 'prod-beras-5kg',
      barcode: '8991002101122',
      itemCode: 'ITM-003',
      name: 'Beras Setra Ramos Wangi 5kg',
      category: 'Sembako',
      unit: 'sak',
      buyPrice: 64000,
      sellPrice: 72500,
      stock: 8,
      minStock: 5,
      updatedAt: nowIso,
    },
    {
      id: 'prod-bimoli-2l',
      barcode: '8993175500231',
      itemCode: 'ITM-004',
      name: 'Minyak Goreng Bimoli 2L',
      category: 'Sembako',
      unit: 'pch',
      buyPrice: 32500,
      sellPrice: 37500,
      stock: 4,
      minStock: 6,
      updatedAt: nowIso,
    },
    {
      id: 'prod-teh-botol',
      barcode: '8997009510018',
      itemCode: 'ITM-005',
      name: 'Teh Botol Sosro Kotak 250ml',
      category: 'Minuman',
      unit: 'pcs',
      buyPrice: 3100,
      sellPrice: 4500,
      stock: 24,
      minStock: 10,
      updatedAt: nowIso,
    },
    {
      id: 'prod-chitato-68g',
      barcode: '8992753101105',
      itemCode: 'ITM-006',
      name: 'Chitato Sapi Panggang 68g',
      category: 'Snack',
      unit: 'pcs',
      buyPrice: 8200,
      sellPrice: 10500,
      stock: 18,
      minStock: 6,
      updatedAt: nowIso,
    },
    {
      id: 'prod-lifebuoy-450',
      barcode: '8999999038122',
      itemCode: 'ITM-007',
      name: 'Sabun Cair Lifebuoy Total 10 450ml',
      category: 'Kebersihan',
      unit: 'pch',
      buyPrice: 19500,
      sellPrice: 24500,
      stock: 10,
      minStock: 4,
      updatedAt: nowIso,
    },
    {
      id: 'prod-rinso-770',
      barcode: '8998888110024',
      itemCode: 'ITM-008',
      name: 'Rinso Anti Noda Molto 770g',
      category: 'Kebersihan',
      unit: 'pack',
      buyPrice: 18000,
      sellPrice: 22500,
      stock: 0,
      minStock: 5,
      updatedAt: nowIso,
    },
    {
      id: 'prod-surya-16',
      barcode: '8991906101012',
      itemCode: 'ITM-009',
      name: 'Gudang Garam Surya 16',
      category: 'Rokok',
      unit: 'bks',
      buyPrice: 31500,
      sellPrice: 35000,
      stock: 20,
      minStock: 10,
      updatedAt: nowIso,
    },
    {
      id: 'prod-kapal-api',
      barcode: '8992761111014',
      itemCode: 'ITM-010',
      name: 'Kopi Kapal Api Special 165g',
      category: 'Sembako',
      unit: 'pack',
      buyPrice: 13500,
      sellPrice: 16500,
      stock: 15,
      minStock: 5,
      updatedAt: nowIso,
    },
    {
      id: 'prod-ultramilk-1l',
      barcode: '8998009010221',
      itemCode: 'ITM-011',
      name: 'Ultra Milk Full Cream 1L',
      category: 'Minuman',
      unit: 'pcs',
      buyPrice: 16500,
      sellPrice: 20500,
      stock: 14,
      minStock: 6,
      updatedAt: nowIso,
    },
    {
      id: 'prod-oreo-133g',
      barcode: '8992858231104',
      itemCode: 'ITM-012',
      name: 'Oreo Original Vanilla 133g',
      category: 'Snack',
      unit: 'pack',
      buyPrice: 7500,
      sellPrice: 9500,
      stock: 22,
      minStock: 8,
      updatedAt: nowIso,
    },
  ];
}

function createSeedTransactions(): StoredTransaction[] {
  const now = new Date();
  const dateCompact = getLocalDateCompact(now);
  const t1 = new Date(now);
  t1.setHours(Math.max(8, now.getHours() - 2), 15, 0, 0);
  const t2 = new Date(now);
  t2.setHours(Math.max(8, now.getHours() - 1), 40, 0, 0);

  return [
    {
      id: 'tx-seed-002',
      receiptNo: `INV-${dateCompact}-002`,
      createdAt: t2.toISOString(),
      items: [
        {
          productId: 'prod-beras-5kg',
          barcode: '8991002101122',
          name: 'Beras Setra Ramos Wangi 5kg',
          unit: 'sak',
          qty: 1,
          buyPrice: 64000,
          sellPrice: 72500,
          discount: 0,
          lineTotal: 72500,
        },
        {
          productId: 'prod-teh-botol',
          barcode: '8997009510018',
          name: 'Teh Botol Sosro Kotak 250ml',
          unit: 'pcs',
          qty: 2,
          buyPrice: 3100,
          sellPrice: 4500,
          discount: 1000,
          lineTotal: 8000,
        },
      ],
      subtotal: 81500,
      totalDiscount: 1000,
      ppnEnabled: false,
      taxAmount: 0,
      grandTotal: 80500,
      totalCost: 70200,
      profit: 10300,
      paymentMethod: 'QRIS',
      cashReceived: 80500,
      change: 0,
      referenceNo: 'QRIS-882910',
    },
    {
      id: 'tx-seed-001',
      receiptNo: `INV-${dateCompact}-001`,
      createdAt: t1.toISOString(),
      items: [
        {
          productId: 'prod-indomie-goreng',
          barcode: '8998866200011',
          name: 'Indomie Goreng Original 85g',
          unit: 'pcs',
          qty: 5,
          buyPrice: 2650,
          sellPrice: 3500,
          discount: 0,
          lineTotal: 17500,
        },
        {
          productId: 'prod-aqua-600',
          barcode: '8996001300125',
          name: 'Aqua Air Mineral 600ml',
          unit: 'btl',
          qty: 2,
          buyPrice: 2400,
          sellPrice: 3500,
          discount: 0,
          lineTotal: 7000,
        },
      ],
      subtotal: 24500,
      totalDiscount: 0,
      ppnEnabled: false,
      taxAmount: 0,
      grandTotal: 24500,
      totalCost: 18050,
      profit: 6450,
      paymentMethod: 'Tunai',
      cashReceived: 50000,
      change: 25500,
    },
  ];
}

function loadDatabase(): StoreDatabase {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoreDatabase>;
      return {
        credential: parsed.credential ?? null,
        products: Array.isArray(parsed.products)
          ? parsed.products
          : createSeedProducts(),
        heldCarts: Array.isArray(parsed.heldCarts) ? parsed.heldCarts : [],
        transactions: Array.isArray(parsed.transactions)
          ? parsed.transactions
          : createSeedTransactions(),
        stockLogs: Array.isArray(parsed.stockLogs) ? parsed.stockLogs : [],
      };
    }
  } catch (err) {
    console.error('Failed to read store data, initializing fresh store:', err);
  }

  const initial: StoreDatabase = {
    credential: null,
    products: createSeedProducts(),
    heldCarts: [],
    transactions: createSeedTransactions(),
    stockLogs: [],
  };
  saveDatabase(initial);
  return initial;
}

function saveDatabase(data: StoreDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, DATA_FILE);
}

function hashPassword(password: string, salt?: string): {
  salt: string;
  passwordHash: string;
} {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, passwordHash: derived };
}

function verifyPasswordHash(
  password: string,
  salt: string,
  expectedHash: string
): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

function safeCompareSecret(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function signSessionToken(username: string): string {
  const payload = {
    username,
    iat: Date.now(),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${signature}`;
}

function verifySessionToken(token: string): { username: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sigB64);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as { username?: string; exp?: number };
    if (!parsed.username || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return { username: parsed.username };
  } catch {
    return null;
  }
}

function getEnvAuthConfig() {
  const envPassword = (process.env.KASIR_PASSWORD ?? '').trim();
  const envUsername = (process.env.KASIR_USERNAME ?? 'kasir 01').trim();
  return {
    envManaged: envPassword.length > 0,
    envUsername: envUsername || 'kasir 01',
    envPassword,
  };
}

const dbState = loadDatabase();
const sseClients = new Set<Response>();

function getPublicState() {
  const sortedProducts = [...dbState.products].sort((a, b) =>
    a.name.localeCompare(b.name, 'id')
  );
  const sortedHeld = [...dbState.heldCarts].sort((a, b) =>
    b.heldAt.localeCompare(a.heldAt)
  );
  const sortedTx = [...dbState.transactions].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
  const sortedLogs = [...dbState.stockLogs].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );

  return {
    products: sortedProducts,
    heldCarts: sortedHeld,
    transactions: sortedTx,
    stockLogs: sortedLogs,
  };
}

function broadcastSync() {
  const payload = `event: sync\ndata: ${JSON.stringify(getPublicState())}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

interface AuthenticatedRequest extends Request {
  cashierUsername?: string;
}

function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesi kasir tidak valid atau sudah berakhir.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const verified = verifySessionToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Sesi kasir tidak valid atau sudah berakhir.' });
    return;
  }
  req.cashierUsername = verified.username;
  next();
}

function sanitizeNumber(val: unknown, fallback = 0): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.round(num));
}

function sanitizeCategory(val: unknown): string {
  const str = String(val ?? '').trim();
  return ALLOWED_CATEGORIES.has(str) ? str : 'Lainnya';
}

function generateReceiptNumber(): string {
  const datePart = getLocalDateCompact(new Date());
  const todayPrefix = `INV-${datePart}-`;
  const todayCount = dbState.transactions.filter((t) =>
    t.receiptNo.startsWith(todayPrefix)
  ).length;
  return `${todayPrefix}${String(todayCount + 1).padStart(3, '0')}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Auth routes
  app.get('/api/auth/status', (_req, res) => {
    const envCfg = getEnvAuthConfig();
    const needsSetup = !envCfg.envManaged && dbState.credential === null;
    const defaultUsername = envCfg.envManaged
      ? envCfg.envUsername
      : dbState.credential?.username || 'kasir 01';
    res.json({
      needsSetup,
      defaultUsername,
      envManaged: envCfg.envManaged,
    });
  });

  app.post('/api/auth/setup', (req, res) => {
    const envCfg = getEnvAuthConfig();
    if (envCfg.envManaged || dbState.credential !== null) {
      res.status(409).json({
        error: 'Akun kasir sudah diaktivasi. Silakan login.',
      });
      return;
    }

    const username =
      typeof req.body?.username === 'string'
        ? req.body.username.trim().slice(0, 64)
        : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (!username || !password || password.length > 128) {
      res.status(400).json({
        error: 'Username dan password wajib diisi.',
      });
      return;
    }

    const { salt, passwordHash } = hashPassword(password);
    dbState.credential = { username, salt, passwordHash };
    saveDatabase(dbState);

    const token = signSessionToken(username);
    res.json({ token, username, envManaged: false });
  });

  app.post('/api/auth/login', (req, res) => {
    const envCfg = getEnvAuthConfig();
    const rawUsername =
      typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const rawPassword =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (!rawUsername || !rawPassword) {
      res.status(400).json({ error: 'Username dan password wajib diisi.' });
      return;
    }

    if (envCfg.envManaged) {
      const userMatch =
        rawUsername.toLowerCase() === envCfg.envUsername.toLowerCase();
      const passMatch = safeCompareSecret(rawPassword, envCfg.envPassword);
      if (!userMatch || !passMatch) {
        res.status(401).json({ error: 'Username atau password salah.' });
        return;
      }
      const token = signSessionToken(envCfg.envUsername);
      res.json({
        token,
        username: envCfg.envUsername,
        envManaged: true,
      });
      return;
    }

    if (!dbState.credential) {
      res.status(400).json({
        error: 'Akun kasir belum diaktivasi. Silakan buat password pertama kali.',
      });
      return;
    }

    const userMatch =
      rawUsername.toLowerCase() === dbState.credential.username.toLowerCase();
    const passMatch = verifyPasswordHash(
      rawPassword,
      dbState.credential.salt,
      dbState.credential.passwordHash
    );

    if (!userMatch || !passMatch) {
      res.status(401).json({ error: 'Username atau password salah.' });
      return;
    }

    const token = signSessionToken(dbState.credential.username);
    res.json({
      token,
      username: dbState.credential.username,
      envManaged: false,
    });
  });

  app.post(
    '/api/auth/change-password',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const envCfg = getEnvAuthConfig();
      if (envCfg.envManaged) {
        res.status(400).json({
          error:
            'Kredensial dikelola via Environment Secrets dan tidak dapat diubah dari aplikasi.',
        });
        return;
      }
      if (!dbState.credential) {
        res.status(400).json({ error: 'Akun kasir belum diaktivasi.' });
        return;
      }

      const currentPassword =
        typeof req.body?.currentPassword === 'string'
          ? req.body.currentPassword
          : '';
      const newPassword =
        typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
      const newUsername =
        typeof req.body?.newUsername === 'string'
          ? req.body.newUsername.trim().slice(0, 64)
          : dbState.credential.username;

      if (
        !verifyPasswordHash(
          currentPassword,
          dbState.credential.salt,
          dbState.credential.passwordHash
        )
      ) {
        res.status(401).json({ error: 'Password saat ini salah.' });
        return;
      }
      if (!newUsername || !newPassword || newPassword.length > 128) {
        res.status(400).json({
          error: 'Username dan password baru wajib diisi.',
        });
        return;
      }

      const { salt, passwordHash } = hashPassword(newPassword);
      dbState.credential = { username: newUsername, salt, passwordHash };
      saveDatabase(dbState);

      const token = signSessionToken(newUsername);
      res.json({ token, username: newUsername });
    }
  );

  // Protected POS API Routes
  app.get('/api/pos/state', requireAuth, (_req, res) => {
    res.json(getPublicState());
  });

  app.get('/api/pos/stream', requireAuth, (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    sseClients.add(res);
    res.write(`event: sync\ndata: ${JSON.stringify(getPublicState())}\n\n`);

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  app.post('/api/pos/products', requireAuth, (req, res) => {
    const barcode = String(req.body?.barcode ?? '').trim().slice(0, 64);
    const name = String(req.body?.name ?? '').trim().slice(0, 160);
    if (!barcode || !name) {
      res.status(400).json({ error: 'Barcode dan nama produk wajib diisi.' });
      return;
    }

    const duplicate = dbState.products.some(
      (p) => p.barcode.trim().toLowerCase() === barcode.toLowerCase()
    );
    if (duplicate) {
      res.status(409).json({ error: `Barcode ${barcode} sudah terdaftar.` });
      return;
    }

    const itemCode = String(req.body?.itemCode ?? '').trim().slice(0, 40);

    const product: StoredProduct = {
      id: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      barcode,
      ...(itemCode ? { itemCode } : {}),
      name,
      category: sanitizeCategory(req.body?.category),
      unit: String(req.body?.unit ?? 'pcs').trim().slice(0, 20) || 'pcs',
      buyPrice: sanitizeNumber(req.body?.buyPrice, 0),
      sellPrice: sanitizeNumber(req.body?.sellPrice, 0),
      stock: sanitizeNumber(req.body?.stock, 0),
      minStock: sanitizeNumber(req.body?.minStock, 5),
      updatedAt: new Date().toISOString(),
    };

    dbState.products.unshift(product);
    saveDatabase(dbState);
    broadcastSync();
    res.status(201).json({ product });
  });

  app.put('/api/pos/products/:id', requireAuth, (req, res) => {
    const { id } = req.params;
    const target = dbState.products.find((p) => p.id === id);
    if (!target) {
      res.status(404).json({ error: 'Produk tidak ditemukan.' });
      return;
    }

    const barcode = String(req.body?.barcode ?? '').trim().slice(0, 64);
    const name = String(req.body?.name ?? '').trim().slice(0, 160);
    if (!barcode || !name) {
      res.status(400).json({ error: 'Barcode dan nama produk wajib diisi.' });
      return;
    }

    const duplicate = dbState.products.some(
      (p) => p.id !== id && p.barcode.trim().toLowerCase() === barcode.toLowerCase()
    );
    if (duplicate) {
      res.status(409).json({
        error: `Barcode ${barcode} sudah dipakai produk lain.`,
      });
      return;
    }

    target.barcode = barcode;
    const nextItemCode = String(req.body?.itemCode ?? '').trim().slice(0, 40);
    target.itemCode = nextItemCode || undefined;
    target.name = name;
    target.category = sanitizeCategory(req.body?.category);
    target.unit = String(req.body?.unit ?? 'pcs').trim().slice(0, 20) || 'pcs';
    target.buyPrice = sanitizeNumber(req.body?.buyPrice, 0);
    target.sellPrice = sanitizeNumber(req.body?.sellPrice, 0);
    target.stock = sanitizeNumber(req.body?.stock, 0);
    target.minStock = sanitizeNumber(req.body?.minStock, 0);
    target.updatedAt = new Date().toISOString();

    saveDatabase(dbState);
    broadcastSync();
    res.json({ product: target });
  });

  app.delete('/api/pos/products/:id', requireAuth, (req, res) => {
    const { id } = req.params;
    const before = dbState.products.length;
    dbState.products = dbState.products.filter((p) => p.id !== id);
    if (dbState.products.length === before) {
      res.status(404).json({ error: 'Produk tidak ditemukan.' });
      return;
    }
    saveDatabase(dbState);
    broadcastSync();
    res.json({ ok: true });
  });

  app.post('/api/pos/products/:id/restock', requireAuth, (req, res) => {
    const { id } = req.params;
    const target = dbState.products.find((p) => p.id === id);
    if (!target) {
      res.status(404).json({ error: 'Produk tidak ditemukan.' });
      return;
    }

    const qtyAdded = sanitizeNumber(req.body?.qtyAdded, 0);
    if (qtyAdded <= 0) {
      res.status(400).json({ error: 'Jumlah stok masuk harus lebih dari 0.' });
      return;
    }

    const newBuyPrice =
      typeof req.body?.newBuyPrice === 'number' && req.body.newBuyPrice >= 0
        ? Math.round(req.body.newBuyPrice)
        : target.buyPrice;
    const note = String(req.body?.note ?? '').trim().slice(0, 200);

    const previousStock = target.stock;
    target.stock = previousStock + qtyAdded;
    target.buyPrice = newBuyPrice;
    target.updatedAt = new Date().toISOString();

    dbState.stockLogs.unshift({
      id: `restock-${Date.now()}`,
      productId: target.id,
      barcode: target.barcode,
      productName: target.name,
      qtyAdded,
      previousStock,
      newStock: target.stock,
      buyPrice: newBuyPrice,
      note: note || 'Stok masuk supplier',
      createdAt: new Date().toISOString(),
    });

    saveDatabase(dbState);
    broadcastSync();
    res.json({ product: target });
  });

  app.post('/api/pos/products/import', requireAuth, (req, res) => {
    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    const mode = req.body?.mode === 'add_only' ? 'add_only' : 'upsert';

    const existingByBarcode = new Map<string, StoredProduct>();
    for (const p of dbState.products) {
      existingByBarcode.set(p.barcode.trim().toLowerCase(), p);
    }

    let added = 0;
    let updated = 0;
    let skipped = 0;
    const nowIso = new Date().toISOString();

    rows.forEach((rawRow: Record<string, unknown>, idx: number) => {
      const barcode = String(rawRow?.barcode ?? '').trim().slice(0, 64);
      const name = String(rawRow?.name ?? '').trim().slice(0, 160);
      if (!barcode || !name) return;

      const rawItemCode = String(rawRow?.itemCode ?? '').trim().slice(0, 40);
      const hasExplicitItemCode =
        Boolean(rawRow?.hasExplicitItemCode) || rawItemCode.length > 0;

      const rawCat = rawRow?.explicitCategory ?? rawRow?.category;
      const hasExplicitCat =
        typeof rawCat === 'string' && rawCat.trim().length > 0;
      const rawMin = rawRow?.explicitMinStock ?? rawRow?.minStock;
      const hasExplicitMin =
        rawMin !== undefined &&
        rawMin !== null &&
        String(rawMin).trim() !== '';

      const unit = String(rawRow?.unit ?? 'pcs').trim().slice(0, 20) || 'pcs';
      const buyPrice = sanitizeNumber(rawRow?.buyPrice, 0);
      const sellPrice = sanitizeNumber(rawRow?.sellPrice, 0);
      const stock = sanitizeNumber(rawRow?.stock, 0);

      const existing = existingByBarcode.get(barcode.toLowerCase());
      if (existing) {
        if (mode === 'add_only') {
          skipped += 1;
          return;
        }
        const prevStock = existing.stock;
        existing.barcode = barcode;
        if (hasExplicitItemCode && rawItemCode) {
          existing.itemCode = rawItemCode;
        }
        existing.name = name;
        if (hasExplicitCat) {
          existing.category = sanitizeCategory(rawCat);
        }
        existing.unit = unit;
        existing.buyPrice = buyPrice;
        existing.sellPrice = sellPrice;
        existing.stock = stock;
        if (hasExplicitMin) {
          existing.minStock = sanitizeNumber(rawMin, existing.minStock);
        }
        existing.updatedAt = nowIso;
        updated += 1;

        if (stock > prevStock) {
          dbState.stockLogs.unshift({
            id: `excel-restock-${Date.now()}-${idx}`,
            productId: existing.id,
            barcode,
            productName: name,
            qtyAdded: stock - prevStock,
            previousStock: prevStock,
            newStock: stock,
            buyPrice,
            note: 'Impor Excel (Update Stok)',
            createdAt: nowIso,
          });
        }
      } else {
        const newProd: StoredProduct = {
          id: `prod-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
          barcode,
          ...(rawItemCode ? { itemCode: rawItemCode } : {}),
          name,
          category: hasExplicitCat ? sanitizeCategory(rawCat) : 'Lainnya',
          unit,
          buyPrice,
          sellPrice,
          stock,
          minStock: hasExplicitMin ? sanitizeNumber(rawMin, 5) : 5,
          updatedAt: nowIso,
        };
        dbState.products.unshift(newProd);
        existingByBarcode.set(barcode.toLowerCase(), newProd);
        added += 1;

        if (stock > 0) {
          dbState.stockLogs.unshift({
            id: `excel-new-${Date.now()}-${idx}`,
            productId: newProd.id,
            barcode,
            productName: name,
            qtyAdded: stock,
            previousStock: 0,
            newStock: stock,
            buyPrice,
            note: 'Impor Excel (Produk Baru)',
            createdAt: nowIso,
          });
        }
      }
    });

    saveDatabase(dbState);
    broadcastSync();
    res.json({ added, updated, skipped });
  });

  app.post('/api/pos/held-carts', requireAuth, (req, res) => {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    if (items.length === 0) {
      res.status(400).json({ error: 'Keranjang kosong.' });
      return;
    }

    const nextIndex = dbState.heldCarts.length + 1;
    const heldCart: StoredHeldCart = {
      id: `held-${Date.now()}`,
      label: `Antrean #${nextIndex}`,
      note: String(req.body?.note ?? '').trim().slice(0, 200),
      items,
      ppnEnabled: Boolean(req.body?.ppnEnabled),
      heldAt: new Date().toISOString(),
    };

    dbState.heldCarts.unshift(heldCart);
    saveDatabase(dbState);
    broadcastSync();
    res.status(201).json({ heldCart });
  });

  app.post('/api/pos/held-carts/:id/resume', requireAuth, (req, res) => {
    const { id } = req.params;
    const target = dbState.heldCarts.find((h) => h.id === id);
    if (!target) {
      res.status(404).json({ error: 'Antrean tertahan tidak ditemukan.' });
      return;
    }

    dbState.heldCarts = dbState.heldCarts.filter((h) => h.id !== id);

    const activeItems = Array.isArray(req.body?.activeCartItems)
      ? req.body.activeCartItems
      : [];
    if (activeItems.length > 0) {
      dbState.heldCarts.unshift({
        id: `held-${Date.now()}`,
        label: `Antrean #${dbState.heldCarts.length + 1}`,
        note: 'Ditahan otomatis saat lanjut antrean',
        items: activeItems,
        ppnEnabled: Boolean(req.body?.activePpnEnabled),
        heldAt: new Date().toISOString(),
      });
    }

    saveDatabase(dbState);
    broadcastSync();
    res.json({ resumed: target });
  });

  app.delete('/api/pos/held-carts/:id', requireAuth, (req, res) => {
    const { id } = req.params;
    dbState.heldCarts = dbState.heldCarts.filter((h) => h.id !== id);
    saveDatabase(dbState);
    broadcastSync();
    res.json({ ok: true });
  });

  app.post('/api/pos/checkout', requireAuth, (req, res) => {
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    if (rawItems.length === 0) {
      res.status(400).json({ error: 'Keranjang kosong.' });
      return;
    }

    const paymentMethod = String(req.body?.paymentMethod ?? 'Tunai');
    if (!ALLOWED_PAYMENT_METHODS.has(paymentMethod)) {
      res.status(400).json({ error: 'Metode pembayaran tidak valid.' });
      return;
    }

    const ppnEnabled = Boolean(req.body?.ppnEnabled);
    const referenceNo = String(req.body?.referenceNo ?? '').trim().slice(0, 80);

    const txItems: StoredTransactionItem[] = [];
    for (const rawItem of rawItems) {
      const productId = String(rawItem?.productId ?? '');
      const qty = sanitizeNumber(rawItem?.qty, 0);
      const product = dbState.products.find((p) => p.id === productId);
      if (!product || qty <= 0) {
        res.status(400).json({
          error: `Produk tidak valid atau jumlah beli tidak sah.`,
        });
        return;
      }

      const lineGross = product.sellPrice * qty;
      const discount = Math.min(sanitizeNumber(rawItem?.discount, 0), lineGross);
      txItems.push({
        productId: product.id,
        barcode: product.barcode,
        name: product.name,
        unit: product.unit,
        qty,
        buyPrice: product.buyPrice,
        sellPrice: product.sellPrice,
        discount,
        lineTotal: lineGross - discount,
      });
    }

    const subtotal = txItems.reduce(
      (sum, item) => sum + item.sellPrice * item.qty,
      0
    );
    const totalDiscount = txItems.reduce((sum, item) => sum + item.discount, 0);
    const netAfterDiscount = Math.max(0, subtotal - totalDiscount);
    const taxAmount = ppnEnabled ? Math.round(netAfterDiscount * 0.11) : 0;
    const grandTotal = netAfterDiscount + taxAmount;
    const totalCost = txItems.reduce(
      (sum, item) => sum + item.buyPrice * item.qty,
      0
    );

    const rawCash = sanitizeNumber(req.body?.cashReceived, 0);
    if (paymentMethod === 'Tunai' && rawCash < grandTotal) {
      res.status(400).json({
        error: 'Nominal uang tunai kurang dari total tagihan.',
      });
      return;
    }

    const cashReceived = paymentMethod === 'Tunai' ? rawCash : grandTotal;
    const change = paymentMethod === 'Tunai' ? cashReceived - grandTotal : 0;

    // Deduct stock atomically
    const nowIso = new Date().toISOString();
    for (const item of txItems) {
      const product = dbState.products.find((p) => p.id === item.productId);
      if (product) {
        product.stock = Math.max(0, product.stock - item.qty);
        product.updatedAt = nowIso;
      }
    }

    const newTx: StoredTransaction = {
      id: `tx-${Date.now()}`,
      receiptNo: generateReceiptNumber(),
      createdAt: nowIso,
      items: txItems,
      subtotal,
      totalDiscount,
      ppnEnabled,
      taxAmount,
      grandTotal,
      totalCost,
      profit: netAfterDiscount - totalCost,
      paymentMethod,
      cashReceived,
      change,
      referenceNo: referenceNo || undefined,
    };

    dbState.transactions.unshift(newTx);
    saveDatabase(dbState);
    broadcastSync();
    res.status(201).json({ transaction: newTx });
  });

  app.post('/api/pos/reset-demo', requireAuth, (_req, res) => {
    dbState.products = createSeedProducts();
    dbState.heldCarts = [];
    dbState.transactions = createSeedTransactions();
    dbState.stockLogs = [];
    saveDatabase(dbState);
    broadcastSync();
    res.json({ ok: true });
  });

  // Frontend serving (Vite dev middleware or built dist/)
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sistem Kasir SIBS Mart running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
