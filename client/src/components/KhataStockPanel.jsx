import { useState } from 'react';
import { BookOpen, Check, Package, Pencil, Trash2, Users, X } from 'lucide-react';
import {
  deleteCustomer,
  deleteProduct,
  deleteTransaction,
  updateCustomer,
  updateProduct,
  updateTransaction,
} from '../api';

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

export default function KhataStockPanel({ snapshot, onSnapshotChange, onError }) {
  const [tab, setTab] = useState('ledger');
  const [editingTxId, setEditingTxId] = useState(null);
  const [txForm, setTxForm] = useState({ summary: '', customer_name: '', payment_mode: 'cash', total_amount: 0 });
  const [editingCustId, setEditingCustId] = useState(null);
  const [custForm, setCustForm] = useState({ name: '', balance: 0 });
  const [editingProdId, setEditingProdId] = useState(null);
  const [prodForm, setProdForm] = useState({ name: '', price: 0, stock_qty: 0, unit: 'kg' });

  const ledger = snapshot?.ledger || [];
  const customers = snapshot?.customers || [];
  const products = snapshot?.products || [];

  const runAction = async (fn, onDone) => {
    onError?.('');
    try {
      const res = await fn();
      if (res.snapshot) onSnapshotChange?.(res.snapshot);
      onDone?.();
    } catch (err) {
      onError?.(err.message);
    }
  };

  return (
    <section className="card khata-card">
      <div className="card-header">
        <h2>Shop Khata &amp; Stock</h2>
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
                  {editingTxId === tx.id ? (
                    <div className="record-edit-form">
                      <input
                        type="text"
                        value={txForm.summary}
                        onChange={(e) => setTxForm({ ...txForm, summary: e.target.value })}
                        placeholder="Summary"
                      />
                      <input
                        type="text"
                        value={txForm.customer_name}
                        onChange={(e) => setTxForm({ ...txForm, customer_name: e.target.value })}
                        placeholder="Customer"
                      />
                      <select
                        value={txForm.payment_mode}
                        onChange={(e) => setTxForm({ ...txForm, payment_mode: e.target.value })}
                      >
                        <option value="cash">Cash</option>
                        <option value="credit">Credit / Udhaar</option>
                        <option value="upi">UPI</option>
                        <option value="n/a">N/A</option>
                      </select>
                      <input
                        type="number"
                        min="0"
                        value={txForm.total_amount}
                        onChange={(e) => setTxForm({ ...txForm, total_amount: Number(e.target.value) || 0 })}
                        placeholder="Amount"
                      />
                      <div className="record-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => runAction(() => updateTransaction(tx.id, txForm), () => setEditingTxId(null))}
                          title="Save"
                        >
                          <Check size={15} />
                        </button>
                        <button type="button" className="icon-btn" onClick={() => setEditingTxId(null)} title="Cancel">
                          <X size={15} />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div>
                        <div className="ledger-title">{tx.summary}</div>
                        <div className="ledger-meta">
                          <span className={`mode-pill mode-${tx.payment_mode}`}>{tx.payment_mode}</span>
                          {tx.customer_name && <span>• {tx.customer_name}</span>}
                          <span>• {tx.language}</span>
                          {tx.created_at && <span>• {formatDateTime(tx.created_at)}</span>}
                        </div>
                      </div>
                      <div className="record-right">
                        {tx.total_amount > 0 && <strong className="amount">₹{tx.total_amount}</strong>}
                        <div className="record-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => {
                              setEditingTxId(tx.id);
                              setTxForm({
                                summary: tx.summary || '',
                                customer_name: tx.customer_name || '',
                                payment_mode: tx.payment_mode || 'cash',
                                total_amount: Number(tx.total_amount || 0),
                              });
                            }}
                            title="Edit ledger entry"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn icon-btn-danger"
                            onClick={() => runAction(() => deleteTransaction(tx.id))}
                            title="Delete ledger entry"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    </>
                  )}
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
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id}>
                    {editingCustId === c.id ? (
                      <>
                        <td>
                          <input
                            type="text"
                            className="table-input"
                            value={custForm.name}
                            onChange={(e) => setCustForm({ ...custForm, name: e.target.value })}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min="0"
                            className="table-input"
                            value={custForm.balance}
                            onChange={(e) => setCustForm({ ...custForm, balance: Number(e.target.value) || 0 })}
                          />
                        </td>
                        <td>
                          <div className="record-actions">
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => runAction(() => updateCustomer(c.id, custForm), () => setEditingCustId(null))}
                              title="Save"
                            >
                              <Check size={15} />
                            </button>
                            <button type="button" className="icon-btn" onClick={() => setEditingCustId(null)} title="Cancel">
                              <X size={15} />
                            </button>
                          </div>
                        </td>
                      </>
                    ) : (
                      <>
                        <td>{c.name}</td>
                        <td>
                          <span className={c.balance > 0 ? 'due-text' : 'settled-text'}>₹{c.balance}</span>
                        </td>
                        <td>
                          <div className="record-actions">
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => {
                                setEditingCustId(c.id);
                                setCustForm({ name: c.name, balance: Number(c.balance || 0) });
                              }}
                              title="Edit customer"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn icon-btn-danger"
                              onClick={() => runAction(() => deleteCustomer(c.id))}
                              title="Delete customer"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </>
                    )}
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
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => {
                  const isLow = p.stock_qty <= p.low_stock_threshold;
                  return (
                    <tr key={p.id} className={isLow ? 'low-stock-row' : ''}>
                      {editingProdId === p.id ? (
                        <>
                          <td>
                            <input
                              type="text"
                              className="table-input"
                              value={prodForm.name}
                              onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              min="0"
                              className="table-input"
                              value={prodForm.price}
                              onChange={(e) => setProdForm({ ...prodForm, price: Number(e.target.value) || 0 })}
                            />
                          </td>
                          <td className="stock-edit-cell">
                            <input
                              type="number"
                              min="0"
                              className="table-input"
                              value={prodForm.stock_qty}
                              onChange={(e) => setProdForm({ ...prodForm, stock_qty: Number(e.target.value) || 0 })}
                            />
                            <input
                              type="text"
                              className="table-input table-input-sm"
                              value={prodForm.unit}
                              onChange={(e) => setProdForm({ ...prodForm, unit: e.target.value })}
                            />
                          </td>
                          <td>
                            <div className="record-actions">
                              <button
                                type="button"
                                className="icon-btn"
                                onClick={() => runAction(() => updateProduct(p.id, prodForm), () => setEditingProdId(null))}
                                title="Save"
                              >
                                <Check size={15} />
                              </button>
                              <button type="button" className="icon-btn" onClick={() => setEditingProdId(null)} title="Cancel">
                                <X size={15} />
                              </button>
                            </div>
                          </td>
                        </>
                      ) : (
                        <>
                          <td>
                            {p.name} {isLow && <span className="low-badge">LOW</span>}
                          </td>
                          <td>₹{p.price}/{p.unit}</td>
                          <td>
                            {p.stock_qty} {p.unit}
                          </td>
                          <td>
                            <div className="record-actions">
                              <button
                                type="button"
                                className="icon-btn"
                                onClick={() => {
                                  setEditingProdId(p.id);
                                  setProdForm({
                                    name: p.name,
                                    price: Number(p.price || 0),
                                    stock_qty: Number(p.stock_qty || 0),
                                    unit: p.unit || 'kg',
                                  });
                                }}
                                title="Edit stock item"
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                type="button"
                                className="icon-btn icon-btn-danger"
                                onClick={() => runAction(() => deleteProduct(p.id))}
                                title="Delete stock item"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </>
                      )}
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
