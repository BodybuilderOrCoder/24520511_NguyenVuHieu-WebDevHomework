import mongoose from 'mongoose';

/**
 * Mongoose 8: plain async/await, no callbacks and none of the removed connection flags
 * (`useNewUrlParser`, `useUnifiedTopology` are lint-banned). The URI only ever comes from the environment.
 */
export async function connectDb(uri = process.env.MONGODB_URI) {
  if (!uri) throw new Error('MONGODB_URI missing — copy .env.example to .env, or run `npm run dev`');
  await mongoose.connect(uri);
  return mongoose.connection;
}
