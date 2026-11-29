import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import { config } from './config.js';

let db;

export function getDb() {
  if (db) return db;

  fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
  db = new Database(config.dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      aliases TEXT NOT NULL DEFAULT '',
      unit TEXT NOT NULL DEFAULT 'pcs',
      price REAL NOT NULL DEFAULT 0,
      stock_qty REAL NOT NULL DEFAULT 0,
      low_stock_threshold REAL NOT NULL DEFAULT 5,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      phone TEXT DEFAULT '',
      balance REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      customer_name TEXT DEFAULT '',
      payment_mode TEXT NOT NULL DEFAULT 'cash',
      total_amount REAL NOT NULL DEFAULT 0,
      summary TEXT NOT NULL,
      raw_transcript TEXT DEFAULT '',
      language TEXT DEFAULT 'en',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS transaction_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      transaction_id INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      quantity REAL NOT NULL DEFAULT 1,
      unit TEXT NOT NULL DEFAULT 'pcs',
      line_amount REAL NOT NULL DEFAULT 0,
      FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE
    );
  `);

  seedIfEmpty();
  return db;
}

const SEED_PRODUCTS = [
  { name: 'Rice', aliases: 'chawal,चावल,akki,ಅಕ್ಕಿ,sona masoori', unit: 'kg', price: 60, stock_qty: 25, low_stock_threshold: 8 },
  { name: 'Sugar', aliases: 'cheeni,shakkar,चीनी,शक्कर,sakkare,ಸಕ್ಕರೆ', unit: 'kg', price: 45, stock_qty: 14, low_stock_threshold: 5 },
  { name: 'Milk', aliases: 'doodh,दूध,haalu,ಹಾಲು,nandini', unit: 'litre', price: 54, stock_qty: 6, low_stock_threshold: 8 },
  { name: 'Toor Dal', aliases: 'dal,daal,दाल,तूर दाल,togari bele,ಬೇಳೆ,ತೊಗರಿ ಬೇಳೆ', unit: 'kg', price: 140, stock_qty: 10, low_stock_threshold: 4 },
  { name: 'Cooking Oil', aliases: 'oil,tel,तेल,enne,ಎಣ್ಣೆ,sunflower oil', unit: 'litre', price: 155, stock_qty: 4, low_stock_threshold: 5 },
  { name: 'Atta', aliases: 'wheat flour,aata,आटा,godhi hittu,ಗೋಧಿ ಹಿಟ್ಟು', unit: 'kg', price: 42, stock_qty: 18, low_stock_threshold: 6 },
  { name: 'Tea Powder', aliases: 'chai,chai patti,चाय,चाय पत्ती,chaha pudi,ಚಹಾ ಪುಡಿ,tea', unit: 'pack', price: 110, stock_qty: 12, low_stock_threshold: 4 },
  { name: 'Salt', aliases: 'namak,नमक,uppu,ಉಪ್ಪು', unit: 'pack', price: 22, stock_qty: 20, low_stock_threshold: 5 },
];

const SEED_CUSTOMERS = [
  { name: 'Ramesh', balance: 350 },
  { name: 'Suresh', balance: 180 },
  { name: 'Lakshmi', balance: 0 },
];

function seedIfEmpty() {
  const count = db.prepare('SELECT COUNT(*) AS cnt FROM products').get().cnt;
  if (count > 0) return;

  const insertProduct = db.prepare(`
    INSERT INTO products (name, aliases, unit, price, stock_qty, low_stock_threshold)
    VALUES (@name, @aliases, @unit, @price, @stock_qty, @low_stock_threshold)
  `);
  const insertCustomer = db.prepare(`
    INSERT INTO customers (name, balance) VALUES (@name, @balance)
  `);
  const insertTx = db.prepare(`
    INSERT INTO transactions (type, customer_name, payment_mode, total_amount, summary, raw_transcript, language)
    VALUES (@type, @customer_name, @payment_mode, @total_amount, @summary, @raw_transcript, @language)
  `);

  const runSeed = db.transaction(() => {
    for (const p of SEED_PRODUCTS) insertProduct.run(p);
    for (const c of SEED_CUSTOMERS) insertCustomer.run(c);
    insertTx.run({
      type: 'sale',
      customer_name: 'Walk-in',
      payment_mode: 'cash',
      total_amount: 165,
      summary: 'Sold 2 kg Rice, 1 kg Sugar (Cash ₹165)',
      raw_transcript: '2 kg rice and 1 kg sugar cash 165',
      language: 'en',
    });
    insertTx.run({
      type: 'sale',
      customer_name: 'Ramesh',
      payment_mode: 'credit',
      total_amount: 140,
      summary: 'Added ₹140 udhaar to Ramesh (1 kg Toor Dal)',
      raw_transcript: 'Ramesh ke khate mein 1 kilo dal 140 likh do',
      language: 'hinglish',
    });
  });

  runSeed();
}

export function resetDemoData() {
  const database = getDb();
  database.transaction(() => {
    database.exec('DELETE FROM transaction_items; DELETE FROM transactions; DELETE FROM customers; DELETE FROM products;');
  })();
  seedIfEmpty();
  return getShopSnapshot();
}

export function getProducts() {
  return getDb().prepare('SELECT * FROM products ORDER BY name ASC').all();
}

export function getCustomers() {
  return getDb().prepare('SELECT * FROM customers ORDER BY balance DESC, name ASC').all();
}

export function getLedger(limit = 30) {
  const database = getDb();
  const rows = database
    .prepare('SELECT * FROM transactions ORDER BY id DESC LIMIT ?')
    .all(limit);
  const itemStmt = database.prepare('SELECT * FROM transaction_items WHERE transaction_id = ?');
  return rows.map((row) => ({
    ...row,
    items: itemStmt.all(row.id),
  }));
}

export function getDailyClosing() {
  const database = getDb();
  const todayStats = database
    .prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN type = 'sale' AND payment_mode IN ('cash', 'upi') THEN total_amount ELSE 0 END), 0) AS cash_sales,
        COALESCE(SUM(CASE WHEN type = 'sale' AND payment_mode = 'credit' THEN total_amount ELSE 0 END), 0) AS credit_given,
        COALESCE(SUM(CASE WHEN type = 'credit_payment' THEN total_amount ELSE 0 END), 0) AS credit_collected,
        COUNT(*) AS tx_count
      FROM transactions
      WHERE date(created_at) = date('now')
    `)
    .get();

  const pendingDues = database
    .prepare('SELECT COALESCE(SUM(balance), 0) AS total_dues FROM customers WHERE balance > 0')
    .get().total_dues;

  const lowStockItems = database
    .prepare('SELECT id, name, unit, stock_qty, low_stock_threshold FROM products WHERE stock_qty <= low_stock_threshold ORDER BY stock_qty ASC')
    .all();

  return {
    date: new Date().toISOString().slice(0, 10),
    cashSales: Number(todayStats.cash_sales || 0),
    creditGiven: Number(todayStats.credit_given || 0),
    creditCollected: Number(todayStats.credit_collected || 0),
    transactionCount: Number(todayStats.tx_count || 0),
    pendingDues: Number(pendingDues || 0),
    lowStockItems,
  };
}

