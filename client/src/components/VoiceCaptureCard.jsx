import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Upload, Send, Sparkles } from 'lucide-react';
import { LANGUAGES, SAMPLE_COMMANDS } from '../data/sampleCommands';
import { isSpeechRecognitionSupported, startBrowserRecognition } from '../utils/speech';

export default function VoiceCaptureCard({
  language,
  onLanguageChange,
  transcript,
  onTranscriptChange,
  onParse,
  onAudioUpload,
  sttKeyConfigured,
  loading,
  micNotice,
  onMicNotice,
}) {
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);
  const capsHoldRef = useRef(false);
  const fileInputRef = useRef(null);

  const startListening = useCallback(() => {
    if (listening || loading) return;
    onMicNotice('');
    setListening(true);
    recognitionRef.current = startBrowserRecognition({
      language,
      onResult: (text) => {
        onTranscriptChange(text);
        onParse(text, language);
      },
      onError: (msg) => onMicNotice(msg),
      onEnd: () => {
        capsHoldRef.current = false;
        setListening(false);
      },
    });
  }, [language, listening, loading, onMicNotice, onParse, onTranscriptChange]);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    capsHoldRef.current = false;
    setListening(false);
  }, []);

  const toggleMic = () => {
    if (listening) {
      stopListening();
    } else {
      startListening();
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key !== 'CapsLock' || e.repeat) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      e.preventDefault();
      if (!listening && !loading) {
        capsHoldRef.current = true;
        startListening();
      }
    };

    const handleKeyUp = (e) => {
      if (e.key !== 'CapsLock') return;
      if (capsHoldRef.current) {
        e.preventDefault();
        stopListening();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [listening, loading, startListening, stopListening]);

  const handleSampleClick = (sampleText) => {
    onMicNotice('');
    onTranscriptChange(sampleText);
    onParse(sampleText, language);
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await onAudioUpload(file, language);
    e.target.value = '';
  };

  const samples = SAMPLE_COMMANDS[language] || SAMPLE_COMMANDS.en;
  const speechSupported = isSpeechRecognitionSupported();

  return (
    <section className="card voice-card">
      <div className="card-header">
        <div>
          <h2>Speak or Test a Shop Command</h2>
          <p className="muted">Supports English, Hinglish, हिंदी, and ಕನ್ನಡ</p>
        </div>
        <select
          className="lang-select"
          value={language}
          onChange={(e) => onLanguageChange(e.target.value)}
          aria-label="Select Language"
        >
          {LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
        </select>
      </div>

      <div className="voice-controls">
        <button
          type="button"
          className={`mic-btn ${listening ? 'mic-active' : ''}`}
          onClick={toggleMic}
          disabled={loading}
        >
          {listening ? <MicOff size={20} /> : <Mic size={20} />}
          <span>{listening ? 'Listening… Release CapsLock or Tap to Stop' : 'Tap to Speak (or Hold CapsLock)'}</span>
        </button>

        <button
          type="button"
          className="secondary-btn"
          onClick={() => fileInputRef.current?.click()}
          disabled={loading}
          title={sttKeyConfigured ? 'Upload audio for Cloud STT' : 'Upload audio (requires STT key; otherwise shows fallback)'}
        >
          <Upload size={16} />
          <span>Audio File</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          hidden
          onChange={handleFileChange}
        />
      </div>

      {!speechSupported && (
        <p className="notice">
          Browser SpeechRecognition is unavailable in this browser. Use the sample triggers or type below.
        </p>
      )}
      {micNotice && <p className="notice">{micNotice}</p>}

      <form
        className="transcript-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (transcript.trim()) onParse(transcript, language);
        }}
      >
        <input
          type="text"
          className="transcript-input"
          placeholder="Speak or type e.g. 'Ramesh ke khate mein 250 rupaye likh do'..."
          value={transcript}
          onChange={(e) => onTranscriptChange(e.target.value)}
        />
        <button type="submit" className="primary-btn" disabled={loading || !transcript.trim()}>
          <Send size={16} />
          <span>{loading ? 'Parsing…' : 'Parse'}</span>
        </button>
      </form>

      <div className="samples-wrap">
        <div className="samples-label">
          <Sparkles size={14} />
          <span>Quick Voice Command Samples:</span>
        </div>
        <div className="samples-list">
          {samples.map((s) => (
            <button
              key={s.text}
              type="button"
              className="sample-chip"
              onClick={() => handleSampleClick(s.text)}
              disabled={loading}
            >
              <span className="sample-tag">{s.tag}</span>
              <span>{s.text}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

