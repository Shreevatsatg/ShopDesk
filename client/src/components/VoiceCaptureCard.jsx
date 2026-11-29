import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Upload, Send } from 'lucide-react';
import { LANGUAGES } from '../data/sampleCommands';
import {
  isMediaRecorderSupported,
  isSpeechRecognitionSupported,
  startAudioRecording,
  startBrowserRecognition,
} from '../utils/speech';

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
  const recorderRef = useRef(null);
  const liveTranscriptRef = useRef('');
  const listeningRef = useRef(false);
  const spaceHoldRef = useRef(false);
  const stoppingRef = useRef(false);
  const fileInputRef = useRef(null);

  const startListening = useCallback(async () => {
    if (listeningRef.current || loading || stoppingRef.current) return;
    onMicNotice('');
    liveTranscriptRef.current = '';
    onTranscriptChange('');
    listeningRef.current = true;
    setListening(true);

    // Run Browser SpeechRecognition in preview-only mode so the user sees live
    // transcription in the input box while speaking (never commits until stop).
    if (isSpeechRecognitionSupported()) {
      try {
        recognitionRef.current = startBrowserRecognition({
          language,
          onInterim: (liveText) => {
            liveTranscriptRef.current = liveText;
            onTranscriptChange(liveText);
          },
          onFinalComplete: (finalText) => {
            if (!sttKeyConfigured) {
              listeningRef.current = false;
              spaceHoldRef.current = false;
              stoppingRef.current = false;
              setListening(false);
              const textToSend = (finalText || liveTranscriptRef.current).trim();
              if (textToSend) {
                onTranscriptChange(textToSend);
                onParse(textToSend, language);
              } else {
                onMicNotice('No speech detected. Please try speaking closer to the mic.');
              }
            }
          },
          onError: (msg) => {
            if (!sttKeyConfigured) onMicNotice(msg);
          },
        });
      } catch {
        // Ignore preview recognition errors when Cloud STT is active
      }
    }

    // If Cloud STT (e.g. Groq Whisper) is configured, also record raw audio until user stops,
    // then send ONE audio blob to /api/stt -> /api/parse.
    if (sttKeyConfigured && isMediaRecorderSupported()) {
      try {
        recorderRef.current = await startAudioRecording();
        return;
      } catch (err) {
        recognitionRef.current?.stop();
        recognitionRef.current = null;
        listeningRef.current = false;
        spaceHoldRef.current = false;
        setListening(false);
        onMicNotice(`Mic permission error: ${err.message}`);
        return;
      }
    }

    if (!isSpeechRecognitionSupported()) {
      listeningRef.current = false;
      spaceHoldRef.current = false;
      setListening(false);
      onMicNotice('Browser speech recognition is not supported here. Type your command below.');
    }
  }, [language, loading, onMicNotice, onParse, onTranscriptChange, sttKeyConfigured]);

  const stopListening = useCallback(async () => {
    if (!listeningRef.current || stoppingRef.current) return;
    stoppingRef.current = true;
    listeningRef.current = false;
    spaceHoldRef.current = false;
    setListening(false);

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      recognitionRef.current = null;
    }

    if (recorderRef.current) {
      const rec = recorderRef.current;
      recorderRef.current = null;
      try {
        const blob = await rec.stop();
        if (blob && blob.size > 0) {
          onMicNotice('Transcribing audio with Cloud STT…');
          const file = new File([blob], 'recording.webm', { type: blob.type || 'audio/webm' });
          await onAudioUpload(file, language, liveTranscriptRef.current);
        } else if (liveTranscriptRef.current.trim()) {
          onParse(liveTranscriptRef.current.trim(), language);
        } else {
          onMicNotice('No audio captured. Please try again.');
        }
      } finally {
        stoppingRef.current = false;
      }
      return;
    }

    if (!sttKeyConfigured) {
      // Browser-only mode: onFinalComplete handles parsing once recognition ends
      return;
    }
    stoppingRef.current = false;
  }, [language, onAudioUpload, onMicNotice, onParse, sttKeyConfigured]);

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

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await onAudioUpload(file, language);
    e.target.value = '';
  };

  const speechSupported = isSpeechRecognitionSupported();

  return (
    <section className="card voice-card">
      <div className="voice-header-centered">
        <h2>Speak or Test a Shop Command</h2>
        <p className="muted">Voice-first billing, udhaar &amp; stock in English, Hinglish, हिंदी, and ಕನ್ನಡ</p>
        <div className="lang-pills" role="group" aria-label="Select Language">
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              className={`lang-pill ${language === l.code ? 'lang-pill-active' : ''}`}
              onClick={(e) => {
                e.currentTarget.blur();
                onLanguageChange(l.code);
              }}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      <div className="voice-controls">
        <button
          type="button"
          className={`mic-btn ${listening ? 'mic-active' : ''}`}
          onClick={(e) => {
            e.currentTarget.blur();
            toggleMic();
          }}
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
          Browser SpeechRecognition is unavailable in this browser. Type your command below or upload audio.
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
          placeholder="Speak or type your shop command..."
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

    </section>
  );
}

