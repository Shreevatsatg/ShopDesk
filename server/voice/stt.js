import { config, resolveSttProvider } from '../config.js';

const LANG_MAP = {
  auto: 'unknown',
  en: 'en-IN',
  hinglish: 'hi-IN',
  hi: 'hi-IN',
  kn: 'kn-IN',
};

export async function transcribeAudio(file, language = 'en') {
  const provider = resolveSttProvider();

  if (provider === 'browser') {
    return {
      ok: false,
      fallbackRequired: true,
      provider: 'browser',
      message: 'STT API key not set. Using browser microphone or sample voice triggers.',
    };
  }

  if (!file || !file.buffer) {
    return { ok: false, message: 'No audio file received.' };
  }

  const mimeType = file.mimetype || 'audio/webm';
  const filename = file.originalname || 'recording.webm';
  const blob = new Blob([file.buffer], { type: mimeType });
  const form = new FormData();

  if (provider === 'sarvam') {
    form.append('file', blob, filename);
    form.append('model', 'saarika:v2');
    form.append('language_code', LANG_MAP[language] || 'hi-IN');

    const res = await fetch('https://api.sarvam.ai/speech-to-text', {
      method: 'POST',
      headers: { 'api-subscription-key': config.sarvamApiKey },
      body: form,
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Sarvam STT failed (${res.status}): ${errText}`);
    }
    const data = await res.json();
    return { ok: true, provider: 'sarvam', transcript: data.transcript || '' };
  }

  const endpoint =
    provider === 'groq'
      ? 'https://api.groq.com/openai/v1/audio/transcriptions'
      : 'https://api.openai.com/v1/audio/transcriptions';
  const apiKey = provider === 'groq' ? config.groqApiKey : config.openaiApiKey;
  const model = provider === 'groq' ? 'whisper-large-v3-turbo' : 'whisper-1';

  form.append('file', blob, filename);
  form.append('model', model);
  if (language === 'hi' || language === 'kn') {
    form.append('language', language);
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`${provider} STT failed (${res.status}): ${errText}`);
  }

  const data = await res.json();
  return { ok: true, provider, transcript: data.text || '' };
}

