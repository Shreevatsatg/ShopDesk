import { getCustomers, getDailyClosing, getProducts } from '../db.js';

const CLOSING_KEYWORDS = [
  'daily closing', 'closing summary', 'hisaab', 'hisab', 'हिसाब', 'आज का हिसाब',
  'aaj ka', 'total sales', 'lekka', 'ಲೆಕ್ಕ', 'ಇಂದಿನ ಲೆಕ್ಕ', 'summary', 'closing',
];

const STOCK_CHECK_KEYWORDS = [
  'check stock', 'stock check', 'kitna', 'how much', 'left', 'bacha', 'बचा',
  'स्टॉक', 'ಎಷ್ಟಿದೆ', 'ಸ್ಟಾಕ್ ಎಷ್ಟಿದೆ', 'available', 'inventory',
];

const STOCK_ADD_KEYWORDS = [
  'add stock', 'restock', 'to stock', 'stock mein', 'स्टॉक में', 'daalo', 'डालो',
  'ಸೇರಿಸಿ', 'ಸ್ಟಾಕ್ ಸೇರಿಸಿ', 'stock add', 'received stock', 'new stock',
];

const CREDIT_KEYWORDS = [
  'udhaar', 'udhar', 'credit', 'khata', 'khate', 'खाते', 'उधार', 'likh do', 'लिख दो',
  'ಬರೆಯಿರಿ', 'ಖಾತೆಗೆ', 'ಉದ್ರಿ', 'udri', 'due', 'baaki', 'ಬಾಕಿ',
];

const PAYMENT_KEYWORDS = [
  'paid', 'jama', 'जमा', 'returned', 'settled', 'cleared', 'wapas', 'वापस',
  'ಕೊಟ್ಟರು', 'ಜಮಾ', 'received from', 'payment from',
];

const UNIT_ALIASES = {
  kg: ['kg', 'kilo', 'kilogram', 'किलो', 'ಕೆಜಿ'],
  litre: ['litre', 'liter', 'litres', 'liters', 'l', 'लीटर', 'ಲೀಟರ್'],
  pack: ['pack', 'packet', 'packets', 'pkt', 'पैक', 'ಪ್ಯಾಕ್'],
  pcs: ['pcs', 'pc', 'piece', 'pieces', 'nag', 'नग'],
};

function normalizeText(text) {
  return (text || '').replace(/[।?!,]/g, ' ').replace(/\s+/g, ' ').trim();
}

function detectUnit(token) {
  const lower = (token || '').toLowerCase();
  for (const [unit, list] of Object.entries(UNIT_ALIASES)) {
    if (list.includes(lower)) return unit;
  }
  return null;
}

const KNOWN_ITEM_DICTIONARY = [
  { id: 'dict-rice', name: 'Rice', aliases: 'chawal,चावल,akki,ಅಕ್ಕಿ,sona masoori', unit: 'kg', price: 60 },
  { id: 'dict-sugar', name: 'Sugar', aliases: 'cheeni,shakkar,चीनी,शक्कर,sakkare,ಸಕ್ಕರೆ', unit: 'kg', price: 45 },
  { id: 'dict-milk', name: 'Milk', aliases: 'doodh,दूध,haalu,ಹಾಲು,nandini', unit: 'litre', price: 54 },
  { id: 'dict-dal', name: 'Toor Dal', aliases: 'dal,daal,दाल,तूर दाल,togari bele,ಬೇಳೆ,ತೊಗರಿ ಬೇಳೆ', unit: 'kg', price: 140 },
  { id: 'dict-oil', name: 'Cooking Oil', aliases: 'oil,tel,तेल,enne,ಎಣ್ಣೆ,sunflower oil', unit: 'litre', price: 155 },
  { id: 'dict-atta', name: 'Atta', aliases: 'wheat flour,aata,आटा,godhi hittu,ಗೋಧಿ ಹಿಟ್ಟು', unit: 'kg', price: 42 },
  { id: 'dict-tea', name: 'Tea Powder', aliases: 'chai,chai patti,चाय,चाय पत्ती,chaha pudi,ಚಹಾ ಪುಡಿ,tea', unit: 'pack', price: 110 },
  { id: 'dict-salt', name: 'Salt', aliases: 'namak,नमक,uppu,ಉಪ್ಪು', unit: 'pack', price: 22 },
];

