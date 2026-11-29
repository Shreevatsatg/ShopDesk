import { useEffect, useState } from 'react';
import { BarChart3, BookOpen, Mic, Store } from 'lucide-react';
import { commitAction, fetchStatus, parseCommand, resetDemo, uploadAudioForStt } from './api';
import { speakText } from './utils/speech';
import ProviderStatusBar from './components/ProviderStatusBar';
import VoiceCaptureCard from './components/VoiceCaptureCard';
import ParsedPreviewCard from './components/ParsedPreviewCard';
import KhataStockPanel from './components/KhataStockPanel';
import DailyClosingCard from './components/DailyClosingCard';

export default function App() {
  const [activePage, setActivePage] = useState('voice');
  const [providers, setProviders] = useState(null);
  const [snapshot, setSnapshot] = useState(null);
  const [language, setLanguage] = useState('hinglish');
  const [transcript, setTranscript] = useState('');
  const [parsed, setParsed] = useState(null);
  const [loading, setLoading] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [micNotice, setMicNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetchStatus()
      .then((data) => {
        setProviders(data.providers);
        setSnapshot(data.snapshot);
      })
      .catch((err) => setError(err.message));
  }, []);

  const preferCloudTts = Boolean(providers?.tts?.keyConfigured);

  const handleParse = async (text, lang = language) => {
    setError('');
    setLoading(true);
    try {
      const result = await parseCommand(text, lang);
      setParsed(result);
      if (result.intent === 'daily_closing' || result.intent === 'stock_check') {
        speakText(result.replyText, lang, preferCloudTts);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAudioUpload = async (file, lang) => {
    setError('');
    setMicNotice('');
    setLoading(true);
    try {
      const res = await uploadAudioForStt(file, lang);
      if (res.ok && res.transcript) {
        setTranscript(res.transcript);
        await handleParse(res.transcript, lang);
      } else {
        setMicNotice(res.message || 'STT fallback: use browser mic or sample triggers.');
      }
    } catch (err) {
      setMicNotice(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCommit = async () => {
    if (!parsed) return;
    setCommitting(true);
    setError('');
    try {
      const res = await commitAction(parsed);
      if (res.snapshot) setSnapshot(res.snapshot);
      speakText(parsed.replyText, parsed.language || language, preferCloudTts);
      setParsed(null);
      setTranscript('');
      setMicNotice('Saved! Check Shop Khata & Stock or Daily Closing Summary.');
    } catch (err) {
      setError(err.message);
    } finally {
      setCommitting(false);
    }
  };

  const handleSpeakClosing = () => {
    const c = snapshot?.closing;
    if (!c) return;
    const text = `Today's closing: Cash sales ${c.cashSales} rupees, credit given ${c.creditGiven} rupees, pending dues ${c.pendingDues} rupees, and ${c.lowStockItems?.length || 0} low stock items.`;
    speakText(text, 'en', preferCloudTts);
  };

  const handleReset = async () => {
    try {
      const res = await resetDemo();
      setSnapshot(res.snapshot);
      setParsed(null);
      setTranscript('');
      setMicNotice('All shop data cleared to a clean slate.');
    } catch (err) {
      setError(err.message);
    }
  };

  const txCount = snapshot?.ledger?.length || 0;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">
            <Store size={22} />
          </div>
          <div>
            <h1>ShopDesk</h1>
            <p className="subtitle">Voice-First Kirana Khata, Stock & Daily Closing</p>
          </div>
        </div>
        <ProviderStatusBar providers={providers} />
      </header>

      <nav className="page-nav" aria-label="ShopDesk Pages">
        <button
          type="button"
          className={`page-nav-btn ${activePage === 'voice' ? 'page-nav-active' : ''}`}
          onClick={() => setActivePage('voice')}
        >
          <Mic size={18} />
          <span>1. Voice & Preview</span>
        </button>
        <button
          type="button"
          className={`page-nav-btn ${activePage === 'khata' ? 'page-nav-active' : ''}`}
          onClick={() => setActivePage('khata')}
        >
          <BookOpen size={18} />
          <span>2. Shop Khata & Stock ({txCount})</span>
        </button>
        <button
          type="button"
          className={`page-nav-btn ${activePage === 'closing' ? 'page-nav-active' : ''}`}
          onClick={() => setActivePage('closing')}
        >
          <BarChart3 size={18} />
          <span>3. Daily Closing Summary</span>
        </button>
      </nav>

      {error && <div className="error-banner">{error}</div>}

      <main className="page-content">
        {activePage === 'voice' && (
          <div className="voice-page-grid">
            <VoiceCaptureCard
              language={language}
              onLanguageChange={setLanguage}
              transcript={transcript}
              onTranscriptChange={setTranscript}
              onParse={handleParse}
              onAudioUpload={handleAudioUpload}
              sttKeyConfigured={Boolean(providers?.stt?.keyConfigured)}
              loading={loading}
              micNotice={micNotice}
              onMicNotice={setMicNotice}
            />
            <ParsedPreviewCard
              parsed={parsed}
              onChange={setParsed}
              onCommit={handleCommit}
              onDiscard={() => setParsed(null)}
              onSpeak={(text, lang) => speakText(text, lang, preferCloudTts)}
              committing={committing}
            />
          </div>
        )}

        {activePage === 'khata' && <KhataStockPanel snapshot={snapshot} />}

        {activePage === 'closing' && (
          <DailyClosingCard
            closing={snapshot?.closing}
            onSpeakClosing={handleSpeakClosing}
            onReset={handleReset}
          />
        )}
      </main>
    </div>
  );
}
