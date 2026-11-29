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
  lastCommand,
  onSpeakReply,
}) {
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);
  const listeningRef = useRef(false);
  const spaceHoldRef = useRef(false);
  const fileInputRef = useRef(null);

  const startListening = useCallback(() => {
    if (listeningRef.current || loading) return;
    onMicNotice('');
    listeningRef.current = true;
    setListening(true);
    recognitionRef.current = startBrowserRecognition({
      language,
      onResult: (text) => {
        onTranscriptChange(text);
        onParse(text, language);
      },
      onError: (msg) => onMicNotice(msg),
      onEnd: () => {
        listeningRef.current = false;
        spaceHoldRef.current = false;
        setListening(false);
      },
    });
  }, [language, loading, onMicNotice, onParse, onTranscriptChange]);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    listeningRef.current = false;
    spaceHoldRef.current = false;
    setListening(false);
  }, []);

  const toggleMic = () => {
    if (listeningRef.current) {
      stopListening();
    } else {
      startListening();
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.code !== 'Space' || e.repeat) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
      e.preventDefault();
      if (!listeningRef.current && !loading) {
        spaceHoldRef.current = true;
        startListening();
      }
    };

    const handleKeyUp = (e) => {
      if (e.code !== 'Space') return;
      if (spaceHoldRef.current) {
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
  }, [loading, startListening, stopListening]);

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
      <div className="voice-header-centered">
        <h2>Speak or Test a Shop Command</h2>
        <p className="muted">Voice-first billing, udhaar &amp; stock in English, Hinglish, हिंदी, and ಕನ್ನಡ</p>
        <div className="lang-row">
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
      </div>

      <div className="voice-controls">
        <button
          type="button"
          className={`mic-btn ${listening ? 'mic-active' : ''}`}
          onClick={toggleMic}
          disabled={loading}
        >
          {listening ? <MicOff size={20} /> : <Mic size={20} />}
          <span>{listening ? 'Listening… Release Spacebar or Tap to Stop' : 'Tap to Speak (or Hold Spacebar)'}</span>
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
          <span>{loading ? 'Processing…' : 'Send'}</span>
        </button>
      </form>

      {lastCommand && (
        <div className="last-command-box">
          <div className="last-command-text">
            <span className="last-command-label">Last Command:</span>
            <span className="last-command-quote">&ldquo;{lastCommand.transcript}&rdquo;</span>
            {lastCommand.replyText && (
              <div className="last-command-reply">{lastCommand.replyText}</div>
            )}
          </div>
          {lastCommand.replyText && (
            <button
              type="button"
              className="icon-btn"
              onClick={() => onSpeakReply?.(lastCommand.replyText, lastCommand.language)}
              title="Replay spoken confirmation"
            >
              🔊
            </button>
          )}
        </div>
      )}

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

