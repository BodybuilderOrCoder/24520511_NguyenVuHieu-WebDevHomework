import { ShieldAlert } from 'lucide-react';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { getConsentSnapshot, subscribeConsent } from './consentStore.js';

function OpenConsent({ request }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="consent-dialog"
      aria-labelledby="consent-title"
      aria-describedby="consent-desc"
      onCancel={(e) => {
        e.preventDefault(); // Esc = deny
        request.resolve(false);
      }}
    >
      <h2 id="consent-title">
        <ShieldAlert aria-hidden="true" size={20} /> {request.title}
      </h2>
      <p id="consent-desc">
        A browser AI agent wants to post this message as you in <strong>{request.roomLabel}</strong>:
      </p>
      {/* A text node: markup or instructions inside the message are never interpreted. */}
      <blockquote className="consent-text">{request.text}</blockquote>
      <div className="consent-actions">
        <button type="button" onClick={() => request.resolve(false)}>
          Cancel
        </button>
        <button type="button" className="primary" onClick={() => request.resolve(true)}>
          Approve and post
        </button>
      </div>
    </dialog>
  );
}

/** Human-in-the-loop gate for every mutating WebMCP tool (Ex 3.2). */
export function ConsentDialog() {
  const request = useSyncExternalStore(subscribeConsent, getConsentSnapshot, getConsentSnapshot);
  return request ? <OpenConsent key={request.roomLabel + request.text} request={request} /> : null;
}