function extractItems(text, products) {
  const lower = text.toLowerCase();
  const found = [];
  const usedNames = new Set();
  const catalog = [...products];
  for (const d of KNOWN_ITEM_DICTIONARY) {
    if (!catalog.some((p) => p.name.toLowerCase() === d.name.toLowerCase())) {
      catalog.push(d);
    }
  }

  for (const product of catalog) {
    const terms = [
      product.name.toLowerCase(),
      ...product.aliases
        .split(',')
        .map((a) => a.trim().toLowerCase())
        .filter(Boolean),
    ];

    for (const term of terms) {
      const idx = lower.indexOf(term);
      if (idx === -1) continue;
      if (usedNames.has(product.name.toLowerCase())) break;

      // Look immediately before the term for "<qty> <optional unit>"
      const before = lower.slice(Math.max(0, idx - 24), idx).trim();
      const beforeMatch = before.match(/(\d+(?:\.\d+)?)\s*([a-zA-Z\u0900-\u097F\u0C80-\u0CFF]+)?$/);
      let quantity = 1;
      let unit = product.unit;

      if (beforeMatch) {
        quantity = Number(beforeMatch[1]) || 1;
        const parsedUnit = detectUnit(beforeMatch[2]);
        if (parsedUnit) unit = parsedUnit;
      }

      usedNames.add(product.name.toLowerCase());
      found.push({
        productId: product.id,
        name: product.name,
        quantity,
        unit,
        unitPrice: product.price,
        amount: Math.round(quantity * product.price),
      });
      break;
    }
  }

  return found;
}

function extractAmount(text, items) {
  // Explicit currency markers: ₹250, rs 250, 250 rupaye, 250 rupees, 250 ರೂಪಾಯಿ
  const currencyPatterns = [
    /(?:₹|rs\.?|inr)\s*(\d+(?:\.\d+)?)/i,
    /(\d+(?:\.\d+)?)\s*(?:rupaye|rupees|rs\.?|rupee|रुपये|रुपए|ರೂಪಾಯಿ)/i,
    /(?:cash|udhaar|udhar|credit|upi|paid|jama|likh do|लिख दो|ಬರೆಯಿರಿ|ಕೊಟ್ಟರು)\s*(\d+(?:\.\d+)?)/i,
    /(\d+(?:\.\d+)?)\s*(?:cash|udhaar|udhar|credit|upi|jama|जमा)/i,
  ];

  for (const regex of currencyPatterns) {
    const match = text.match(regex);
    if (match) return Number(match[1]);
  }

  if (items.length > 0) {
    const itemTotal = items.reduce((sum, i) => sum + (i.amount || 0), 0);
    if (itemTotal > 0) return itemTotal;
  }

  // Fallback: standalone number not immediately followed by a unit
  const tokens = text.split(/\s+/);
  for (let i = tokens.length - 1; i >= 0; i -= 1) {
    if (/^\d+(?:\.\d+)?$/.test(tokens[i])) {
      const nextUnit = detectUnit(tokens[i + 1]);
      if (!nextUnit) return Number(tokens[i]);
    }
  }

  return 0;
}

function extractCustomer(text, customers) {
  const lower = text.toLowerCase();
  for (const c of customers) {
    if (lower.includes(c.name.toLowerCase())) {
      return c.name;
    }
  }

  const patterns = [
    /^([A-Za-z\u0900-\u097F\u0C80-\u0CFF]+)\s+(?:ke khate|ko|ne|paid|gave|ka|ख़ाते|खाते|ने|को|ಖಾತೆಗೆ|ಕೊಟ್ಟರು)/i,
    /(?:for|from|to)\s+([A-Z][a-z]+)/,
  ];
  const stopWords = new Set(['add', 'check', 'sell', 'sold', 'cash', 'credit', 'udhaar', 'stock', 'daily', 'aaj', 'today']);

  for (const regex of patterns) {
    const match = text.match(regex);
    if (match && !stopWords.has(match[1].toLowerCase())) {
      return match[1].charAt(0).toUpperCase() + match[1].slice(1);
    }
  }
  return '';
}

