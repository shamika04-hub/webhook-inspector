const BASE = '/api/inspections';

async function handle(res) {
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body.error) message = body.error;
    } catch { /* ignore */ }
    throw new Error(message);
  }
  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  listInspections: () => fetch(BASE).then(handle),
  createInspection: (name) =>
    fetch(BASE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    }).then(handle),
  deleteInspection: (token) =>
    fetch(`${BASE}/${token}`, { method: 'DELETE' }).then(handle),
  listRequests: (token) => fetch(`${BASE}/${token}/requests`).then(handle),
  getRequest: (token, id) => fetch(`${BASE}/${token}/requests/${id}`).then(handle),
  clearRequests: (token) =>
    fetch(`${BASE}/${token}/requests`, { method: 'DELETE' }).then(handle),
  replayRequest: (token, id, targetUrl) =>
    fetch(`${BASE}/${token}/requests/${id}/replay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUrl }),
    }).then(handle),
  listReplays: (token, id) => fetch(`${BASE}/${token}/requests/${id}/replays`).then(handle),
};
