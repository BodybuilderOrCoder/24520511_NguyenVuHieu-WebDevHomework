import { makePng } from './lib/png.ts';
import { Post } from './models/Post.ts';
import type { ObjectStorage } from './storage/objectStorage.ts';

// Synthetic sample posts for the classroom case study (not real match data). Each image is generated
// on the fly and uploaded through the same signed path as user uploads.
const SAMPLES = [
  { caption: 'Round 7 recoil trace, frame-by-frame — compare with the spray pattern in round 3.', hue: [32, 96, 160] },
  { caption: 'Handcam POV synced to the in-game clock: hands visible for the whole engagement.', hue: [24, 120, 88] },
  { caption: 'Telemetry export from the referee client. Timestamps match the broadcast VOD.', hue: [120, 72, 24] },
  { caption: 'Mouse-pad camera angle requested by the panel — uploaded unedited.', hue: [96, 40, 120] },
] as const;

export async function seedPosts(storage: ObjectStorage) {
  await Post.deleteMany({});
  const base = Date.parse('2026-12-09T09:00:00Z');
  for (const [i, sample] of SAMPLES.entries()) {
    const [r, g, b] = sample.hue;
    const png = makePng(320, 200, (x, y) => [
      Math.min(255, r + Math.round((x / 320) * 80)),
      Math.min(255, g + Math.round((y / 200) * 60)),
      Math.min(255, b + ((x + y) % 40 === 0 ? 90 : 0)),
    ]);
    const key = `evidence/seed-moderator/sample-${i + 1}.png`;
    await storage.putObject(key, png, 'image/png');
    await Post.create({
      authorUid: 'seed-moderator',
      username: i % 2 === 0 ? 'S3T Moderator' : 'Community Reviewer',
      caption: sample.caption,
      mediaUrl: storage.publicUrl(key),
      createdAt: new Date(base + i * 3_600_000),
    });
  }
  return SAMPLES.length;
}
