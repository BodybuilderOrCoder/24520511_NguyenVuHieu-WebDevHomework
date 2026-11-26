// First row is above the fold on desktop: load eagerly so it can be the LCP element.
const EAGER_COUNT = 4;
const THUMB_SIZES = '(max-width: 560px) calc(100vw - 2rem), 17rem';

/**
 * @param {{ photos: import('../data/photos.js').Photo[], onOpen: (id: string) => void,
 *   registerThumb: (id: string, el: HTMLButtonElement | null) => void }} props
 */
export default function PhotoGrid({ photos, onOpen, registerThumb }) {
  return (
    <ul className="photo-grid">
      {photos.map((photo, index) => (
        <li key={photo.id}>
          <figure className="photo-card">
            <button
              type="button"
              className="thumb"
              aria-label={`Open photo: ${photo.alt}`}
              ref={(el) => registerThumb(photo.id, el)}
              onClick={() => onOpen(photo.id)}
            >
              <img
                src={photo.src}
                srcSet={photo.srcSet}
                sizes={THUMB_SIZES}
                width={photo.width}
                height={photo.height}
                alt={photo.alt}
                loading={index < EAGER_COUNT ? 'eager' : 'lazy'}
                fetchPriority={index === 0 ? 'high' : undefined}
                decoding="async"
              />
            </button>
            <figcaption>
              <span className="badge">{photo.category}</span> {photo.caption}
            </figcaption>
          </figure>
        </li>
      ))}
    </ul>
  );
}
