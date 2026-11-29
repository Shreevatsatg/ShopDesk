import { useEffect, useState } from 'react';
import { BarChart3, BookOpen, Mic, Store } from 'lucide-react';
import { commitAction, fetchStatus, parseCommand, resetDemo, uploadAudioForStt } from './api';
import { speakText } from './utils/speech';
import ProviderStatusBar from './components/ProviderStatusBar';
import VoiceCaptureCard from './components/VoiceCaptureCard';
import KhataStockPanel from './components/KhataStockPanel';
import DailyClosingCard from './components/DailyClosingCard';

function getRecordSection(tx) {
  if (tx.type === 'stock_update') return { label: 'Stock', cls: 'section-stock' };
  if (tx.type === 'credit_payment' || tx.payment_mode === 'credit') {
    return { label: 'Udhaar', cls: 'section-udhaar' };
  }
  return { label: 'Ledger', cls: 'section-ledger' };
}

function formatRecordTime(ts) {
  if (!ts) return '';
  const iso = ts.includes('T') ? ts : `${ts.replace(' ', 'T')}Z`;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return ts;
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function App() {
  const [activePage, setActivePage] = useState('voice');
  const [providers, setProviders] = useState(null);
  const [snapshot, setSnapshot] = useState(null);
  const [language, setLanguage] = useState('hinglish');
  const [transcript, setTranscript] = useState('');
  const [lastCommand, setLastCommand] = useState(null);
  const [loading, setLoading] = useState(false);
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
      setLastCommand({
        transcript: text,
        replyText: result.replyText,
        language: result.language || lang,
      });

      if (result.intent !== 'daily_closing' && result.intent !== 'stock_check') {
        const committed = await commitAction(result);
        if (committed.snapshot) setSnapshot(committed.snapshot);
      }

      speakText(result.replyText, lang, preferCloudTts);
      setTranscript('');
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
      setLastCommand(null);
      setTranscript('');
      setMicNotice('All shop data cleared to a clean slate.');
    } catch (err) {
      setError(err.message);
    }
  };

  const ledger = snapshot?.ledger || [];
  const txCount = ledger.length;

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
          <span>1. Voice Desk</span>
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
          <div className="voice-page-stack">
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
              lastCommand={lastCommand}
              onSpeakReply={(text, lang) => speakText(text, lang, preferCloudTts)}
            />

            <section className="card records-card">
              <div className="card-header">
                <div>
                  <h2>Recent Shop Records ({txCount})</h2>
                  <p className="muted">Latest entries at the top across Ledger, Udhaar &amp; Stock</p>
                </div>
              </div>

              {ledger.length === 0 ? (
                <p className="muted">No records yet. Speak a command or tap a sample above to add your first entry.</p>
              ) : (
                <ul className="ledger-list">
                  {ledger.map((tx) => {
                    const section = getRecordSection(tx);
                    return (
                      <li key={tx.id} className="ledger-row">
                        <div className="record-main">
                          <div className="record-top">
                            <span className={`section-badge ${section.cls}`}>{section.label}</span>
                            <span className="ledger-title">{tx.summary}</span>
                          </div>
                          {tx.items?.length > 0 && (
                            <div className="record-items">
                              {tx.items.map((it, idx) => (
                                <span key={`${tx.id}-${idx}`} className="record-item-chip">
                                  {it.quantity} {it.unit} {it.product_name}
                                </span>
                              ))}
                            </div>
                          )}
                          <div className="ledger-meta">
                            <span className={`mode-pill mode-${tx.payment_mode}`}>{tx.payment_mode}</span>
                            {tx.customer_name && <span>• Customer: {tx.customer_name}</span>}
                            <span>• {tx.language}</span>
                            {tx.created_at && <span>• {formatRecordTime(tx.created_at)}</span>}
                          </div>
                        </div>
                        {tx.total_amount > 0 && <strong className="amount">₹{tx.total_amount}</strong>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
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
