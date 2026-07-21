import React, { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import { useInspectionSocket } from './useInspectionSocket.js';
import Sidebar from './components/Sidebar.jsx';
import RequestFeed from './components/RequestFeed.jsx';
import RequestDetail from './components/RequestDetail.jsx';

export default function App() {
  const [inspections, setInspections] = useState([]);
  const [selectedToken, setSelectedToken] = useState(null);
  const [requests, setRequests] = useState([]);
  const [selectedRequestId, setSelectedRequestId] = useState(null);
  const [justArrivedId, setJustArrivedId] = useState(null);
  const [copied, setCopied] = useState(false);

  const refreshInspections = useCallback(() => {
    api.listInspections().then(setInspections).catch(() => {});
  }, []);

  useEffect(() => { refreshInspections(); }, [refreshInspections]);

  useEffect(() => {
    if (!selectedToken) { setRequests([]); return; }
    api.listRequests(selectedToken).then(setRequests).catch(() => {});
    setSelectedRequestId(null);
  }, [selectedToken]);

  const onSocketMessage = useCallback((msg) => {
    if (msg.type === 'request:new') {
      setRequests((prev) => [msg.payload, ...prev]);
      setJustArrivedId(msg.payload.id);
      setTimeout(() => setJustArrivedId((id) => (id === msg.payload.id ? null : id)), 1200);
      setInspections((prev) => prev.map((i) =>
        i.token === selectedToken ? { ...i, request_count: (i.request_count || 0) + 1 } : i
      ));
    }
  }, [selectedToken]);

  const connected = useInspectionSocket(selectedToken, onSocketMessage);

  async function handleCreate(name) {
    const insp = await api.createInspection(name);
    setInspections((prev) => [{ ...insp, request_count: 0 }, ...prev]);
    setSelectedToken(insp.token);
  }

  async function handleDelete(token) {
    if (!confirm('Delete this endpoint and all its captured requests?')) return;
    await api.deleteInspection(token);
    setInspections((prev) => prev.filter((i) => i.token !== token));
    if (selectedToken === token) setSelectedToken(null);
  }

  async function handleClear() {
    if (!selectedToken) return;
    await api.clearRequests(selectedToken);
    setRequests([]);
    setSelectedRequestId(null);
    setInspections((prev) => prev.map((i) => (i.token === selectedToken ? { ...i, request_count: 0 } : i)));
  }

  const captureUrl = selectedToken
    ? `${window.location.origin}/capture/${selectedToken}`
    : null;

  function copyUrl() {
    if (!captureUrl) return;
    navigator.clipboard.writeText(captureUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  const selected = inspections.find((i) => i.token === selectedToken);

  return (
    <div className="app-shell">
      <Sidebar
        inspections={inspections}
        selectedToken={selectedToken}
        onSelect={setSelectedToken}
        onCreate={handleCreate}
        onDelete={handleDelete}
      />

      <main className="main-panel">
        {!selectedToken ? (
          <div className="no-selection">
            <div className="no-selection-mark">◆</div>
            <h1>Webhook Inspector</h1>
            <p>Create an endpoint on the left to get a unique URL you can hand to Stripe,<br />
              GitHub, or any device — every request that hits it shows up here in real time.</p>
          </div>
        ) : (
          <>
            <div className="topbar">
              <div className="topbar-top">
                <h2>{selected?.name}</h2>
                <div className={`conn-status ${connected ? 'on' : 'off'}`}>
                  <span className="conn-dot" /> {connected ? 'Live' : 'Reconnecting…'}
                </div>
              </div>
              <div className="capture-url-row">
                <code className="capture-url mono">{captureUrl}</code>
                <button className="btn btn-outline btn-sm" onClick={copyUrl}>{copied ? 'Copied!' : 'Copy'}</button>
                <button className="btn btn-ghost btn-sm" onClick={handleClear}>Clear log</button>
              </div>
            </div>

            <div className="split">
              <div className="split-left">
                <RequestFeed
                  requests={requests}
                  selectedId={selectedRequestId}
                  onSelect={setSelectedRequestId}
                  justArrivedId={justArrivedId}
                />
              </div>
              <div className="split-right">
                <RequestDetail token={selectedToken} requestId={selectedRequestId} />
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
