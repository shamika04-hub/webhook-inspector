import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

function prettyBody(request) {
  if (request.body_json) return JSON.stringify(request.body_json, null, 2);
  return request.body_raw || '(empty body)';
}

export default function RequestDetail({ token, requestId }) {
  const [request, setRequest] = useState(null);
  const [tab, setTab] = useState('body');
  const [targetUrl, setTargetUrl] = useState('');
  const [replaying, setReplaying] = useState(false);
  const [replayResult, setReplayResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setRequest(null);
    setReplayResult(null);
    setError(null);
    if (!requestId) return;
    api.getRequest(token, requestId).then((r) => {
      if (!cancelled) setRequest(r);
    }).catch((e) => setError(e.message));
    return () => { cancelled = true; };
  }, [token, requestId]);

  if (!requestId) {
    return (
      <div className="detail-empty">
        <p>Select a request to inspect its headers, body, and timing.</p>
      </div>
    );
  }

  if (!request) return <div className="detail-empty"><p>Loading…</p></div>;

  async function handleReplay(e) {
    e.preventDefault();
    if (!targetUrl.trim()) return;
    setReplaying(true);
    setReplayResult(null);
    try {
      const result = await api.replayRequest(token, request.id, targetUrl.trim());
      setReplayResult({ ok: true, ...result.replay });
    } catch (err) {
      setReplayResult({ ok: false, error: err.message });
    } finally {
      setReplaying(false);
    }
  }

  return (
    <div className="detail-panel">
      <div className="detail-header">
        <span className={`badge badge-${['GET','POST','PUT','PATCH','DELETE'].includes(request.method) ? request.method : 'OTHER'}`}>
          {request.method}
        </span>
        <span className="detail-path mono">{request.path}</span>
        <span className="detail-time mono">{new Date(request.received_at).toLocaleString()}</span>
      </div>

      <div className="detail-tabs">
        {['body', 'headers', 'query', 'replay'].map((t) => (
          <button
            key={t}
            className={`detail-tab ${tab === t ? 'active' : ''}`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="detail-content">
        {tab === 'body' && (
          <pre className="detail-pre mono">{prettyBody(request)}</pre>
        )}

        {tab === 'headers' && (
          <table className="kv-table mono">
            <tbody>
              {Object.entries(request.headers || {}).map(([k, v]) => (
                <tr key={k}><td className="kv-key">{k}</td><td className="kv-val">{String(v)}</td></tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'query' && (
          Object.keys(request.query || {}).length === 0 ? (
            <p className="detail-muted">No query parameters.</p>
          ) : (
            <table className="kv-table mono">
              <tbody>
                {Object.entries(request.query || {}).map(([k, v]) => (
                  <tr key={k}><td className="kv-key">{k}</td><td className="kv-val">{String(v)}</td></tr>
                ))}
              </tbody>
            </table>
          )
        )}

        {tab === 'replay' && (
          <div className="replay-panel">
            <p className="detail-muted">
              Resend this exact request — same method, headers, and body — to any URL, without waiting
              for the original event to fire again.
            </p>
            <form onSubmit={handleReplay} className="replay-form">
              <input
                className="mono"
                placeholder="http://localhost:3000/webhooks/stripe"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
              />
              <button className="btn btn-amber" disabled={replaying} type="submit">
                {replaying ? 'Sending…' : 'Replay request'}
              </button>
            </form>

            {replayResult && (
              <div className={`replay-result ${replayResult.ok ? 'ok' : 'err'}`}>
                {replayResult.ok ? (
                  <>
                    <div className="replay-result-status mono">
                      {replayResult.status_code ?? '—'} · {replayResult.duration_ms}ms
                    </div>
                    <pre className="detail-pre mono">{replayResult.response_body || '(empty response)'}</pre>
                  </>
                ) : (
                  <div className="replay-result-status mono">Failed: {replayResult.error}</div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
