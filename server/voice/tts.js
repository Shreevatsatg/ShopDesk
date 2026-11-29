import { config, resolveTtsProvider } from '../config.js';

const SARVAM_LANG = {
  en: 'en-IN',
  hinglish: 'hi-IN',
  hi: 'hi-IN',
  kn: 'kn-IN',
};

export async function synthesizeSpeech(text, language = 'en') {
  const provider = resolveTtsProvider();
  if (provider === 'browser') {
    return {
      ok: false,
      fallback: 'browser',
      message: 'TTS API key not set — using browser speech synthesis.',
    };
  }

  if (provider === 'sarvam') {
    const res = await fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': config.sarvamApiKey,
      },
      body: JSON.stringify({
        inputs: [text],
        target_language_code: SARVAM_LANG[language] || 'en-IN',
        speaker: config.sarvamTtsSpeaker,
        model: 'bulbul:v1',
      }),
    });

    if (!res.ok) {
      throw new Error(`Sarvam TTS failed (${res.status})`);
    }
    const data = await res.json();
    const audioBase64 = data?.audios?.[0] || '';
    return { ok: true, provider: 'sarvam', audioBase64, mimeType: 'audio/wav' };
  }

  const res = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.openaiApiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini-tts',
      voice: config.openaiTtsVoice,
      input: text,
    }),
  });

  if (!res.ok) {
    throw new Error(`OpenAI TTS failed (${res.status})`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  return {
    ok: true,
    provider: 'openai',
    audioBase64: buf.toString('base64'),
    mimeType: 'audio/mpeg',
  };
}

