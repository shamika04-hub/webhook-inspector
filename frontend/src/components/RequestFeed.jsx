import React from 'react';

function timeAgo(iso) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const s = Math.floor(diffMs / 1000);
  if (s < 5) return 'just now';
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return new Date(iso).toLocaleDateString();
}

function methodBadgeClass(method) {
  return ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(method)
    ? `badge-${method}`
    : 'badge-OTHER';
}

export default function RequestFeed({ requests, selectedId, onSelect, justArrivedId }) {
  if (requests.length === 0) {
    return (
      <div className="feed-empty">
        <div className="feed-empty-pulse" />
        <p>Waiting for the first request…</p>
        <p className="feed-empty-sub">Send a request to your capture URL above and it will appear here in real time.</p>
      </div>
    );
  }

  return (
    <div className="feed-list">
      {requests.map((r) => (
        <div
          key={r.id}
          className={`feed-row ${r.id === selectedId ? 'active' : ''} ${r.id === justArrivedId ? 'blip' : ''}`}
          onClick={() => onSelect(r.id)}
        >
          <span className={`badge ${methodBadgeClass(r.method)}`}>{r.method}</span>
          <span className="feed-row-path mono" title={r.path}>{r.path}</span>
          <span className="feed-row-size mono">{r.content_length ? `${r.content_length}B` : '—'}</span>
          <span className="feed-row-time mono">{timeAgo(r.received_at)}</span>
        </div>
      ))}
    </div>
  );
}
