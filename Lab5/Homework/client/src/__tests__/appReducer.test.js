import { appReducer, initialState, TABS } from '../state/appReducer.js';

const clip = (id, tag = 'himass', extra = {}) => ({ _id: id, title: `Clip ${id}`, tag, endorsements: 0, ...extra });

function deepFreeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

describe('appReducer (pure)', () => {
  const frozen = () => deepFreeze(structuredClone(initialState));

  it('starts with arrays (never "") and page 1', () => {
    expect(initialState.evidenceList).toEqual([]);
    expect(initialState.messages).toEqual([]);
    expect(initialState.currentPage).toBe(1);
    expect(initialState.theme).toBe('dark');
  });

  it('returns the same reference for unknown actions', () => {
    const s = frozen();
    expect(appReducer(s, { type: 'NOPE' })).toBe(s);
  });

  it('TOGGLE_THEME flips dark <-> light without mutating', () => {
    const s = frozen();
    const next = appReducer(s, { type: 'TOGGLE_THEME' });
    expect(next.theme).toBe('light');
    expect(appReducer(next, { type: 'TOGGLE_THEME' }).theme).toBe('dark');
    expect(s.theme).toBe('dark');
  });

  it('SET_TAB only accepts known tabs', () => {
    const s = frozen();
    expect(appReducer(s, { type: 'SET_TAB', tab: 'reels' }).activeTab).toBe('reels');
    expect(appReducer(s, { type: 'SET_TAB', tab: 'admin' })).toBe(s);
  });

  it('EVIDENCE_LOADED stores the list', () => {
    const list = [clip('a'), clip('b')];
    expect(appReducer(frozen(), { type: 'EVIDENCE_LOADED', payload: list }).evidenceList).toEqual(list);
  });

  it('SET_FILTER resets to page 1', () => {
    const s = deepFreeze({ ...structuredClone(initialState), currentPage: 3 });
    const next = appReducer(s, { type: 'SET_FILTER', tag: 'tanvuu' });
    expect(next).toMatchObject({ filterTag: 'tanvuu', currentPage: 1 });
  });

  it('SET_PAGE never goes below 1', () => {
    expect(appReducer(frozen(), { type: 'SET_PAGE', page: 4 }).currentPage).toBe(4);
    expect(appReducer(frozen(), { type: 'SET_PAGE', page: 0 }).currentPage).toBe(1);
  });

  it('SET_ROOM switches room and clears messages', () => {
    const s = deepFreeze({ ...structuredClone(initialState), messages: [{ _id: 'm1', roomId: 'appeal-hub' }] });
    const next = appReducer(s, { type: 'SET_ROOM', roomId: 'hen-ho' });
    expect(next).toMatchObject({ activeRoom: 'hen-ho', messages: [] });
  });

  it('MESSAGES_LOADED is ignored when it belongs to another room (stale response)', () => {
    const s = frozen();
    expect(appReducer(s, { type: 'MESSAGES_LOADED', roomId: 'hen-ho', payload: [{ _id: 'x' }] })).toBe(s);
    const ok = appReducer(s, { type: 'MESSAGES_LOADED', roomId: 'appeal-hub', payload: [{ _id: 'x' }] });
    expect(ok.messages).toHaveLength(1);
  });

  it('MESSAGES_LOADED keeps messages pushed before the history response arrived', () => {
    const pushed = { _id: 'live', roomId: 'appeal-hub', text: 'arrived first' };
    const s = appReducer(frozen(), { type: 'APPEND_MESSAGE', payload: pushed });
    const next = appReducer(s, { type: 'MESSAGES_LOADED', roomId: 'appeal-hub', payload: [{ _id: 'old' }, { _id: 'live' }] });
    expect(next.messages.map((m) => m._id)).toEqual(['old', 'live']);
  });

  it('APPEND_MESSAGE de-duplicates by _id and ignores other rooms', () => {
    const msg = { _id: 'm1', roomId: 'appeal-hub', text: 'hi' };
    const once = appReducer(frozen(), { type: 'APPEND_MESSAGE', payload: msg });
    expect(once.messages).toEqual([msg]);
    expect(appReducer(once, { type: 'APPEND_MESSAGE', payload: msg })).toBe(once);
    expect(appReducer(once, { type: 'APPEND_MESSAGE', payload: { ...msg, _id: 'm2', roomId: 'hen-ho' } })).toBe(once);
  });
});

describe('appReducer — HW1 / HW2 additions (pure)', () => {
  const s0 = { ...initialState, evidenceList: [clip('a', 'himass'), clip('b', 'tanvuu')] };

  it('has the case tab and empty HW state', () => {
    expect(TABS).toEqual(['evidence', 'reels', 'case', 'chat']);
    expect(initialState.reelFilter).toEqual({ player: '', stage: '', zone: '' });
    expect(initialState.signatures).toEqual({ uid: null, reelIds: [] });
    expect(initialState.appealsVersion).toBe(0);
  });

  it('SET_REEL_FILTER changes one known key only', () => {
    const next = appReducer(s0, { type: 'SET_REEL_FILTER', key: 'zone', value: 'KR' });
    expect(next.reelFilter).toEqual({ player: '', stage: '', zone: 'KR' });
    expect(s0.reelFilter.zone).toBe('');
    expect(appReducer(s0, { type: 'SET_REEL_FILTER', key: 'endorsements', value: 1 })).toBe(s0);
  });

  it('SIGNATURES_LOADED stores the owner uid with the ids', () => {
    const next = appReducer(s0, { type: 'SIGNATURES_LOADED', uid: 'u1', reelIds: ['a'] });
    expect(next.signatures).toEqual({ uid: 'u1', reelIds: ['a'] });
  });

  it('REEL_SIGNED replaces the clip by _id and records the signature once', () => {
    const loaded = appReducer(s0, { type: 'SIGNATURES_LOADED', uid: 'u1', reelIds: [] });
    const next = appReducer(loaded, { type: 'REEL_SIGNED', uid: 'u1', payload: clip('b', 'tanvuu', { endorsements: 7 }) });
    expect(next.evidenceList[1].endorsements).toBe(7);
    expect(next.evidenceList[0]).toBe(loaded.evidenceList[0]);
    expect(next.signatures.reelIds).toEqual(['b']);
    const again = appReducer(next, { type: 'REEL_ALREADY_SIGNED', uid: 'u1', reelId: 'b' });
    expect(again.signatures.reelIds).toEqual(['b']);
  });

  it('a signature event for another user resets the list to that user', () => {
    const loaded = appReducer(s0, { type: 'SIGNATURES_LOADED', uid: 'u1', reelIds: ['a'] });
    const next = appReducer(loaded, { type: 'REEL_ALREADY_SIGNED', uid: 'u2', reelId: 'b' });
    expect(next.signatures).toEqual({ uid: 'u2', reelIds: ['b'] });
  });

  it('APPEAL_STAGED bumps the version so "My drafts" reloads', () => {
    expect(appReducer(s0, { type: 'APPEAL_STAGED' }).appealsVersion).toBe(1);
  });
});
