import { useEffect, useState } from 'react';
import { BarChart3, BookOpen, Check, Mic, Pencil, Store, Trash2, X } from 'lucide-react';
import {
  commitAction,
  deleteTransaction,
  fetchStatus,
  parseCommand,
  resetDemo,
  updateTransaction,
  uploadAudioForStt,
} from './api';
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
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ summary: '', customer_name: '', payment_mode: 'cash', total_amount: 0 });

  useEffect(() => {
    fetchStatus()
      .then((data) => {
        setProviders(data.providers);
        setSnapshot(data.snapshot);
        if (data.providers?.stt?.keyConfigured) {
          setLanguage('auto');
        }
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

  const handleAudioUpload = async (file, lang, fallbackText = '') => {
    setError('');
    setMicNotice('');
    setLoading(true);
    try {
      const res = await uploadAudioForStt(file, lang);
      if (res.ok && res.transcript?.trim()) {
        setTranscript(res.transcript);
        await handleParse(res.transcript, lang);
      } else if (fallbackText?.trim()) {
        setTranscript(fallbackText);
        await handleParse(fallbackText.trim(), lang);
      } else {
        setMicNotice(res.message || 'No speech detected in audio. Please try again.');
      }
    } catch (err) {
      if (fallbackText?.trim()) {
        setTranscript(fallbackText);
        await handleParse(fallbackText.trim(), lang);
      } else {
        setMicNotice(err.message);
      }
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
      setEditingId(null);
      setMicNotice('All shop data cleared to a clean slate.');
    } catch (err) {
      setError(err.message);
    }
  };

  const startEdit = (tx) => {
    setEditingId(tx.id);
    setEditForm({
      summary: tx.summary || '',
      customer_name: tx.customer_name || '',
      payment_mode: tx.payment_mode || 'cash',
      total_amount: Number(tx.total_amount || 0),
    });
  };

  const handleSaveEdit = async (id) => {
    setError('');
    try {
      const res = await updateTransaction(id, editForm);
      if (res.snapshot) setSnapshot(res.snapshot);
      setEditingId(null);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteRecord = async (id) => {
    setError('');
    try {
      const res = await deleteTransaction(id);
      if (res.snapshot) setSnapshot(res.snapshot);
      if (editingId === id) setEditingId(null);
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
                    const isEditing = editingId === tx.id;
                    return (
                      <li key={tx.id} className="ledger-row">
                        {isEditing ? (
                          <div className="record-edit-form">
                            <input
                              type="text"
                              value={editForm.summary}
                              onChange={(e) => setEditForm({ ...editForm, summary: e.target.value })}
                              placeholder="Summary"
                            />
                            <input
                              type="text"
                              value={editForm.customer_name}
                              onChange={(e) => setEditForm({ ...editForm, customer_name: e.target.value })}
                              placeholder="Customer"
                            />
                            <select
                              value={editForm.payment_mode}
                              onChange={(e) => setEditForm({ ...editForm, payment_mode: e.target.value })}
                            >
                              <option value="cash">Cash</option>
                              <option value="credit">Credit / Udhaar</option>
                              <option value="upi">UPI</option>
                              <option value="n/a">N/A</option>
                            </select>
                            <input
                              type="number"
                              min="0"
                              value={editForm.total_amount}
                              onChange={(e) => setEditForm({ ...editForm, total_amount: Number(e.target.value) || 0 })}
                              placeholder="Amount"
                            />
                            <div className="record-actions">
                              <button
                                type="button"
                                className="icon-btn"
                                onClick={() => handleSaveEdit(tx.id)}
                                title="Save changes"
                              >
                                <Check size={16} />
                              </button>
                              <button
                                type="button"
                                className="icon-btn"
                                onClick={() => setEditingId(null)}
                                title="Cancel edit"
                              >
                                <X size={16} />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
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
                            <div className="record-right">
                              {tx.total_amount > 0 && <strong className="amount">₹{tx.total_amount}</strong>}
                              <div className="record-actions">
                                <button
                                  type="button"
                                  className="icon-btn"
                                  onClick={() => startEdit(tx)}
                                  title="Edit record"
                                  aria-label="Edit record"
                                >
                                  <Pencil size={15} />
                                </button>
                                <button
                                  type="button"
                                  className="icon-btn icon-btn-danger"
                                  onClick={() => handleDeleteRecord(tx.id)}
                                  title="Delete record"
                                  aria-label="Delete record"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </div>
                          </>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        )}

        {activePage === 'khata' && (
          <KhataStockPanel snapshot={snapshot} onSnapshotChange={setSnapshot} onError={setError} />
        )}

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
