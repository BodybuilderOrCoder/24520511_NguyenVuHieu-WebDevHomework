import { useEffect, useReducer } from 'react';
import { appReducer, initialState } from '../state/appReducer.js';
import { AppDispatchContext, AppStateContext } from './appContexts.js';

/**
 * Ex 0.1 — Split Context provider. State and dispatch travel in two providers so components that only
 * dispatch (ThemeToggle, pagination buttons) are not tied to state updates.
 * @param {{ children: React.ReactNode, init?: Partial<import('../state/appReducer.js').AppState> }} props
 */
export function AppProvider({ children, init }) {
  const [state, dispatch] = useReducer(appReducer, init, (overrides) => ({ ...initialState, ...overrides }));

  // DOM sync is a side effect, so it lives here — never inside the reducer.
  useEffect(() => {
    document.documentElement.dataset.theme = state.theme;
  }, [state.theme]);

  return (
    <AppStateContext.Provider value={state}>
      <AppDispatchContext.Provider value={dispatch}>{children}</AppDispatchContext.Provider>
    </AppStateContext.Provider>
  );
}