export function getShopSnapshot() {
  return {
    products: getProducts(),
    customers: getCustomers(),
    ledger: getLedger(30),
    closing: getDailyClosing(),
  };
}

function findMatchingProduct(database, itemName) {
  if (!itemName) return null;
  const norm = itemName.trim().toLowerCase();
  const products = database.prepare('SELECT * FROM products').all();
  for (const p of products) {
    if (p.name.toLowerCase() === norm) return p;
    const aliases = p.aliases
      .split(',')
      .map((a) => a.trim().toLowerCase())
      .filter(Boolean);
    if (aliases.some((a) => norm.includes(a) || a.includes(norm))) {
      return p;
    }
  }
  return null;
}

function upsertCustomerBalance(database, customerName, delta) {
  const cleanName = (customerName || '').trim();
  if (!cleanName) return null;
  const existing = database
    .prepare('SELECT * FROM customers WHERE LOWER(name) = LOWER(?)')
    .get(cleanName);

  if (existing) {
    const nextBalance = Math.max(0, Number(existing.balance) + delta);
    database
      .prepare("UPDATE customers SET balance = ?, updated_at = datetime('now') WHERE id = ?")
      .run(nextBalance, existing.id);
    return { ...existing, balance: nextBalance };
  }

  const initialBalance = Math.max(0, delta);
  const info = database
    .prepare('INSERT INTO customers (name, balance) VALUES (?, ?)')
    .run(cleanName, initialBalance);
  return { id: info.lastInsertRowid, name: cleanName, balance: initialBalance };
}