function formatReply(language, key, data) {
  const lang = (language || 'en').toLowerCase();
  if (key === 'daily_closing') {
    if (lang === 'hi') {
      return `आज की बिक्री: नकद ₹${data.cashSales}, उधार ₹${data.creditGiven}, कुल बकाया ₹${data.pendingDues}, और ${data.lowStockItems.length} सामान कम स्टॉक में हैं।`;
    }
    if (lang === 'hinglish') {
      return `Aaj ka hisaab: Cash sales ₹${data.cashSales}, udhaar diya ₹${data.creditGiven}, total pending dues ₹${data.pendingDues}, aur ${data.lowStockItems.length} items low stock mein hain.`;
    }
    if (lang === 'kn') {
      return `ಇಂದಿನ ಲೆಕ್ಕ: ನಗದು ಮಾರಾಟ ₹${data.cashSales}, ಉದ್ರಿ ₹${data.creditGiven}, ಒಟ್ಟು ಬಾಕಿ ₹${data.pendingDues}, ಮತ್ತು ${data.lowStockItems.length} ವಸ್ತುಗಳು ಕಡಿಮೆ ಸ್ಟಾಕ್‌ನಲ್ಲಿವೆ.`;
    }
    return `Today's closing: Cash sales ₹${data.cashSales}, credit given ₹${data.creditGiven}, pending dues ₹${data.pendingDues}, and ${data.lowStockItems.length} low-stock items.`;
  }

  if (key === 'stock_check') {
    if (!data.items.length) {
      return lang === 'hi'
        ? `स्टॉक में ${data.lowCount} सामान कम हैं।`
        : lang === 'kn'
          ? `ಸ್ಟಾಕ್‌ನಲ್ಲಿ ${data.lowCount} ವಸ್ತುಗಳು ಕಡಿಮೆ ಇವೆ.`
          : `You have ${data.lowCount} items running low on stock.`;
    }
    const listStr = data.items.map((i) => `${i.name}: ${i.stock_qty} ${i.unit}`).join(', ');
    if (lang === 'hi') return `स्टॉक की स्थिति: ${listStr}।`;
    if (lang === 'kn') return `ಸ್ಟಾಕ್ ವಿವರ: ${listStr}.`;
    return `Current stock — ${listStr}.`;
  }

  if (key === 'stock_update') {
    const listStr = data.items.map((i) => `${i.quantity} ${i.unit} ${i.name}`).join(', ');
    if (lang === 'hi') return `स्टॉक अपडेट हो गया: ${listStr} जोड़ा गया।`;
    if (lang === 'hinglish') return `Stock update ho gaya: ${listStr} add kar diya hai.`;
    if (lang === 'kn') return `ಸ್ಟಾಕ್ ನವೀಕರಿಸಲಾಗಿದೆ: ${listStr} ಸೇರಿಸಲಾಗಿದೆ.`;
    return `Stock updated: added ${listStr}.`;
  }

  if (key === 'credit_payment') {
    if (lang === 'hi') return `${data.customerName} से ₹${data.totalAmount} जमा दर्ज किया गया।`;
    if (lang === 'hinglish') return `${data.customerName} ke khate mein ₹${data.totalAmount} jama ho gaye.`;
    if (lang === 'kn') return `${data.customerName} ಅವರಿಂದ ₹${data.totalAmount} ಪಾವತಿ ದಾಖಲಾಗಿದೆ.`;
    return `Recorded ₹${data.totalAmount} payment from ${data.customerName || 'customer'}.`;
  }

  if (data.paymentMode === 'credit') {
    if (lang === 'hi') return `${data.customerName || 'ग्राहक'} के खाते में ₹${data.totalAmount} उधार दर्ज किया गया।`;
    if (lang === 'hinglish') return `${data.customerName || 'Customer'} ke khate mein ₹${data.totalAmount} udhaar likh diya hai.`;
    if (lang === 'kn') return `${data.customerName || 'ಗ್ರಾಹಕ'} ಖಾತೆಗೆ ₹${data.totalAmount} ಉದ್ರಿ ಬರೆಯಲಾಗಿದೆ.`;
    return `Added ₹${data.totalAmount} credit to ${data.customerName || 'customer'}'s khata.`;
  }

  if (lang === 'hi') return `₹${data.totalAmount} नकद बिक्री दर्ज की गई।`;
  if (lang === 'hinglish') return `₹${data.totalAmount} cash sale record ho gayi hai.`;
  if (lang === 'kn') return `₹${data.totalAmount} ನಗದು ಮಾರಾಟ ದಾಖಲಾಗಿದೆ.`;
  return `Recorded ₹${data.totalAmount} ${data.paymentMode} sale.`;
}

function detectLanguage(text, requested) {
  if (requested && requested !== 'auto') return requested;
  if (/[\u0C80-\u0CFF]/.test(text)) return 'kn';
  if (/[\u0900-\u097F]/.test(text)) return 'hi';
  if (/\b(khate|udhaar|chawal|doodh|rupaye|hisaab|jama|likh|daalo|batao)\b/i.test(text)) return 'hinglish';
  return 'en';
}

