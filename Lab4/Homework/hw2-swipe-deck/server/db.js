import mongoose from 'mongoose';

/**
 * Mongoose 8: async/await, no legacy flags (useNewUrlParser / useUnifiedTopology were removed).
 * The URI only ever comes from the environment — never hardcoded.
 * @param {string | undefined} uri
 */
export async function connectDb(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error('MONGODB_URI missing — copy .env.example to .env and set it');
  }
  await mongoose.connect(uri);
  return mongoose.connection;
}
