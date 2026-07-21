import { useEffect, useRef, useState } from 'react';

/**
 * Subscribes to the live request feed for a given inspection token.
 * Reconnects automatically with backoff if the connection drops.
 */
export function useInspectionSocket(token, onMessage) {
  const [connected, setConnected] = useState(false);
  const callbackRef = useRef(onMessage);
  callbackRef.current = onMessage;

  useEffect(() => {
    if (!token) return;
    let ws;
    let closedByCleanup = false;
    let retryDelay = 1000;
    let retryTimer;

    function connect() {
      const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
      ws = new WebSocket(`${proto}://${window.location.host}/ws?token=${token}`);

      ws.onopen = () => {
        setConnected(true);
        retryDelay = 1000;
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          callbackRef.current?.(data);
        } catch {
          // ignore malformed message
        }
      };

      ws.onclose = () => {
        setConnected(false);
        if (!closedByCleanup) {
          retryTimer = setTimeout(connect, retryDelay);
          retryDelay = Math.min(retryDelay * 1.5, 10000);
        }
      };

      ws.onerror = () => ws.close();
    }

    connect();

    return () => {
      closedByCleanup = true;
      clearTimeout(retryTimer);
      ws?.close();
    };
  }, [token]);

  return connected;
}
