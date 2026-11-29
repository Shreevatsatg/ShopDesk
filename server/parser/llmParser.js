import { config, resolveLlmProvider } from '../config.js';
import { getCustomers, getProducts } from '../db.js';
import { parseWithRules } from './ruleParser.js';

function normalizeIntent(rawIntent, paymentMode) {
  const val = String(rawIntent || '').trim().toLowerCase();
  if (val === 'daily_closing' || val.includes('closing') || val.includes('hisaab')) return 'daily_closing';
  if (val === 'stock_check' || val.includes('check')) return 'stock_check';
  if (val === 'stock_update' || val.includes('stock') || val.includes('restock') || val.includes('inventory')) {
    return 'stock_update';
  }
  if (val === 'credit_payment' || val.includes('repay') || val.includes('jama') || val.includes('settled')) {
    return 'credit_payment';
  }
  if (val === 'udhaar' || val === 'credit' || paymentMode === 'credit') return 'sale';
  return 'sale';
}

function normalizePaymentMode(rawMode, rawIntent) {
  const val = String(rawMode || '').trim().toLowerCase();
  const intentVal = String(rawIntent || '').trim().toLowerCase();
  if (['credit', 'udhaar', 'udhar', 'khata', 'udri', 'due', 'baaki'].some((k) => val.includes(k)) || intentVal === 'udhaar') {
    return 'credit';
  }
  if (['upi', 'gpay', 'google pay', 'phonepe', 'paytm', 'online', 'qr', 'bhim'].some((k) => val.includes(k))) {
    return 'upi';
  }
  if (['card', 'debit', 'swipe'].some((k) => val.includes(k))) {
    return 'card';
  }
  if (val === 'n/a' || val === 'na' || val === 'none') {
    return 'n/a';
  }
  return 'cash';
}

export async function parseWithLlm(transcript, language = 'en') {
  const provider = resolveLlmProvider();
  const apiKey = provider === 'groq' ? config.groqApiKey : config.openaiApiKey;
  const baseUrl =
    config.llmBaseUrl ||
    (provider === 'groq' ? 'https://api.groq.com/openai/v1' : 'https://api.openai.com/v1');
  const model =
    config.llmModel ||
    (provider === 'groq' ? 'llama-3.3-70b-versatile' : 'gpt-4o-mini');

  const products = getProducts().map((p) => `${p.name} (${p.unit}, ₹${p.price})`).join('; ');
  const customers = getCustomers().map((c) => c.name).join(', ');

  const replyInstruction =
    language === 'auto'
      ? 'short spoken confirmation in the same language as the user input'
      : `short spoken confirmation in language=${language}`;

  const systemPrompt = `You are ShopDesk, a voice assistant for Indian kirana shops.
Parse the shopkeeper's spoken command (English, Hindi, Hinglish, or Kannada) into strict JSON:
{
  "intent": "sale" | "credit_payment" | "stock_update" | "stock_check" | "daily_closing",
  "customerName": "string (empty if walk-in or n/a)",
  "paymentMode": "cash" | "credit" | "upi" | "card" | "n/a",
  "items": [{"name": "string", "quantity": number, "unit": "string", "amount": number}],
  "totalAmount": number,
  "summary": "short English ledger summary",
  "replyText": "${replyInstruction}"
}
Rules:
- Use paymentMode="credit" for udhaar/khata/credit sales.
- Use paymentMode="upi" for UPI/GPay/PhonePe/Paytm/online payments.
- Use paymentMode="card" for card payments, and "cash" for cash.
- Use intent="credit_payment" when a customer pays back/settles their udhaar.
- Use intent="stock_update" when adding/restocking inventory items.
Available products: ${products}
Known customers: ${customers}
Return ONLY valid JSON.`;

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: transcript },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`LLM HTTP ${response.status}`);
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    const parsed = JSON.parse(content);
    const paymentMode = normalizePaymentMode(parsed.paymentMode, parsed.intent);
    const intent = normalizeIntent(parsed.intent, paymentMode);

    return {
      intent,
      customerName: parsed.customerName || (paymentMode === 'credit' ? 'Customer' : ''),
      paymentMode: intent === 'stock_update' || intent === 'stock_check' || intent === 'daily_closing' ? 'n/a' : paymentMode,
      items: Array.isArray(parsed.items) ? parsed.items : [],
      totalAmount: Number(parsed.totalAmount) || 0,
      summary: parsed.summary || transcript,
      replyText: parsed.replyText || parsed.summary || 'Done.',
      rawTranscript: transcript,
      language,
      parser: `llm-${provider}`,
    };
  } catch (err) {
    const fallback = parseWithRules(transcript, language);
    return {
      ...fallback,
      fallbackReason: err.message,
    };
  }
}

