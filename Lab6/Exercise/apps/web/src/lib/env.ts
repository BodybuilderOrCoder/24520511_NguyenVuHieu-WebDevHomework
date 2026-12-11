import { z } from 'zod';

// Secret isolation (Ex 0.1): the client only ever sees public VITE_* configuration. Parsed once with
// Zod so a missing value fails loudly at start-up instead of as an undefined deep inside a hook.
const EnvSchema = z.object({
  VITE_API_URL: z.url().default('http://localhost:3001'),
  VITE_PUSHER_KEY: z.string().min(1),
  VITE_PUSHER_CLUSTER: z.string().min(1).default('ap1'),
  VITE_PUSHER_HOST: z.string().optional(),
  VITE_PUSHER_PORT: z.coerce.number().int().positive().optional(),
  VITE_FIREBASE_API_KEY: z.string().min(1),
  VITE_FIREBASE_AUTH_DOMAIN: z.string().min(1),
  VITE_FIREBASE_PROJECT_ID: z.string().min(1),
  VITE_FIREBASE_APP_ID: z.string().min(1),
  VITE_FIREBASE_AUTH_EMULATOR: z.url().optional(),
});

const emptyToUndefined = (record: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(record).map(([k, v]) => [k, v === '' ? undefined : v]));

export const env = EnvSchema.parse(emptyToUndefined({ ...import.meta.env }));
