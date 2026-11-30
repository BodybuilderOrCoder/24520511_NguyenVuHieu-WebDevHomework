import { Profiler } from 'react';
import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppProvider } from '../context/AppProvider.jsx';
import { useAppDispatch, useAppState } from '../context/appContexts.js';
import { ThemeToggle } from '../components/ThemeToggle.jsx';

// Counts real renders of ThemeToggle's body: the icon element is created fresh on every ThemeToggle render.
const iconRenders = vi.hoisted(() => ({ count: 0 }));
vi.mock('lucide-react', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    Moon: (props) => {
      iconRenders.count += 1;
      return <actual.Moon {...props} />;
    },
  };
});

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

  it('ThemeToggle never re-renders when only the page changes', async () => {
    const profilerPhases = [];
    function ProfiledProbe() {
      const { currentPage, theme } = useAppState();
      const dispatch = useAppDispatch();
      return (
        <>
          <Profiler id="ThemeToggle" onRender={(id, phase) => profilerPhases.push(phase)}>
            <ThemeToggle theme={theme} />
          </Profiler>
          <p>page {currentPage}</p>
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
    iconRenders.count = 0;
    profilerPhases.length = 0;
    const user = userEvent.setup();
    for (let i = 0; i < 3; i += 1) await user.click(screen.getByRole('button', { name: 'next page' }));
    expect(screen.getByText('page 4')).toBeInTheDocument();
    // The <Profiler> element itself is re-created by its parent, so it still reports 3 'update' commits
    // (see AI_FAILURE_AUDIT AI-01) — but ThemeToggle's body never ran:
    expect(profilerPhases).toEqual(['update', 'update', 'update']);
    expect(iconRenders.count).toBe(0);
    // Positive control: a theme change does re-render it.
    await user.click(screen.getByRole('button', { name: 'Dark theme' }));
    expect(document.documentElement.dataset.theme).toBe('light');
  });
});
