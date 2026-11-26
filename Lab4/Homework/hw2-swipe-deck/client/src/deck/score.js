/** Asymmetric scoring table (contract: project-rules.md §D). */
export const SCORE_TABLE = Object.freeze({ right: 10, left: -5, up: 25 });

export const DIRECTION_LABEL = Object.freeze({ right: 'Liked', left: 'Noped', up: 'Super liked' });

/**
 * Pure: the score is derived from the swipe history on every render — never stored in state.
 * @param {Array<{ direction: string }>} history
 */
export function computeScore(history) {
  return history.reduce((total, { direction }) => total + (SCORE_TABLE[direction] ?? 0), 0);
}
