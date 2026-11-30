import { fpsBadge } from '../components/ReelCard.jsx';
import { postMessage } from '../lib/api.js';
import { ROOMS } from '../state/appReducer.js';
import { confirmWithHuman } from './consentStore.js';

const PLAYERS = ['himass', 'tanvuu'];
const ROOM_IDS = ROOMS.map((room) => room.id);
const MAX_MESSAGE = 500;
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B-\u001F\u007F]/g;

// The browser does not validate arguments against inputSchema, so every tool validates by hand.
const fail = (message) => {
  throw new Error(message);
};

/** Ex 3.1 — read-only: answers from client state, never from chat content. */
export function searchEvidenceClipsTool(readClips) {
  return {
    name: 'searchEvidenceClips',
    description:
      'Query FPS telemetry and handcam evidence clips by player. Returns fps, vertical recoil, A/V sync offset and a NOMINAL/MARGINAL/DESYNC status for each clip.',
    inputSchema: {
      type: 'object',
      properties: { player: { type: 'string', enum: PLAYERS, description: 'Player tag' } },
      required: ['player'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    async execute({ player } = {}) {
      if (!PLAYERS.includes(player)) fail(`player must be one of: ${PLAYERS.join(', ')}`);
      const clips = readClips()
        .filter((clip) => clip.tag === player)
        .map((clip) => ({
          id: clip._id,
          title: clip.title,
          stage: clip.stage,
          fps: clip.fps,
          verticalRecoilDeg: clip.verticalRecoilDeg,
          syncOffsetMs: clip.syncOffsetMs,
          status: fpsBadge(clip.fps),
        }));
      return JSON.stringify({ player, count: clips.length, clips });
    },
  };
}

/** Ex 3.2 — mutating: validated input → human consent → network. Never the other way round. */
export function sendSupportMessageTool({ getToken }) {
  return {
    name: 'sendSupportMessage',
    description:
      'Post a public support/appeal message to a chat room as the signed-in user. The user always sees the exact text and must approve it first.',
    inputSchema: {
      type: 'object',
      properties: {
        roomId: { type: 'string', enum: ROOM_IDS },
        message: { type: 'string', minLength: 1, maxLength: MAX_MESSAGE },
      },
      required: ['roomId', 'message'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false },
    async execute({ roomId, message } = {}, client) {
      if (!ROOM_IDS.includes(roomId)) fail(`roomId must be one of: ${ROOM_IDS.join(', ')}`);
      // Strip control characters so the human approves exactly what will be stored.
      const text = typeof message === 'string' ? message.replace(CONTROL_CHARS, '').trim() : '';
      if (!text || text.length > MAX_MESSAGE) fail(`message must be 1-${MAX_MESSAGE} characters`);

      const approved = await confirmWithHuman(client, {
        title: 'Allow the browser agent to post?',
        roomLabel: ROOMS.find((room) => room.id === roomId).label,
        text,
      });
      if (!approved) fail('Action canceled by user');

      const token = await getToken();
      if (!token) fail('Sign in with Google before the agent can post');
      const saved = await postMessage(roomId, text, token, 'agent');
      return JSON.stringify({ posted: true, id: saved._id, roomId });
    },
  };
}
