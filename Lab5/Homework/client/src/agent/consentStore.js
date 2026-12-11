/**
 * Tiny external store for the human consent prompt. A mutating tool awaits `requestConsent()`;
 * <ConsentDialog> renders the pending request and resolves it with true/false.
 *
 * @typedef {{ label: string, value: string | string[] }} ConsentField
 * @typedef {{ title: string, intro: string, fields: ConsentField[], warnings?: string[], confirmLabel: string }} ConsentRequest
 */
let pending = null;
let nextId = 1;
const listeners = new Set();
const emit = () => listeners.forEach((listener) => listener());

/** @param {ConsentRequest} request @returns {Promise<boolean>} */
export function requestConsent(request) {
  pending?.resolve(false); // a new request supersedes an unanswered one
  return new Promise((resolve) => {
    const entry = {
      warnings: [],
      ...request,
      id: nextId++,
      resolve: (approved) => {
        if (pending === entry) {
          pending = null;
          emit();
        }
        resolve(approved);
      },
    };
    pending = entry;
    emit();
  });
}

export const subscribeConsent = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const getConsentSnapshot = () => pending;

/**
 * Runs our dialog inside the browser's user-interaction hook when it exists (W3C draft:
 * `client.requestUserInteraction(callback)`), otherwise directly. Either way a human must click.
 */
export async function confirmWithHuman(client, request) {
  const ask = () => requestConsent(request);
  if (typeof client?.requestUserInteraction === 'function') return Boolean(await client.requestUserInteraction(ask));
  return ask();
}
