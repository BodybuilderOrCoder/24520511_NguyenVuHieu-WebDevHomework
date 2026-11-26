import { computeScore, SCORE_TABLE } from '../deck/score.js';
import { resolveSwipe, SWIPE_THRESHOLD } from '../deck/resolveSwipe.js';

describe('computeScore (asymmetric, pure)', () => {
  it('uses the contract table: right +10, left −5, up +25', () => {
    expect(SCORE_TABLE).toEqual({ right: 10, left: -5, up: 25 });
  });

  it.each([
    [[], 0],
    [['right'], 10],
    [['left'], -5],
    [['up'], 25],
    [['right', 'left', 'left'], 0],
    [['up', 'right', 'left'], 30],
    [['left', 'left', 'left'], -15],
  ])('%j → %i', (directions, expected) => {
    expect(computeScore(directions.map((direction) => ({ direction })))).toBe(expected);
  });

  it('ignores unknown directions instead of producing NaN', () => {
    expect(computeScore([{ direction: 'right' }, { direction: 'down' }])).toBe(10);
  });
});

describe('resolveSwipe (pointer gesture → direction)', () => {
  it('threshold is 50px', () => {
    expect(SWIPE_THRESHOLD).toBe(50);
  });

  it.each([
    [80, 0, 'right'],
    [-80, 10, 'left'],
    [5, -90, 'up'],
    [20, 0, null],
    [50, 0, null], // must be strictly greater than the threshold
    [0, 80, null], // dragging down is not an action
    [70, -60, 'right'], // horizontal wins when it is the dominant axis
    [30, -120, 'up'],
  ])('dx=%i dy=%i → %s', (dx, dy, expected) => {
    expect(resolveSwipe(dx, dy)).toBe(expected);
  });
});
