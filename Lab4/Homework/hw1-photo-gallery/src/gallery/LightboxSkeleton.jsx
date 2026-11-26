/** Suspense fallback while the lightbox chunk downloads. Fixed overlay → takes no space in the page (CLS = 0). */
export default function LightboxSkeleton() {
  return (
    <section className="lightbox-skeleton" aria-busy="true" aria-live="polite" aria-label="Loading photo">
      <span className="skeleton-box" />
    </section>
  );
}
