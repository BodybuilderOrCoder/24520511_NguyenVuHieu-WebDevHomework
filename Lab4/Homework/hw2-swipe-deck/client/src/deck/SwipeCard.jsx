import { useRef } from 'react';
import { resolveSwipe } from './resolveSwipe.js';

/**
 * Draggable profile card (Pointer Events). The drag offset is written to CSS custom properties
 * on the element directly — a pointermove never re-renders React.
 */
export default function SwipeCard({ profile, onSwipe }) {
  const cardRef = useRef(null);
  /** @type {import('react').RefObject<{ x: number, y: number } | null>} */
  const start = useRef(null);

  function setOffset(dx, dy) {
    const style = cardRef.current?.style;
    if (!style) return;
    // Unitless so CSS can derive both the translate (px) and the tilt (deg) from one value.
    style.setProperty('--dx', String(dx));
    style.setProperty('--dy', String(dy));
  }

  function reset() {
    start.current = null;
    cardRef.current?.classList.remove('dragging');
    setOffset(0, 0);
  }

  function handlePointerDown(event) {
    if (event.button !== undefined && event.button !== 0) return;
    start.current = { x: event.clientX, y: event.clientY };
    cardRef.current.classList.add('dragging');
    // Keep receiving moves even if the pointer leaves the card mid-drag.
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function handlePointerMove(event) {
    if (start.current === null) return;
    setOffset(event.clientX - start.current.x, event.clientY - start.current.y);
  }

  function handlePointerUp(event) {
    // Guard: pointerup can arrive without a pointerdown on this card (drag started elsewhere).
    if (start.current === null) return;
    const direction = resolveSwipe(event.clientX - start.current.x, event.clientY - start.current.y);
    reset();
    if (direction) onSwipe(direction);
  }

  return (
    <article
      ref={cardRef}
      className="swipe-card"
      data-testid="swipe-card"
      aria-roledescription="profile card"
      aria-labelledby={`profile-${profile.id}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={reset}
    >
      <img
        src={profile.photoUrl}
        alt={`Illustrated avatar of ${profile.name}`}
        width="480"
        height="600"
        draggable="false"
        fetchPriority="high"
      />
      <section className="card-body">
        <h2 id={`profile-${profile.id}`}>
          {profile.name}, <span className="age">{profile.age}</span>
        </h2>
        <p>{profile.bio}</p>
        <ul className="tags" aria-label="Interests">
          {profile.tags.map((tag) => (
            <li key={tag}>{tag}</li>
          ))}
        </ul>
      </section>
    </article>
  );
}
