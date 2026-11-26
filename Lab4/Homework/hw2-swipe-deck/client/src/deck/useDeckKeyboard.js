import { useEffect, useEffectEvent } from 'react';

const KEY_TO_DIRECTION = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up' };
const TYPING_TARGET = 'input, textarea, select, [contenteditable="true"]';

/**
 * Global keyboard shortcuts for the deck: ← → ↑ swipe, Backspace undoes.
 * Subscribing to `document` is a real external-system effect; useEffectEvent keeps the latest
 * handlers without re-subscribing on every render. Keys typed into form fields are ignored.
 */
export function useDeckKeyboard({ onSwipe, onUndo }) {
  const onKeyDown = useEffectEvent((event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target instanceof Element && event.target.closest(TYPING_TARGET)) return;

    const direction = KEY_TO_DIRECTION[event.key];
    if (direction) {
      event.preventDefault(); // arrows would otherwise scroll the page
      onSwipe(direction);
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      onUndo();
    }
  });

  useEffect(() => {
    const listener = (event) => onKeyDown(event);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);
}
