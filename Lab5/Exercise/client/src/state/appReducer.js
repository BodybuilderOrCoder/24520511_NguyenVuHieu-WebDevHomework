/**
 * Ex 0.1 — pure application reducer.
 * No fetch, no DOM, no Date.now()/Math.random(), no mutation. Unknown actions return `state` unchanged
 * so React can bail out of the re-render.
 *
 * @typedef {{ _id: string, title: string, tag: 'himass' | 'tanvuu', stage: string, endorsements: number }} Clip
 * @typedef {{ _id: string, roomId: string, text: string, senderName: string, createdAt: string }} ChatMessage
 * @typedef {{
 *   theme: 'dark' | 'light',
 *   activeTab: 'evidence' | 'reels' | 'chat',
 *   activeRoom: string,
 *   evidenceList: Clip[],
 *   filterTag: string,
 *   currentPage: number,
 *   pageSize: number,
 *   messages: ChatMessage[],
 * }} AppState
 */

export const TABS = ['evidence', 'reels', 'chat'];

export const ROOMS = [
  { id: 'appeal-hub', label: 'Community Appeal Hub' },
  { id: 'hen-ho', label: 'Hen Ho Nhung Khong Yeu' },
];

/** @type {AppState} */
export const initialState = {
  theme: 'dark',
  activeTab: 'evidence',
  activeRoom: ROOMS[0].id,
  evidenceList: [],
  filterTag: '',
  currentPage: 1,
  pageSize: 6,
  messages: [],
};

/**
 * @param {AppState} state
 * @param {{ type: string, [key: string]: any }} action
 * @returns {AppState}
 */
export function appReducer(state, action) {
  switch (action.type) {
    case 'TOGGLE_THEME':
      return { ...state, theme: state.theme === 'dark' ? 'light' : 'dark' };

    case 'SET_TAB':
      return TABS.includes(action.tab) ? { ...state, activeTab: action.tab } : state;

    case 'EVIDENCE_LOADED':
      return { ...state, evidenceList: action.payload };

    case 'SET_FILTER':
      return { ...state, filterTag: action.tag, currentPage: 1 };

    case 'SET_PAGE':
      return { ...state, currentPage: Math.max(1, Math.trunc(action.page) || 1) };

    case 'REEL_UPDATED':
      return {
        ...state,
        evidenceList: state.evidenceList.map((clip) => (clip._id === action.payload._id ? action.payload : clip)),
      };

    case 'SET_ROOM':
      return action.roomId === state.activeRoom ? state : { ...state, activeRoom: action.roomId, messages: [] };

    case 'MESSAGES_LOADED': {
      // A slow response for a room the user already left must not overwrite the current room.
      if (action.roomId !== state.activeRoom) return state;
      // Messages pushed while history was loading are kept (merged by _id), not overwritten.
      const loaded = new Set(action.payload.map((m) => m._id));
      return { ...state, messages: [...action.payload, ...state.messages.filter((m) => !loaded.has(m._id))] };
    }

    case 'APPEND_MESSAGE': {
      const msg = action.payload;
      if (msg.roomId !== state.activeRoom) return state;
      if (state.messages.some((m) => m._id === msg._id)) return state;
      return { ...state, messages: [...state.messages, msg] };
    }

    default:
      return state;
  }
}
