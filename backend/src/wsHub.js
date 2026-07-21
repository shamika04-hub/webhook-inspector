const { WebSocketServer, WebSocket } = require('ws');
const url = require('url');

/**
 * Maintains a set of connected dashboard clients keyed by inspection token,
 * so a captured request can be pushed in real time to every open dashboard
 * that is watching that particular inspection URL.
 */
class WsHub {
  constructor(server) {
    this.wss = new WebSocketServer({ server, path: '/ws' });
    this.rooms = new Map(); // token -> Set<ws>

    this.wss.on('connection', (ws, req) => {
      const { query } = url.parse(req.url, true);
      const token = query.token;

      if (!token) {
        ws.close(4000, 'Missing token query parameter');
        return;
      }

      this.join(token, ws);
      ws.isAlive = true;
      ws.on('pong', () => { ws.isAlive = true; });

      ws.on('close', () => this.leave(token, ws));
      ws.on('error', () => this.leave(token, ws));
    });

    // Heartbeat to prune dead connections every 30s
    this.heartbeat = setInterval(() => {
      for (const clients of this.rooms.values()) {
        for (const ws of clients) {
          if (ws.isAlive === false) {
            ws.terminate();
            continue;
          }
          ws.isAlive = false;
          ws.ping();
        }
      }
    }, 30000);
  }

  join(token, ws) {
    if (!this.rooms.has(token)) this.rooms.set(token, new Set());
    this.rooms.get(token).add(ws);
  }

  leave(token, ws) {
    const set = this.rooms.get(token);
    if (!set) return;
    set.delete(ws);
    if (set.size === 0) this.rooms.delete(token);
  }

  broadcast(token, payload) {
    const set = this.rooms.get(token);
    if (!set) return;
    const message = JSON.stringify(payload);
    for (const ws of set) {
      if (ws.readyState === WebSocket.OPEN) ws.send(message);
    }
  }
}

module.exports = { WsHub };
