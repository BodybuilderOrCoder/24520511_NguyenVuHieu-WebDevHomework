export const PROFILES = [
  { id: 'a1', name: 'Minh Anh', age: 22, bio: 'Replies in 3–5 business days.', photoUrl: '/avatars/minh-anh.webp', tags: ['matcha'] },
  { id: 'b2', name: 'Quoc Bao', age: 25, bio: 'Looking for something undefined.', photoUrl: '/avatars/quoc-bao.webp', tags: ['gym'] },
  { id: 'c3', name: 'Thu Trang', age: 23, bio: 'Will share memes, not a label.', photoUrl: '/avatars/thu-trang.webp', tags: ['memes'] },
];

/** Fake persistence layer: resolves like the real API unless told to fail. */
export function createFakeApi() {
  let n = 0;
  return {
    postSwipe: vi.fn(async ({ profileId, direction }) => ({ id: `s${++n}`, profileId, direction })),
    deleteSwipe: vi.fn(async () => {}),
  };
}
