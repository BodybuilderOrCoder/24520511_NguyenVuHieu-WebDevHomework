import type { StorageConfig } from './storage/objectStorage.ts';

const required = (env: NodeJS.ProcessEnv, name: string) => {
  const value = env[name];
  if (!value) throw new Error(`${name} missing — copy .env.example to .env`);
  return value;
};

/** Storage settings come only from process.env (R2/S3 in production, the local emulator in development). */
export function storageConfigFromEnv(env: NodeJS.ProcessEnv = process.env): StorageConfig {
  return {
    endpoint: required(env, 'S3_ENDPOINT'),
    bucket: required(env, 'S3_BUCKET'),
    cdnBaseUrl: required(env, 'CDN_BASE_URL'),
    credentials: { accessKeyId: required(env, 'S3_ACCESS_KEY_ID'), secretAccessKey: required(env, 'S3_SECRET_ACCESS_KEY') },
  };
}
