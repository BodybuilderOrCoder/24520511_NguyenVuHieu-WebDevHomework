import { Message } from '../models/Message.js';
import { ROOM_IDS } from '../rooms.js';

/**
 * HW3 scoped pipeline: inserts into the two public rooms only, and only the fields clients may see
 * (senderUid never leaves the database through the stream).
 */
export const MESSAGE_STREAM_PIPELINE = [
  { $match: { operationType: 'insert', 'fullDocument.roomId': { $in: ROOM_IDS } } },
  {
    $project: {
      operationType: 1,
      'fullDocument._id': 1,
      'fullDocument.roomId': 1,
      'fullDocument.text': 1,
      'fullDocument.senderName': 1,
      'fullDocument.role': 1,
      'fullDocument.createdAt': 1,
    },
  },
];

/**
 * Ex 2.2 — MongoDB Change Stream → broadcaster. Only `insert` events are forwarded, with `_id` as a
 * string so React can use it as a stable key. On error the stream is closed and reopened from the last
 * resume token, so a network blip neither crashes the process nor drops events.
 *
 * @param {{ trigger: (channel: string, event: string, data: object) => Promise<unknown> }} broadcaster
 * @param {{ log?: (msg: string) => void, retryMs?: number }} [options]
 */
export function startMessageStream(broadcaster, { log = console.warn, retryMs = 1000 } = {}) {
  let stream;
  let resumeAfter;
  let closed = false;
  let timer;
  const controller = {
    restarts: 0,
    ready: Promise.resolve(),
    current: () => stream,
    async close() {
      closed = true;
      clearTimeout(timer);
      await stream?.close();
    },
  };

  const open = () => {
    stream = Message.watch(MESSAGE_STREAM_PIPELINE, resumeAfter ? { resumeAfter } : {});
    // A change stream only sees events after its cursor exists; `ready` resolves once the driver has it.
    controller.ready = new Promise((resolve) => {
      if (stream.cursor?.id !== undefined) resolve();
      else stream.once('resumeTokenChanged', resolve);
      setTimeout(resolve, 500);
    });

    stream.on('change', async (change) => {
      resumeAfter = change._id;
      const doc = change.fullDocument;
      try {
        await broadcaster.trigger(`room-${doc.roomId}`, 'chat-message', {
          _id: doc._id.toString(),
          roomId: doc.roomId,
          text: doc.text,
          senderName: doc.senderName,
          role: doc.role,
          createdAt: doc.createdAt,
        });
      } catch (err) {
        log(`[changeStream] broadcast failed: ${err.message}`);
      }
    });

    stream.on('error', (err) => {
      log(`[changeStream] error, reopening in ${retryMs} ms: ${err.message}`);
      stream.close().catch(() => {});
      if (closed) return;
      timer = setTimeout(() => {
        controller.restarts += 1;
        open();
      }, retryMs);
    });
  };

  open();
  return controller;
}
