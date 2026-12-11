import { useEffect, useEffectEvent } from 'react';
import { getModelContext, registerTools } from '../agent/modelContext.js';
import { useAppDispatch, useAppState } from '../context/appContexts.js';
import { currentIdToken } from '../lib/firebase.js';

/**
 * HW2 — registers the copilot toolkit once (deps [dispatch], which never changes) and removes it on
 * unmount. The toolkit (and Zod) is a separate chunk that is only downloaded when the browser exposes
 * WebMCP, so ordinary visitors never pay for it. Tools read the latest clips through an Effect Event
 * instead of re-registering on every update.
 */
export function useWebMcpCopilot() {
  const { evidenceList } = useAppState();
  const dispatch = useAppDispatch();
  const readClips = useEffectEvent(() => evidenceList);

  useEffect(() => {
    if (!getModelContext()) return undefined;
    let cancelled = false;
    let teardown = () => {};
    import('../agent/webmcpRegistry.js').then(({ createCopilotTools }) => {
      if (cancelled) return; // unmounted (or StrictMode re-run) before the chunk arrived
      teardown = registerTools(
        createCopilotTools({
          readClips: () => readClips(),
          getToken: currentIdToken,
          onAppealStaged: () => dispatch({ type: 'APPEAL_STAGED' }),
        }),
      );
    });
    return () => {
      cancelled = true;
      teardown();
    };
  }, [dispatch]);
}
