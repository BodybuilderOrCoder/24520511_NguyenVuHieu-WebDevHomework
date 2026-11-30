import { createContext, useContext } from 'react';

/** Read-only state. Consumers re-render whenever any part of state changes. */
export const AppStateContext = createContext(null);
/** `dispatch` only. Its identity never changes, so dispatch-only consumers never re-render on data. */
export const AppDispatchContext = createContext(null);

export function useAppState() {
  const state = useContext(AppStateContext);
  if (state === null) throw new Error('useAppState must be used inside <AppProvider>');
  return state;
}

export function useAppDispatch() {
  const dispatch = useContext(AppDispatchContext);
  if (dispatch === null) throw new Error('useAppDispatch must be used inside <AppProvider>');
  return dispatch;
}
