import mongoose from 'mongoose';

/**
 * Mongoose 8: plain async/await and no legacy connection options (they were removed in Mongoose 6+).
 * The URI only ever comes from the environment.
 * @param {string | undefined} uri
 */
export async function connectDb(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error('MONGODB_URI missing — copy .env.example to .env, or run `npm run dev:memory`');
  }
  await mongoose.connect(uri);
  return mongoose.connection;
}
