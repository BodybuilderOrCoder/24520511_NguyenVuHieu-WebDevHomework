import { lazy, Suspense, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router';
import CategoryFilter from '../gallery/CategoryFilter.jsx';
import LightboxSkeleton from '../gallery/LightboxSkeleton.jsx';
import PhotoGrid from '../gallery/PhotoGrid.jsx';
import { withParam } from '../gallery/searchParams.js';
import { CATEGORIES, photos } from '../data/photos.js';
import '../gallery/gallery.css';

// The lightbox ships in its own chunk and is only fetched when a photo is opened.
const Lightbox = lazy(() => import('../gallery/Lightbox.jsx'));

const isCategory = (slug) => CATEGORIES.some((c) => c.slug === slug);

export default function GalleryPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  // Everything below is derived from the URL during render — no duplicated state.
  const categoryParam = searchParams.get('category');
  const category = isCategory(categoryParam) ? categoryParam : null;
  const photoId = searchParams.get('photoId');
  const visible = category ? photos.filter((p) => p.category === category) : photos;
  const selected = photoId ? (photos.find((p) => p.id === photoId) ?? null) : null;
  const selectedId = selected?.id ?? null;

  const setParam = (key, value, options) => setSearchParams((prev) => withParam(prev, key, value), options);

  // Focus management: when the lightbox goes away (Esc, button, backdrop or browser Back),
  // send focus back to the thumbnail of the photo that was last on screen.
  const thumbs = useRef(new Map());
  const lastShown = useRef(null);
  useEffect(() => {
    if (selectedId) {
      lastShown.current = selectedId;
      return;
    }
    const id = lastShown.current;
    lastShown.current = null;
    if (id) thumbs.current.get(id)?.focus();
  }, [selectedId]);

  const registerThumb = (id, el) => {
    if (el) thumbs.current.set(id, el);
    else thumbs.current.delete(id);
  };

  return (
    <>
      <header className="page-header">
        <h1>Evidence gallery</h1>
        <p className="lede">
          Filter by category and open any photo — the address bar always holds the current view, so you can share it.
        </p>
      </header>

      <CategoryFilter active={category} onSelect={(slug) => setParam('category', slug)} />

      {categoryParam && !category && (
        <output className="notice">Unknown category "{categoryParam}" — showing all photos.</output>
      )}

      {photoId && !selected && (
        <p role="alert" className="notice notice-error">
          Photo "{photoId}" was not found.{' '}
          <button type="button" className="link-button" onClick={() => setParam('photoId', null)}>
            Clear photo link
          </button>
        </p>
      )}

      <p className="count">
        Showing {visible.length} of {photos.length} photos
      </p>

      <PhotoGrid photos={visible} onOpen={(id) => setParam('photoId', id)} registerThumb={registerThumb} />

      {selected && (
        <Suspense fallback={<LightboxSkeleton />}>
          <Lightbox
            photo={selected}
            photos={visible}
            onNavigate={(id) => setParam('photoId', id, { replace: true })}
            onClose={() => setParam('photoId', null)}
          />
        </Suspense>
      )}
    </>
  );
}
