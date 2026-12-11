import { randomInt } from 'node:crypto';
import { WebSocketServer } from 'ws';

/**
 * Local Pusher-protocol relay (protocol 7) for offline development and automated verification.
 * The browser keeps using the real `pusher-js` client (wsHost/wsPort point here); only the transport
 * server is local. In production the server uses Pusher Channels instead (see broadcaster.js).
 *
 * @param {{ port: number, key: string, host?: string }} options
 */
export async function createPusherRelay({ port, key, host = '127.0.0.1' }) {
  const wss = new WebSocketServer({ port, host });
  /** @type {Map<import('ws').WebSocket, Set<string>>} */
  const sockets = new Map();
  let totalConnections = 0;
  let delivered = 0;

  const send = (ws, payload) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(payload));

  wss.on('connection', (ws, req) => {
    const appKey = req.url?.match(/^\/app\/([^?/]+)/)?.[1];
    if (appKey !== key) {
      send(ws, { event: 'pusher:error', data: { code: 4001, message: 'App key not in use' } });
      ws.close(4001);
      return;
    }
    totalConnections += 1;
    sockets.set(ws, new Set());
    send(ws, {
      event: 'pusher:connection_established',
      data: JSON.stringify({ socket_id: `${randomInt(1e9)}.${randomInt(1e9)}`, activity_timeout: 120 }),
    });

    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch {
        return;
      }
      const data = typeof msg.data === 'string' ? JSON.parse(msg.data || '{}') : msg.data || {};
      if (msg.event === 'pusher:subscribe' && typeof data.channel === 'string') {
        sockets.get(ws).add(data.channel);
        send(ws, { event: 'pusher_internal:subscription_succeeded', channel: data.channel, data: '{}' });
      } else if (msg.event === 'pusher:unsubscribe') {
        sockets.get(ws).delete(data.channel);
      } else if (msg.event === 'pusher:ping') {
        send(ws, { event: 'pusher:pong', data: '{}' });
      }
    });
    ws.on('close', () => sockets.delete(ws));
  });

  await new Promise((resolve) => wss.once('listening', resolve));

  return {
    port: wss.address().port,
    connectionCount: () => sockets.size,
    stats: () => ({ mode: 'local-relay', activeConnections: sockets.size, totalConnections, delivered }),
    async trigger(channel, event, data) {
      for (const [ws, channels] of sockets) {
        if (channels.has(channel)) {
          send(ws, { event, channel, data: JSON.stringify(data) });
          delivered += 1;
        }
      }
    },
    close: () =>
      new Promise((resolve) => {
        for (const ws of sockets.keys()) ws.terminate();
        wss.close(() => resolve());
      }),
  };
}
