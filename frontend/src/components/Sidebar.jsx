import React, { useState } from 'react';

export default function Sidebar({ inspections, selectedToken, onSelect, onCreate, onDelete }) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');

  async function submit(e) {
    e.preventDefault();
    const finalName = name.trim() || 'Untitled Endpoint';
    setName('');
    setCreating(false);
    await onCreate(finalName);
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <span className="sidebar-brand-mark">◆</span>
        <span>Webhook Inspector</span>
      </div>

      {creating ? (
        <form className="new-endpoint-form" onSubmit={submit}>
          <input
            autoFocus
            placeholder="Endpoint name…"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape') setCreating(false); }}
          />
          <div className="new-endpoint-actions">
            <button type="submit" className="btn btn-amber btn-sm">Create</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCreating(false)}>Cancel</button>
          </div>
        </form>
      ) : (
        <button className="btn btn-outline new-endpoint-btn" onClick={() => setCreating(true)}>
          + New endpoint
        </button>
      )}

      <div className="sidebar-list">
        {inspections.length === 0 && (
          <p className="sidebar-empty">No endpoints yet. Create one to get a unique inspection URL.</p>
        )}
        {inspections.map((insp) => (
          <div
            key={insp.token}
            className={`sidebar-item ${insp.token === selectedToken ? 'active' : ''}`}
            onClick={() => onSelect(insp.token)}
          >
            <div className="sidebar-item-main">
              <div className="sidebar-item-name">{insp.name}</div>
              <div className="sidebar-item-meta mono">
                {insp.request_count ?? 0} req{(insp.request_count ?? 0) === 1 ? '' : 's'}
              </div>
            </div>
            <button
              className="sidebar-item-delete"
              title="Delete endpoint"
              onClick={(e) => { e.stopPropagation(); onDelete(insp.token); }}
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </aside>
  );
}
