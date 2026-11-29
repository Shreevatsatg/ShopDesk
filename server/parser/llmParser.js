import { config, resolveLlmProvider } from '../config.js';
import { getCustomers, getProducts } from '../db.js';
import { parseWithRules } from './ruleParser.js';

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
  "paymentMode": "cash" | "credit" | "upi" | "n/a",
  "items": [{"name": "string", "quantity": number, "unit": "string", "amount": number}],
  "totalAmount": number,
  "summary": "short English ledger summary",
  "replyText": "${replyInstruction}"
}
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

    return {
      intent: parsed.intent || 'sale',
      customerName: parsed.customerName || '',
      paymentMode: parsed.paymentMode || 'cash',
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

