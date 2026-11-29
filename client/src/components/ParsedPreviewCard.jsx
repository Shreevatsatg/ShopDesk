import { Check, Volume2, X } from 'lucide-react';

export default function ParsedPreviewCard({ parsed, onChange, onCommit, onDiscard, onSpeak, committing }) {
  if (!parsed) {
    return (
      <section className="card preview-card preview-empty">
        <h2>2. Live Parsed Action Preview</h2>
        <p className="muted">
          Speak a command or click any sample above to preview the structured customer, items, payment mode, and amount before saving.
        </p>
      </section>
    );
  }

  const isReadOnly = parsed.intent === 'daily_closing' || parsed.intent === 'stock_check';

  return (
    <section className="card preview-card">
      <div className="card-header">
        <div>
          <h2>2. Live Parsed Action Preview</h2>
          <p className="muted">Parser: {parsed.parser || 'local-rule'}</p>
        </div>
        <span className={`intent-badge intent-${parsed.intent}`}>{parsed.intent.replace('_', ' ').toUpperCase()}</span>
      </div>

      <div className="preview-grid">
        <label className="field">
          <span>Customer</span>
          <input
            type="text"
            value={parsed.customerName || ''}
            disabled={isReadOnly}
            placeholder="Walk-in / N/A"
            onChange={(e) => onChange({ ...parsed, customerName: e.target.value })}
          />
        </label>

        <label className="field">
          <span>Mode</span>
          <select
            value={parsed.paymentMode || 'cash'}
            disabled={isReadOnly || parsed.intent === 'stock_update'}
            onChange={(e) => onChange({ ...parsed, paymentMode: e.target.value })}
          >
            <option value="cash">Cash</option>
            <option value="credit">Credit / Udhaar</option>
            <option value="upi">UPI</option>
            <option value="n/a">N/A</option>
          </select>
        </label>

        <label className="field">
          <span>Amount (₹)</span>
          <input
            type="number"
            min="0"
            value={parsed.totalAmount ?? 0}
            disabled={isReadOnly || parsed.intent === 'stock_update'}
            onChange={(e) => onChange({ ...parsed, totalAmount: Number(e.target.value) || 0 })}
          />
        </label>
      </div>

      {parsed.items?.length > 0 && (
        <div className="parsed-items">
          <span className="field-label">Items Detected:</span>
          <div className="item-chips">
            {parsed.items.map((item, idx) => (
              <span key={`${item.name}-${idx}`} className="item-chip">
                {item.quantity} {item.unit} <strong>{item.name}</strong>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="reply-box">
        <div>
          <span className="field-label">Spoken Confirmation:</span>
          <p>{parsed.replyText}</p>
        </div>
        <button
          type="button"
          className="icon-btn"
          onClick={() => onSpeak(parsed.replyText, parsed.language)}
          title="Speak confirmation"
        >
          <Volume2 size={18} />
        </button>
      </div>

      <div className="preview-actions">
        {!isReadOnly ? (
          <button type="button" className="primary-btn" onClick={onCommit} disabled={committing}>
            <Check size={16} />
            <span>{committing ? 'Saving…' : 'Confirm & Save to Ledger'}</span>
          </button>
        ) : (
          <button type="button" className="primary-btn" onClick={() => onSpeak(parsed.replyText, parsed.language)}>
            <Volume2 size={16} />
            <span>Speak Answer Again</span>
          </button>
        )}
        <button type="button" className="secondary-btn" onClick={onDiscard} disabled={committing}>
          <X size={16} />
          <span>Clear</span>
        </button>
      </div>
    </section>
  );
}