export function parseWithRules(transcript, requestedLanguage = 'en') {
  const clean = normalizeText(transcript);
  const language = detectLanguage(clean, requestedLanguage);
  const lower = clean.toLowerCase();
  const products = getProducts();
  const customers = getCustomers();

  if (CLOSING_KEYWORDS.some((kw) => lower.includes(kw))) {
    const closing = getDailyClosing();
    return {
      intent: 'daily_closing',
      customerName: '',
      paymentMode: 'n/a',
      items: [],
      totalAmount: closing.cashSales + closing.creditGiven,
      summary: `Daily Closing — Cash ₹${closing.cashSales}, Udhaar ₹${closing.creditGiven}, Pending Dues ₹${closing.pendingDues}`,
      replyText: formatReply(language, 'daily_closing', closing),
      closing,
      rawTranscript: transcript,
      language,
      parser: 'local-rule',
    };
  }

  const items = extractItems(clean, products);

  if (STOCK_ADD_KEYWORDS.some((kw) => lower.includes(kw))) {
    const safeItems = items.length ? items : [{ name: 'Rice', quantity: 5, unit: 'kg', amount: 0 }];
    return {
      intent: 'stock_update',
      customerName: '',
      paymentMode: 'n/a',
      items: safeItems,
      totalAmount: 0,
      summary: `Add stock: ${safeItems.map((i) => `${i.quantity} ${i.unit} ${i.name}`).join(', ')}`,
      replyText: formatReply(language, 'stock_update', { items: safeItems }),
      rawTranscript: transcript,
      language,
      parser: 'local-rule',
    };
  }

  if (STOCK_CHECK_KEYWORDS.some((kw) => lower.includes(kw))) {
    const matchedProducts = items.length
      ? products.filter((p) => items.some((i) => i.name === p.name))
      : products.filter((p) => p.stock_qty <= p.low_stock_threshold);
    const lowCount = products.filter((p) => p.stock_qty <= p.low_stock_threshold).length;
    return {
      intent: 'stock_check',
      customerName: '',
      paymentMode: 'n/a',
      items: matchedProducts.map((p) => ({ name: p.name, quantity: p.stock_qty, unit: p.unit, amount: 0 })),
      totalAmount: 0,
      summary: matchedProducts.length
        ? matchedProducts.map((p) => `${p.name}: ${p.stock_qty} ${p.unit}`).join(' | ')
        : `${lowCount} low-stock items`,
      replyText: formatReply(language, 'stock_check', { items: matchedProducts, lowCount }),
      rawTranscript: transcript,
      language,
      parser: 'local-rule',
    };
  }

  const customerName = extractCustomer(clean, customers);
  const totalAmount = extractAmount(clean, items);

  if (PAYMENT_KEYWORDS.some((kw) => lower.includes(kw)) && customerName) {
    return {
      intent: 'credit_payment',
      customerName,
      paymentMode: 'cash',
      items: [],
      totalAmount,
      summary: `Udhaar payment received: ₹${totalAmount} from ${customerName}`,
      replyText: formatReply(language, 'credit_payment', { customerName, totalAmount }),
      rawTranscript: transcript,
      language,
      parser: 'local-rule',
    };
  }

  const isCredit = CREDIT_KEYWORDS.some((kw) => lower.includes(kw));
  const isUpi = ['upi', 'gpay', 'google pay', 'phonepe', 'paytm', 'online', 'bhim', 'qr'].some((k) => lower.includes(k));
  const isCard = ['card', 'debit', 'swipe'].some((k) => lower.includes(k));
  const paymentMode = isCredit ? 'credit' : isUpi ? 'upi' : isCard ? 'card' : 'cash';

  const itemSummary = items.length
    ? `${items.map((i) => `${i.quantity} ${i.unit} ${i.name}`).join(', ')} — `
    : '';
  const summary =
    paymentMode === 'credit'
      ? `Udhaar ₹${totalAmount} for ${customerName || 'Customer'} (${itemSummary.replace(/ — $/, '') || 'Khata entry'})`
      : `Sold ${itemSummary}${paymentMode.toUpperCase()} ₹${totalAmount}`;

  return {
    intent: 'sale',
    customerName: customerName || (paymentMode === 'credit' ? 'Customer' : 'Walk-in'),
    paymentMode,
    items,
    totalAmount,
    summary,
    replyText: formatReply(language, 'sale', { customerName: customerName || 'Customer', paymentMode, totalAmount }),
    rawTranscript: transcript,
    language,
    parser: 'local-rule',
  };
}

