import { useEffect, useId, useRef } from 'react';
import './lightbox.css';

/**
 * Native modal <dialog>. It is mounted only while a valid photoId is in the URL.
 * Every way of closing it (Esc, close button, backdrop) goes through dialog.close(),
 * which fires one `close` event → onClose removes photoId from the URL.
 *
 * @param {{ photo: import('../data/photos.js').Photo, photos: import('../data/photos.js').Photo[],
 *   onNavigate: (id: string) => void, onClose: () => void }} props
 */
export default function Lightbox({ photo, photos, onNavigate, onClose }) {
  const dialogRef = useRef(null);
  const titleId = useId();

  // Syncing with the browser's top layer is a real side effect. The `open` guard keeps
  // StrictMode's double effect from calling showModal() twice (InvalidStateError).
  // No cleanup close(): that would fire `close` and wipe photoId during StrictMode's re-run.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const index = photos.findIndex((p) => p.id === photo.id);
  const count = photos.length;

  function step(delta) {
    if (count === 0) return;
    const nextIndex = index === -1 ? 0 : (index + delta + count) % count;
    onNavigate(photos[nextIndex].id);
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      step(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      step(-1);
    }
  }

  // A click whose target is the <dialog> itself landed on the backdrop (the panel fills the box).
  function handleBackdropClick(event) {
    if (event.target === event.currentTarget) dialogRef.current.close();
  }

  return (
    // Esc is handled natively by <dialog>; the click handler only adds a pointer shortcut for the backdrop.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={dialogRef}
      className="lightbox"
      aria-labelledby={titleId}
      onClose={onClose}
      onKeyDown={handleKeyDown}
      onClick={handleBackdropClick}
    >
      <article className="lightbox-panel">
        <header className="lightbox-header">
          <h2 id={titleId}>{photo.caption}</h2>
          <button type="button" className="icon-button" aria-label="Close" onClick={() => dialogRef.current.close()}>
            <span aria-hidden="true">✕</span>
          </button>
        </header>
        <figure className="lightbox-figure">
          <img
            src={photo.src.replace('-480', '-960')}
            srcSet={photo.srcSet}
            sizes="(max-width: 1040px) 92vw, 960px"
            width={photo.width}
            height={photo.height}
            alt={photo.alt}
            decoding="async"
          />
          <figcaption>
            <span className="badge">{photo.category}</span>{' '}
            {index === -1 ? 'Not in the current filter' : `Photo ${index + 1} of ${count}`}
          </figcaption>
        </figure>
        <footer className="lightbox-controls">
          <button type="button" className="icon-button" aria-label="Previous photo" onClick={() => step(-1)}>
            <span aria-hidden="true">←</span>
          </button>
          <p className="hint">Use ← → to browse, Esc to close</p>
          <button type="button" className="icon-button" aria-label="Next photo" onClick={() => step(1)}>
            <span aria-hidden="true">→</span>
          </button>
        </footer>
      </article>
    </dialog>
  );
}
