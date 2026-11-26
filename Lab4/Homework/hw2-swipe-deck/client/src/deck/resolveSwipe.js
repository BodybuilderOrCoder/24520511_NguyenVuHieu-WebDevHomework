export const SWIPE_THRESHOLD = 50;

/**
 * Turns a pointer drag (dx, dy in px) into a swipe direction, or null if the drag was too short.
 * Horizontal wins when it is the dominant axis; dragging down is not an action.
 * @returns {'left' | 'right' | 'up' | null}
 */
export function resolveSwipe(dx, dy, threshold = SWIPE_THRESHOLD) {
  const horizontal = Math.abs(dx) > threshold;
  const up = dy < -threshold;
  if (horizontal && (!up || Math.abs(dx) >= Math.abs(dy))) {
    return dx > 0 ? 'right' : 'left';
  }
  return up ? 'up' : null;
}
