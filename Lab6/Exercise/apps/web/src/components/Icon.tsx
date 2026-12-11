// Inline decorative icons (no icon dependency). Always aria-hidden: the button text carries the name.
const PATHS = {
  heart: 'M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.6 1.2 5.2 3 1.6-1.8 3.1-3 5.2-3 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z',
  check: 'M4 12.5l5 5L20 6.5',
  share: 'M15 5l5 5-5 5M20 10H9a5 5 0 0 0-5 5v4',
  upload: 'M12 16V4M6 10l6-6 6 6M4 20h16',
} as const;

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
