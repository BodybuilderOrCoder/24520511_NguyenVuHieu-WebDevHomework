import { Moon, Sun } from 'lucide-react';
import { memo } from 'react';
import { useAppDispatch } from '../context/appContexts.js';

/**
 * Dispatch-only consumer. It receives `theme` as a prop (not from AppStateContext) and is memoised,
 * so pagination, chat or reel updates never re-render it.
 */
export const ThemeToggle = memo(function ThemeToggle({ theme }) {
  const dispatch = useAppDispatch();
  const dark = theme === 'dark';
  return (
    <button
      type="button"
      className="icon-button"
      aria-label="Dark theme"
      aria-pressed={dark}
      onClick={() => dispatch({ type: 'TOGGLE_THEME' })}
    >
      {dark ? <Moon aria-hidden="true" size={20} /> : <Sun aria-hidden="true" size={20} />}
    </button>
  );
});