export function commitParsedAction(action) {
  const database = getDb();
  const {
    intent = 'sale',
    customerName = '',
    paymentMode = 'cash',
    items = [],
    totalAmount = 0,
    summary = '',
    rawTranscript = '',
    language = 'en',
  } = action;

  if (intent === 'daily_closing' || intent === 'stock_check') {
    return {
      committed: false,
      readOnly: true,
      snapshot: getShopSnapshot(),
    };
  }

  const txId = database.transaction(() => {
    let computedTotal = Number(totalAmount) || 0;
    const resolvedItems = [];

    if (intent === 'sale') {
      for (const item of items) {
        const qty = Number(item.quantity) || 1;
        const matched = findMatchingProduct(database, item.name);
        const productName = matched ? matched.name : item.name;
        const unit = item.unit || (matched ? matched.unit : 'pcs');
        const lineAmount = item.amount ? Number(item.amount) : matched ? matched.price * qty : 0;

        if (matched) {
          const nextStock = Math.max(0, Number(matched.stock_qty) - qty);
          database
            .prepare("UPDATE products SET stock_qty = ?, updated_at = datetime('now') WHERE id = ?")
            .run(nextStock, matched.id);
        }
        resolvedItems.push({ productName, quantity: qty, unit, lineAmount });
      }

      if (!computedTotal && resolvedItems.length > 0) {
        computedTotal = resolvedItems.reduce((sum, i) => sum + (i.lineAmount || 0), 0);
      }

      if (paymentMode === 'credit' && customerName) {
        upsertCustomerBalance(database, customerName, computedTotal);
      }
    } else if (intent === 'credit_payment') {
      if (customerName && computedTotal > 0) {
        upsertCustomerBalance(database, customerName, -computedTotal);
      }
    } else if (intent === 'stock_update') {
      for (const item of items) {
        const qty = Number(item.quantity) || 1;
        const matched = findMatchingProduct(database, item.name);
        if (matched) {
          const nextStock = Math.max(0, Number(matched.stock_qty) + qty);
          database
            .prepare("UPDATE products SET stock_qty = ?, updated_at = datetime('now') WHERE id = ?")
            .run(nextStock, matched.id);
          resolvedItems.push({ productName: matched.name, quantity: qty, unit: matched.unit, lineAmount: 0 });
        } else {
          const newName = (item.name || 'Item').trim();
          const unit = item.unit || 'pcs';
          database
            .prepare('INSERT INTO products (name, unit, price, stock_qty) VALUES (?, ?, ?, ?)')
            .run(newName, unit, 0, qty);
          resolvedItems.push({ productName: newName, quantity: qty, unit, lineAmount: 0 });
        }
      }
    }

    const finalSummary =
      summary ||
      (intent === 'credit_payment'
        ? `Received ₹${computedTotal} from ${customerName || 'Customer'}`
        : intent === 'stock_update'
          ? `Added stock: ${resolvedItems.map((i) => `${i.quantity} ${i.unit} ${i.productName}`).join(', ')}`
          : `${paymentMode === 'credit' ? 'Udhaar' : 'Cash'} ₹${computedTotal}${customerName ? ` (${customerName})` : ''}`);

    const info = database
      .prepare(`
        INSERT INTO transactions (type, customer_name, payment_mode, total_amount, summary, raw_transcript, language)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        intent,
        customerName || (paymentMode === 'cash' ? 'Walk-in' : ''),
        intent === 'stock_update' ? 'n/a' : paymentMode,
        computedTotal,
        finalSummary,
        rawTranscript,
        language
      );

    const insertItem = database.prepare(`
      INSERT INTO transaction_items (transaction_id, product_name, quantity, unit, line_amount)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const ri of resolvedItems) {
      insertItem.run(info.lastInsertRowid, ri.productName, ri.quantity, ri.unit, ri.lineAmount);
    }

    return info.lastInsertRowid;
  })();

  return {
    committed: true,
    transactionId: txId,
    snapshot: getShopSnapshot(),
  };
}

