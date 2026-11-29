import path from 'path';

function isRealKey(value) {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('your_') || trimmed.includes('placeholder')) return false;
  return true;
}

export const config = {
  port: Number(process.env.PORT) || 3000,
  dbPath: process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'shopdesk.db'),
  sttProvider: (process.env.STT_PROVIDER || 'auto').toLowerCase(),
  llmProvider: (process.env.LLM_PROVIDER || 'auto').toLowerCase(),
  ttsProvider: (process.env.TTS_PROVIDER || 'auto').toLowerCase(),
  sarvamApiKey: isRealKey(process.env.SARVAM_API_KEY) ? process.env.SARVAM_API_KEY.trim() : '',
  groqApiKey: isRealKey(process.env.GROQ_API_KEY) ? process.env.GROQ_API_KEY.trim() : '',
  openaiApiKey: isRealKey(process.env.OPENAI_API_KEY) ? process.env.OPENAI_API_KEY.trim() : '',
  llmBaseUrl: (process.env.LLM_BASE_URL || '').trim(),
  llmModel: (process.env.LLM_MODEL || '').trim(),
  sarvamTtsSpeaker: (process.env.SARVAM_TTS_SPEAKER || 'meera').trim(),
  openaiTtsVoice: (process.env.OPENAI_TTS_VOICE || 'alloy').trim(),
};

export function resolveSttProvider() {
  if (config.sttProvider === 'browser') return 'browser';
  if (config.sttProvider === 'sarvam' && config.sarvamApiKey) return 'sarvam';
  if (config.sttProvider === 'groq' && config.groqApiKey) return 'groq';
  if (config.sttProvider === 'openai' && config.openaiApiKey) return 'openai';
  if (config.sttProvider === 'auto') {
    if (config.sarvamApiKey) return 'sarvam';
    if (config.groqApiKey) return 'groq';
    if (config.openaiApiKey) return 'openai';
  }
  return 'browser';
}

export function resolveLlmProvider() {
  if (config.llmProvider === 'local') return 'local';
  if (config.llmProvider === 'groq' && config.groqApiKey) return 'groq';
  if (config.llmProvider === 'openai' && config.openaiApiKey) return 'openai';
  if (config.llmProvider === 'auto') {
    if (config.groqApiKey) return 'groq';
    if (config.openaiApiKey) return 'openai';
  }
  return 'local';
}

export function resolveTtsProvider() {
  if (config.ttsProvider === 'browser') return 'browser';
  if (config.ttsProvider === 'sarvam' && config.sarvamApiKey) return 'sarvam';
  if (config.ttsProvider === 'openai' && config.openaiApiKey) return 'openai';
  if (config.ttsProvider === 'auto') {
    if (config.sarvamApiKey) return 'sarvam';
    if (config.openaiApiKey) return 'openai';
  }
  return 'browser';
}

export function getProviderStatus() {
  const stt = resolveSttProvider();
  const llm = resolveLlmProvider();
  const tts = resolveTtsProvider();

  return {
    stt: {
      active: stt,
      keyConfigured: stt !== 'browser',
      label: stt === 'browser' ? 'STT Key Not Set — Browser Mic & Sample Fallback' : `Cloud STT (${stt})`,
    },
    llm: {
      active: llm,
      keyConfigured: llm !== 'local',
      label: llm === 'local' ? 'LLM Key Not Set — Local Multilingual Parser' : `Cloud LLM (${llm})`,
    },
    tts: {
      active: tts,
      keyConfigured: tts !== 'browser',
      label: tts === 'browser' ? 'TTS Key Not Set — Browser Speech Synthesis' : `Cloud TTS (${tts})`,
    },
    keys: {
      sarvam: Boolean(config.sarvamApiKey),
      groq: Boolean(config.groqApiKey),
      openai: Boolean(config.openaiApiKey),
    },
  };
}

