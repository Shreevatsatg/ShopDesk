const SPEECH_LANG_MAP = {
  en: 'en-IN',
  hinglish: 'hi-IN',
  hi: 'hi-IN',
  kn: 'kn-IN',
};

export function isSpeechRecognitionSupported() {
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function startBrowserRecognition({ language, onResult, onError, onEnd }) {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    onError?.('Browser speech recognition is not supported here. Try Chrome/Edge or use sample commands.');
    onEnd?.();
    return null;
  }

  const recognition = new SpeechRec();
  recognition.lang = SPEECH_LANG_MAP[language] || 'en-IN';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript || '';
    if (transcript) onResult?.(transcript);
  };

  recognition.onerror = (event) => {
    onError?.(`Mic error: ${event.error}. You can still type or click a sample command.`);
  };

  recognition.onend = () => {
    onEnd?.();
  };

  recognition.start();
  return recognition;
}

export async function speakText(text, language = 'en', preferCloud = false) {
  if (!text) return;

  if (preferCloud) {
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, language }),
      });
      const data = await res.json();
      if (data.ok && data.audioBase64) {
        const audio = new Audio(`data:${data.mimeType};base64,${data.audioBase64}`);
        await audio.play();
        return;
      }
    } catch {
      // Fall through to browser speechSynthesis
    }
  }

  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const targetLang = SPEECH_LANG_MAP[language] || 'en-IN';
  utterance.lang = targetLang;
  const voices = window.speechSynthesis.getVoices();
  const match = voices.find((v) => v.lang.toLowerCase().startsWith(targetLang.split('-')[0]));
  if (match) utterance.voice = match;
  utterance.rate = 1.0;
  window.speechSynthesis.speak(utterance);
}

