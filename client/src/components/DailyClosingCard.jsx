import { RotateCcw, Volume2 } from 'lucide-react';

export default function DailyClosingCard({ closing, onSpeakClosing, onReset }) {
  if (!closing) return null;

  return (
    <section className="card closing-card">
      <div className="card-header">
        <div>
          <h2>4. Daily Closing Summary</h2>
          <p className="muted">Today ({closing.date}) • {closing.transactionCount} entries</p>
        </div>
        <div className="closing-header-actions">
          <button type="button" className="secondary-btn" onClick={onSpeakClosing}>
            <Volume2 size={16} />
            <span>Speak Summary</span>
          </button>
          <button type="button" className="ghost-btn" onClick={onReset} title="Clear all shop data">
            <RotateCcw size={15} />
            <span>Clear All Data</span>
          </button>
        </div>
      </div>

      <div className="metrics-grid">
        <div className="metric-box metric-cash">
          <span className="metric-label">Cash / UPI Sales</span>
          <strong className="metric-value">₹{closing.cashSales}</strong>
        </div>
        <div className="metric-box metric-credit">
          <span className="metric-label">Udhaar Given Today</span>
          <strong className="metric-value">₹{closing.creditGiven}</strong>
        </div>
        <div className="metric-box metric-dues">
          <span className="metric-label">Total Pending Dues</span>
          <strong className="metric-value">₹{closing.pendingDues}</strong>
        </div>
        <div className="metric-box metric-low">
          <span className="metric-label">Low-Stock Alerts</span>
          <strong className="metric-value">{closing.lowStockItems?.length || 0}</strong>
        </div>
      </div>

      {closing.lowStockItems?.length > 0 && (
        <div className="low-stock-strip">
          <strong>Restock soon:</strong>{' '}
          {closing.lowStockItems.map((i) => `${i.name} (${i.stock_qty} ${i.unit})`).join(', ')}
        </div>
      )}
    </section>
  );
}

