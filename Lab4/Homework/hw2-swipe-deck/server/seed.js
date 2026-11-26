import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import { connectDb } from './db.js';
import { Profile } from './models/Profile.js';
import { Swipe } from './models/Swipe.js';

/** Fictional profiles for the "Hen Ho Nhung Khong Yeu" deck. Avatars live in client/public/avatars. */
export const PROFILES = [
  { name: 'Minh Anh', age: 22, bio: 'Replies in 3–5 business days. Loves matcha and mixed signals.', photoUrl: '/avatars/minh-anh.webp', tags: ['matcha', 'slow replies'] },
  { name: 'Quoc Bao', age: 25, bio: 'Gym at 6am, “we’ll see” at 6pm. Looking for something undefined.', photoUrl: '/avatars/quoc-bao.webp', tags: ['gym', 'undefined'] },
  { name: 'Thu Trang', age: 23, bio: 'Will share memes with you, will not share a label.', photoUrl: '/avatars/thu-trang.webp', tags: ['memes', 'no labels'] },
  { name: 'Gia Huy', age: 27, bio: 'Frontend dev. Commits to React 19, not to relationships.', photoUrl: '/avatars/gia-huy.webp', tags: ['react', 'commitment issues'] },
  { name: 'Ngoc Han', age: 24, bio: 'Coffee date? Sure. Second coffee date? Let me check my calendar.', photoUrl: '/avatars/ngoc-han.webp', tags: ['coffee', 'busy'] },
  { name: 'Duc Thinh', age: 26, bio: 'Plays PUBG until 2am. Left you on seen — strategically.', photoUrl: '/avatars/duc-thinh.webp', tags: ['pubg', 'seen'] },
  { name: 'Khanh Linh', age: 21, bio: 'Situationship veteran. Here for the vibes and the bubble tea.', photoUrl: '/avatars/khanh-linh.webp', tags: ['bubble tea', 'vibes'] },
  { name: 'Tuan Kiet', age: 28, bio: 'Says “I’m not ready” but plans trips with you anyway.', photoUrl: '/avatars/tuan-kiet.webp', tags: ['travel', 'not ready'] },
  { name: 'Bao Ngoc', age: 23, bio: 'Texts “haha” with zero emotion. Excellent at small talk.', photoUrl: '/avatars/bao-ngoc.webp', tags: ['small talk', 'haha'] },
  { name: 'Hoang Nam', age: 29, bio: 'Emotionally available on weekends only. Terms and conditions apply.', photoUrl: '/avatars/hoang-nam.webp', tags: ['weekends', 'fine print'] },
];

/** Idempotent: clears profiles and swipes, then inserts the seed set. */
export async function seedProfiles() {
  await Swipe.deleteMany({});
  await Profile.deleteMany({});
  await Profile.insertMany(PROFILES);
  return PROFILES.length;
}

// `npm run seed` — only when executed directly, not when imported by tests.
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    await connectDb();
    console.log(`Seeded ${await seedProfiles()} profiles`);
  } finally {
    await mongoose.disconnect();
  }
}
