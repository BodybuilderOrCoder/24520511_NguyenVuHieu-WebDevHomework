/**
 * @typedef {'evidence' | 'landscape' | 'architecture'} Category
 * @typedef {{ id: string, category: Category, alt: string, caption: string,
 *   src: string, srcSet: string, width: number, height: number }} Photo
 */

export const CATEGORIES = /** @type {const} */ ([
  { slug: 'evidence', label: 'Evidence' },
  { slug: 'landscape', label: 'Landscape' },
  { slug: 'architecture', label: 'Architecture' },
]);

const SIZES = [480, 960];

/** @param {string} id */
const sources = (id) => ({
  src: `/photos/${id}-480.webp`,
  srcSet: SIZES.map((w) => `/photos/${id}-${w}.webp ${w}w`).join(', '),
  // Intrinsic size of the 480w file — the CSS scales it, the ratio (4:3) never changes.
  width: 480,
  height: 360,
});

/** @type {Photo[]} */
export const photos = [
  { id: 'p1', category: 'evidence', alt: 'Exhibit A-1: typed incident statement with a red seal stripe and a fingerprint mark', caption: 'Exhibit A-1 — signed incident statement' },
  { id: 'p2', category: 'landscape', alt: 'Purple mountain ridges under a peach sunset sky with a pale sun', caption: 'Ridge line at dusk' },
  { id: 'p3', category: 'architecture', alt: 'Night skyline of tall towers with warm lit windows against a navy sky', caption: 'Downtown towers after dark' },
  { id: 'p4', category: 'evidence', alt: 'Exhibit A-2: witness report on a blue-grey card with a blue tab and fingerprint mark', caption: 'Exhibit A-2 — witness report' },
  { id: 'p5', category: 'landscape', alt: 'Green forested hills under a clear blue sky with a soft yellow sun', caption: 'Green hills at noon' },
  { id: 'p6', category: 'architecture', alt: 'Grey office blocks with pale blue windows under a light morning sky', caption: 'Office district in the morning' },
  { id: 'p7', category: 'evidence', alt: 'Exhibit B-1: cream evidence sheet with an orange tab and a fingerprint mark on a dark table', caption: 'Exhibit B-1 — match log printout' },
  { id: 'p8', category: 'landscape', alt: 'Violet mountain layers under a twilight sky with a rising moon', caption: 'Moonrise over the valley' },
  { id: 'p9', category: 'architecture', alt: 'City skyline in silhouette against a magenta and coral sunset', caption: 'Skyline at sunset' },
  { id: 'p10', category: 'evidence', alt: 'Exhibit B-2: lavender evidence card with a purple tab and fingerprint mark', caption: 'Exhibit B-2 — referee notes' },
  { id: 'p11', category: 'landscape', alt: 'Rust-red canyon ridges under an orange sky with a large sun', caption: 'Canyon in the late afternoon' },
  { id: 'p12', category: 'architecture', alt: 'Dark high-rise towers with cyan and green lit windows at night', caption: 'Neon towers at night' },
].map((photo) => ({ ...photo, ...sources(photo.id) }));
