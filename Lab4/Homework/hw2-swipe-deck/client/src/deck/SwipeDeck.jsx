import SwipeCard from './SwipeCard.jsx';
import { SCORE_TABLE } from './score.js';
import { useDeckKeyboard } from './useDeckKeyboard.js';
import { useSwipeDeck } from './useSwipeDeck.js';
import './deck.css';

const ACTIONS = [
  { direction: 'left', label: 'Nope (swipe left, ← key)', icon: '✕', className: 'action-nope' },
  { direction: 'up', label: 'Super like (swipe up, ↑ key)', icon: '★', className: 'action-super' },
  { direction: 'right', label: 'Like (swipe right, → key)', icon: '♥', className: 'action-like' },
];

const signed = (n) => (n > 0 ? `+${n}` : String(n));

export default function SwipeDeck({ profiles, api }) {
  const deck = useSwipeDeck(profiles, api);
  useDeckKeyboard({ onSwipe: deck.swipe, onUndo: deck.undo });

  return (
    <section className="deck-layout" aria-label="Swipe deck">
      <section className="deck-column">
        {deck.current ? (
          // key: a fresh card element per profile, so drag offsets never carry over.
          <SwipeCard key={deck.current.id} profile={deck.current} onSwipe={deck.swipe} />
        ) : (
          <article className="swipe-card empty-card" aria-labelledby="empty-title">
            <h2 id="empty-title">No more profiles — Hẹn Hò Nhưng Không Yêu 💔</h2>
            <p>Everyone has been swiped. Undo to bring the last card back.</p>
          </article>
        )}

        <ul className="actions">
          {ACTIONS.map(({ direction, label, icon, className }) => (
            <li key={direction}>
              <button
                type="button"
                className={`action ${className}`}
                aria-label={label}
                disabled={!deck.current}
                onClick={() => deck.swipe(direction)}
              >
                <span aria-hidden="true">{icon}</span>
              </button>
            </li>
          ))}
          <li>
            <button
              type="button"
              className="action action-undo"
              aria-label="Undo last swipe (Backspace)"
              disabled={!deck.canUndo}
              onClick={deck.undo}
            >
              <span aria-hidden="true">↶</span>
            </button>
          </li>
        </ul>
        <p className="hint">Drag the card, use the buttons, or press ← ↑ → and Backspace.</p>
      </section>

      <aside className="deck-panel" aria-label="Score and history">
        <dl className="stats">
          <dt>Score</dt>
          <dd data-testid="score">{deck.score}</dd>
          <dt>Swiped</dt>
          <dd>{deck.history.length}</dd>
          <dt>Left in deck</dt>
          <dd>{deck.remaining.length}</dd>
        </dl>
        <p className="score-rule">
          Like {signed(SCORE_TABLE.right)} · Nope {signed(SCORE_TABLE.left)} · Super {signed(SCORE_TABLE.up)}
        </p>

        <p className="announcer" data-testid="announcer" aria-live="polite">
          {deck.announcement}
        </p>
        {deck.error && (
          <p role="alert" className="error">
            {deck.error}{' '}
            <button type="button" className="link-button" onClick={deck.dismissError}>
              Dismiss
            </button>
          </p>
        )}

        <h3 className="panel-title">Undo stack (newest first)</h3>
        {deck.history.length === 0 ? (
          <p className="muted">No swipes yet.</p>
        ) : (
          <ol className="history" reversed>
            {deck.history.toReversed().map((entry) => (
              <li key={entry.key} className={`history-${entry.direction}`}>
                <span>{entry.name}</span>
                <span className="points">
                  {entry.direction} {signed(SCORE_TABLE[entry.direction])}
                  {entry.swipeId === null && ' · saving…'}
                </span>
              </li>
            ))}
          </ol>
        )}
      </aside>
    </section>
  );
}
