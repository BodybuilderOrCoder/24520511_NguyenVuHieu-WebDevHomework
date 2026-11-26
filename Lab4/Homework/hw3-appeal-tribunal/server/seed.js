import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import { connectDb } from './db.js';
import { Appeal } from './models/Appeal.js';
import { Dossier } from './models/Dossier.js';

const DAY = 86_400_000;

/**
 * Simulated case data for the Himass & TanVuu case study named in the slides — NOT real rulings.
 * Dates are relative to the seed time so the demo always has one open and one closed appeal window.
 * @param {number} now
 */
export function buildDossiers(now = Date.now()) {
  const at = (offset) => new Date(now + offset);
  return [
    {
      playerID: 'himass',
      displayName: 'Himass',
      team: 'Saigon Phantoms (simulated)',
      violations: [
        { type: 'Unsportsmanlike in-game chat', severity: 2, evidenceUrl: 'https://evidence.example.org/himass/chat' },
        { type: 'Late lobby check-in', severity: 2, evidenceUrl: 'https://evidence.example.org/himass/lobby' },
      ],
      sanction: { type: 'Competitive ban', durationDays: 30, issuedAt: at(-2 * DAY) },
      appealDeadline: at(3 * DAY),
    },
    {
      playerID: 'tanvuu',
      displayName: 'TanVuu',
      team: 'Hanoi Vanguard (simulated)',
      violations: [
        { type: 'Unauthorised third-party overlay', severity: 4, evidenceUrl: 'https://evidence.example.org/tanvuu/overlay' },
        { type: 'Repeated pause abuse', severity: 3, evidenceUrl: 'https://evidence.example.org/tanvuu/pause' },
        { type: 'Ignoring a referee instruction', severity: 2, evidenceUrl: 'https://evidence.example.org/tanvuu/referee' },
      ],
      sanction: { type: 'Competitive ban', durationDays: 14, issuedAt: at(-9 * DAY) },
      appealDeadline: at(-1 * DAY),
    },
  ];
}

/** Idempotent: clears dossiers and appeals, then inserts the two case files. */
export async function seedDossiers(now = Date.now()) {
  await Appeal.deleteMany({});
  await Dossier.deleteMany({});
  const docs = buildDossiers(now);
  await Dossier.insertMany(docs);
  return docs.length;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    await connectDb();
    console.log(`Seeded ${await seedDossiers()} dossiers`);
  } finally {
    await mongoose.disconnect();
  }
}
