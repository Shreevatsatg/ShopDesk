import { useState } from 'react';
import { BookOpen, Package, Users } from 'lucide-react';

function formatDateTime(ts) {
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

export default function KhataStockPanel({ snapshot }) {
  const [tab, setTab] = useState('ledger');
  const ledger = snapshot?.ledger || [];
  const customers = snapshot?.customers || [];
  const products = snapshot?.products || [];

  return (
    <section className="card khata-card">
      <div className="card-header">
        <h2>Shop Khata & Stock</h2>
        <div className="tabs" role="tablist">
          <button
            type="button"
            className={`tab-btn ${tab === 'ledger' ? 'tab-active' : ''}`}
            onClick={() => setTab('ledger')}
          >
            <BookOpen size={15} />
            <span>Ledger ({ledger.length})</span>
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'khata' ? 'tab-active' : ''}`}
            onClick={() => setTab('khata')}
          >
            <Users size={15} />
            <span>Udhaar ({customers.length})</span>
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'stock' ? 'tab-active' : ''}`}
            onClick={() => setTab('stock')}
          >
            <Package size={15} />
            <span>Stock ({products.length})</span>
          </button>
        </div>
      </div>

      {tab === 'ledger' && (
        <div className="list-scroll">
          {ledger.length === 0 ? (
            <p className="muted">No transactions yet. Speak or test a command on Page 1 to record a sale or udhaar.</p>
          ) : (
            <ul className="ledger-list">
              {ledger.map((tx) => (
                <li key={tx.id} className="ledger-row">
                  <div>
                    <div className="ledger-title">{tx.summary}</div>
                    <div className="ledger-meta">
                      <span className={`mode-pill mode-${tx.payment_mode}`}>{tx.payment_mode}</span>
                      {tx.customer_name && <span>• {tx.customer_name}</span>}
                      <span>• {tx.language}</span>
                      {tx.created_at && <span>• {formatDateTime(tx.created_at)}</span>}
                    </div>
                  </div>
                  {tx.total_amount > 0 && <strong className="amount">₹{tx.total_amount}</strong>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === 'khata' && (
        <div className="list-scroll">
          {customers.length === 0 ? (
            <p className="muted">No customer udhaar entries yet.</p>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Pending Udhaar</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td>{c.name}</td>
                    <td>
                      <span className={c.balance > 0 ? 'due-text' : 'settled-text'}>
                        ₹{c.balance}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'stock' && (
        <div className="list-scroll">
          {products.length === 0 ? (
            <p className="muted">No stock items yet. Speak e.g. &quot;Add 10 kg Atta to stock&quot; to add inventory.</p>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Rate</th>
                  <th>Stock</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => {
                  const isLow = p.stock_qty <= p.low_stock_threshold;
                  return (
                    <tr key={p.id} className={isLow ? 'low-stock-row' : ''}>
                      <td>
                        {p.name} {isLow && <span className="low-badge">LOW</span>}
                      </td>
                      <td>₹{p.price}/{p.unit}</td>
                      <td>
                        {p.stock_qty} {p.unit}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </section>
  );
}

