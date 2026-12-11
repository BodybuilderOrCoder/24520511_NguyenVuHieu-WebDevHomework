import { fileURLToPath } from 'node:url';

const CLIENT_DIST = fileURLToPath(new URL('../client/dist', import.meta.url));
const origin = (url) => new URL(url).origin;

/**
 * HW3 Content-Security-Policy allow-list, built from the same env the client was built with.
 * Cloud defaults: Firebase Auth endpoints + Pusher Channels for VITE_PUSHER_CLUSTER. The local relay and
 * the Auth Emulator are allowed only when their variables are set.
 */
export function buildCsp(env = process.env) {
  const connectSrc = ["'self'", 'https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com'];
  const frameSrc = [];
  if (env.VITE_PUSHER_HOST) {
    connectSrc.push(`ws://${env.VITE_PUSHER_HOST}:${env.VITE_PUSHER_PORT || 6001}`);
  } else if (env.VITE_PUSHER_CLUSTER) {
    connectSrc.push(`wss://ws-${env.VITE_PUSHER_CLUSTER}.pusher.com`, `https://sockjs-${env.VITE_PUSHER_CLUSTER}.pusher.com`);
  }
  if (env.VITE_FIREBASE_AUTH_DOMAIN) frameSrc.push(`https://${env.VITE_FIREBASE_AUTH_DOMAIN}`);
  if (env.VITE_FIREBASE_AUTH_EMULATOR) {
    connectSrc.push(origin(env.VITE_FIREBASE_AUTH_EMULATOR));
    frameSrc.push(origin(env.VITE_FIREBASE_AUTH_EMULATOR));
  }
  if (env.VITE_API_URL) connectSrc.push(origin(env.VITE_API_URL));
  return {
    connectSrc: [...new Set(connectSrc)],
    frameSrc,
    scriptSrc: ["'self'", 'https://apis.google.com'],
    imgSrc: ["'self'", 'data:'],
    mediaSrc: ["'self'"],
  };
}

/** Reads and checks the server environment. Throws (process exits) when a required value is missing. */
export function loadConfig(env = process.env) {
  if (!env.MONGODB_URI) throw new Error('MONGODB_URI missing — copy .env.example to .env, or run `npm run dev:memory`');
  if (!env.VOTER_HASH_SECRET) throw new Error('VOTER_HASH_SECRET missing — set a long random value in .env');
  return {
    port: Number(env.PORT || 3001),
    mongoUri: env.MONGODB_URI,
    voterSecret: env.VOTER_HASH_SECRET,
    clientOrigin: env.CLIENT_ORIGIN || 'http://localhost:5173',
    readLimit: Number(env.READ_RATE_LIMIT || 100),
    trustProxy: env.TRUST_PROXY ? Number(env.TRUST_PROXY) : false,
    staticDir: env.SERVE_CLIENT === '1' ? CLIENT_DIST : null,
    csp: buildCsp(env),
  };
}
