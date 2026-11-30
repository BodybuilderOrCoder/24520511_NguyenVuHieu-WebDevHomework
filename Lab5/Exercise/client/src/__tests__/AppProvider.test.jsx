import { Profiler } from 'react';
import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppProvider } from '../context/AppProvider.jsx';
import { useAppDispatch, useAppState } from '../context/appContexts.js';
import { ThemeToggle } from '../components/ThemeToggle.jsx';

function PageProbe() {
  const { currentPage, theme } = useAppState();
  const dispatch = useAppDispatch();
  return (
    <>
      <ThemeToggle theme={theme} />
      <p>page {currentPage}</p>
      <button type="button" onClick={() => dispatch({ type: 'SET_PAGE', page: currentPage + 1 })}>
        next page
      </button>
    </>
  );
}

describe('AppProvider split context', () => {
  it('hooks throw a clear error outside the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useAppState())).toThrow('useAppState must be used inside <AppProvider>');
    expect(() => renderHook(() => useAppDispatch())).toThrow('useAppDispatch must be used inside <AppProvider>');
  });

  it('dispatch identity is stable across state changes', () => {
    const seen = new Set();
    function Spy() {
      seen.add(useAppDispatch());
      const { currentPage } = useAppState();
      const dispatch = useAppDispatch();
      return (
        <button type="button" onClick={() => dispatch({ type: 'SET_PAGE', page: currentPage + 1 })}>
          go
        </button>
      );
    }
    render(
      <AppProvider>
        <Spy />
      </AppProvider>,
    );
    act(() => screen.getByRole('button', { name: 'go' }).click());
    act(() => screen.getByRole('button', { name: 'go' }).click());
    expect(seen.size).toBe(1);
  });

  it('syncs data-theme on <html> and toggles in the right direction', async () => {
    render(
      <AppProvider>
        <PageProbe />
      </AppProvider>,
    );
    expect(document.documentElement.dataset.theme).toBe('dark');
    const toggle = screen.getByRole('button', { name: 'Dark theme' });
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(toggle);
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(screen.getByRole('button', { name: 'Dark theme' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('ThemeToggle never re-renders when only the page changes (Profiler)', async () => {
    const commits = [];
    function ProfiledProbe() {
      const { currentPage, theme } = useAppState();
      const dispatch = useAppDispatch();
      return (
        <>
          <Profiler id="ThemeToggle" onRender={(id, phase) => commits.push(phase)}>
            <ThemeToggle theme={theme} />
          </Profiler>
          <button type="button" onClick={() => dispatch({ type: 'SET_PAGE', page: currentPage + 1 })}>
            next page
          </button>
        </>
      );
    }
    render(
      <AppProvider>
        <ProfiledProbe />
      </AppProvider>,
    );
    commits.length = 0;
    const user = userEvent.setup();
    for (let i = 0; i < 3; i += 1) await user.click(screen.getByRole('button', { name: 'next page' }));
    // memo + dispatch-only context: React skips the ThemeToggle subtree, so the Profiler records nothing.
    expect(commits).toEqual([]);
    expect(screen.getByRole('button', { name: 'Dark theme' })).toBeInTheDocument();
  });
});
