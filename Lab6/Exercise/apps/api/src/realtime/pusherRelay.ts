// Local Pusher-protocol relay (protocol 7), ported from Lab 5. The browser keeps the real `pusher-js`
// client (wsHost/wsPort point here); only the transport server is local. Production uses Pusher Channels.
import { randomInt } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { type WebSocket, WebSocketServer } from 'ws';

export interface PusherRelay {
  port: number;
  connectionCount: () => number;
  stats: () => { mode: 'local-relay'; activeConnections: number; totalConnections: number; delivered: number };
  trigger: (channel: string, event: string, data: unknown) => Promise<void>;
  close: () => Promise<void>;
}

export async function createPusherRelay({ port, key, host = '127.0.0.1' }: { port: number; key: string; host?: string }): Promise<PusherRelay> {
  const wss = new WebSocketServer({ port, host });
  const sockets = new Map<WebSocket, Set<string>>();
  let totalConnections = 0;
  let delivered = 0;

  const send = (ws: WebSocket, payload: object) => {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(payload));
  };

  wss.on('connection', (ws, req) => {
    const appKey = req.url?.match(/^\/app\/([^?/]+)/)?.[1];
    if (appKey !== key) {
      send(ws, { event: 'pusher:error', data: { code: 4001, message: 'App key not in use' } });
      ws.close(4001);
      return;
    }
    totalConnections += 1;
    const channels = new Set<string>();
    sockets.set(ws, channels);
    send(ws, {
      event: 'pusher:connection_established',
      data: JSON.stringify({ socket_id: `${randomInt(1e9)}.${randomInt(1e9)}`, activity_timeout: 120 }),
    });

    ws.on('message', (raw) => {
      let msg: { event?: unknown; data?: unknown };
      try {
        msg = JSON.parse(String(raw)) as typeof msg;
      } catch {
        return;
      }
      let data: { channel?: unknown } = {};
      try {
        data = (typeof msg.data === 'string' ? JSON.parse(msg.data || '{}') : (msg.data ?? {})) as typeof data;
      } catch {
        return;
      }
      if (msg.event === 'pusher:subscribe' && typeof data.channel === 'string') {
        channels.add(data.channel);
        send(ws, { event: 'pusher_internal:subscription_succeeded', channel: data.channel, data: '{}' });
      } else if (msg.event === 'pusher:unsubscribe' && typeof data.channel === 'string') {
        channels.delete(data.channel);
      } else if (msg.event === 'pusher:ping') {
        send(ws, { event: 'pusher:pong', data: '{}' });
      }
    });
    ws.on('close', () => sockets.delete(ws));
  });

  await new Promise<void>((resolve) => wss.once('listening', () => resolve()));

  return {
    port: (wss.address() as AddressInfo).port,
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
