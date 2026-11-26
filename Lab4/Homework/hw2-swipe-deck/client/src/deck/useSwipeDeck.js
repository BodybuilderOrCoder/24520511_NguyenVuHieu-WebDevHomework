import { useState } from 'react';
import { swipeApi } from '../api.js';
import { computeScore, DIRECTION_LABEL } from './score.js';

/**
 * Minimal state: the swipe `history` (a LIFO stack). The deck, the top card and the score are
 * derived from `profiles − swiped ids` during render, so popping the stack puts the card back on top
 * without any extra bookkeeping.
 *
 * Persistence is optimistic: the swipe is applied immediately, then POSTed; a failed request rolls it back.
 *
 * @param {Array<{ id: string, name: string }>} profiles
 * @param {{ postSwipe: Function, deleteSwipe: Function }} [api]
 */
export function useSwipeDeck(profiles, api = swipeApi) {
  /** @type {[Array<{ key: string, profileId: string, name: string, direction: string, swipeId: string | null }>, Function]} */
  const [history, setHistory] = useState([]);
  const [announcement, setAnnouncement] = useState('');
  const [error, setError] = useState(null);

  // ── Derived during render ─────────────────────────────────────────────
  const swipedIds = new Set(history.map((entry) => entry.profileId));
  const remaining = profiles.filter((profile) => !swipedIds.has(profile.id));
  const current = remaining[0] ?? null;
  const score = computeScore(history);
  const last = history.at(-1) ?? null;
  // A swipe whose POST has not answered yet has no server id to DELETE — undo waits for it.
  const canUndo = last !== null && last.swipeId !== null;

  async function swipe(direction) {
    if (!current) return;
    const entry = { key: crypto.randomUUID(), profileId: current.id, name: current.name, direction, swipeId: null };
    setHistory((h) => [...h, entry]);
    setError(null);
    setAnnouncement(`${DIRECTION_LABEL[direction]} ${current.name}. Score ${computeScore([...history, entry])}.`);

    try {
      const saved = await api.postSwipe({ profileId: current.id, direction });
      setHistory((h) => h.map((e) => (e.key === entry.key ? { ...e, swipeId: saved.id } : e)));
    } catch (err) {
      setHistory((h) => h.filter((e) => e.key !== entry.key));
      setError(`Could not save your swipe on ${current.name} (${err.message}). The card is back on the deck.`);
    }
  }

  async function undo() {
    if (!canUndo) return;
    const popped = last;
    setHistory((h) => h.slice(0, -1)); // LIFO: only the most recent swipe can be undone
    setError(null);
    setAnnouncement(`Undone: ${popped.name} is back on top. Score ${computeScore(history.slice(0, -1))}.`);

    try {
      await api.deleteSwipe(popped.swipeId);
    } catch (err) {
      setHistory((h) => [...h, popped]);
      setError(`Could not undo the swipe on ${popped.name} (${err.message}). It is still saved.`);
    }
  }

  return { history, remaining, current, score, canUndo, announcement, error, swipe, undo, dismissError: () => setError(null) };
}
