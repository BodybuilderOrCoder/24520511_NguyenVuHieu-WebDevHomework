import { useEffect } from 'react';
import { registerTools } from '../agent/modelContext.js';
import { sendSupportMessageTool } from '../agent/tools.js';
import { currentIdToken } from '../lib/firebase.js';

/** Ex 3.2 — mutating chat tool behind the consent gate; unregistered on unmount. */
export function useWebMcpChatTools() {
  useEffect(() => registerTools([sendSupportMessageTool({ getToken: currentIdToken })]), []);
}
