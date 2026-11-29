const SPEECH_LANG_MAP = {
  auto: 'en-IN',
  en: 'en-IN',
  hinglish: 'hi-IN',
  hi: 'hi-IN',
  kn: 'kn-IN',
};

function detectSpeechLangFromText(text) {
  if (/[\u0C80-\u0CFF]/.test(text)) return 'kn-IN';
  if (/[\u0900-\u097F]/.test(text)) return 'hi-IN';
  return 'en-IN';
}

export function isSpeechRecognitionSupported() {
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function isMediaRecorderSupported() {
  return Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
}

export async function startAudioRecording() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const chunks = [];
  const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
    ? 'audio/webm;codecs=opus'
    : MediaRecorder.isTypeSupported('audio/webm')
      ? 'audio/webm'
      : '';

  const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  recorder.start(250);

  return {
    stop: () =>
      new Promise((resolve) => {
        recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          resolve(blob);
        };
        if (recorder.state !== 'inactive') {
          recorder.stop();
        } else {
          stream.getTracks().forEach((t) => t.stop());
          resolve(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }));
        }
      }),
    cancel: () => {
      if (recorder.state !== 'inactive') recorder.stop();
      stream.getTracks().forEach((t) => t.stop());
    },
  };
}

export function startBrowserRecognition({ language, onInterim, onFinalComplete, onError }) {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    onError?.('Browser speech recognition is not supported here. Try Chrome/Edge or type below.');
    onFinalComplete?.('');
    return null;
  }

  const recognition = new SpeechRec();
  recognition.lang = SPEECH_LANG_MAP[language] || 'en-IN';
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  let finalText = '';
  let latestText = '';
  let completed = false;

  const finishOnce = () => {
    if (completed) return;
    completed = true;
    const output = (finalText || latestText).trim();
    onFinalComplete?.(output);
  };

  recognition.onresult = (event) => {
    let interim = '';
    let accumulatedFinal = '';
    for (let i = 0; i < event.results.length; i += 1) {
      const res = event.results[i];
      const text = res[0]?.transcript || '';
      if (res.isFinal) {
        accumulatedFinal += `${text} `;
      } else {
        interim += `${text} `;
      }
    }
    finalText = accumulatedFinal.trim();
    latestText = `${finalText} ${interim}`.trim();
    onInterim?.(latestText);
  };

  recognition.onerror = (event) => {
    if (event.error !== 'aborted' && event.error !== 'no-speech') {
      onError?.(`Mic error: ${event.error}. You can still type your command.`);
    }
    finishOnce();
  };

  recognition.onend = () => {
    finishOnce();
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
  const targetLang = language === 'auto' ? detectSpeechLangFromText(text) : (SPEECH_LANG_MAP[language] || 'en-IN');
  utterance.lang = targetLang;
  const voices = window.speechSynthesis.getVoices();
  const match = voices.find((v) => v.lang.toLowerCase().startsWith(targetLang.split('-')[0]));
  if (match) utterance.voice = match;
  utterance.rate = 1.0;
  window.speechSynthesis.speak(utterance);
}
