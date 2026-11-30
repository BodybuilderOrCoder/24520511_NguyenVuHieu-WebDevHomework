import { useEffect, useEffectEvent } from 'react';
import { registerTools } from '../agent/modelContext.js';
import { searchEvidenceClipsTool } from '../agent/tools.js';
import { useAppState } from '../context/appContexts.js';

/**
 * Ex 3.1 — registers the read-only tool once (deps []), and the tool still reads the latest clips
 * through an Effect Event instead of re-registering on every state change.
 */
export function useEvidenceMcp() {
  const { evidenceList } = useAppState();
  const readClips = useEffectEvent(() => evidenceList);
  useEffect(() => registerTools([searchEvidenceClipsTool(() => readClips())]), []);
}
