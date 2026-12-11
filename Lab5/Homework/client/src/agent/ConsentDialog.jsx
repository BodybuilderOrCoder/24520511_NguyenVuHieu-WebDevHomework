import { ShieldAlert, TriangleAlert } from 'lucide-react';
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
      <p id="consent-desc">{request.intro}</p>
      {/* Every value is a React text node: markup or instructions inside it are never interpreted. */}
      <dl className="consent-fields">
        {request.fields.map((field) => (
          <div key={field.label}>
            <dt>{field.label}</dt>
            <dd className="consent-text">
              {Array.isArray(field.value) ? (
                <ul>
                  {field.value.map((item, i) => (
                    // eslint-disable-next-line react/no-array-index-key -- static list, never reordered
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              ) : (
                field.value
              )}
            </dd>
          </div>
        ))}
      </dl>
      {request.warnings.length > 0 && (
        <ul className="consent-warnings" aria-label="Warnings">
          {request.warnings.map((warning) => (
            <li key={warning}>
              <TriangleAlert aria-hidden="true" size={16} /> {warning}
            </li>
          ))}
        </ul>
      )}
      <div className="consent-actions">
        <button type="button" onClick={() => request.resolve(false)}>
          Cancel
        </button>
        <button type="button" className="primary" onClick={() => request.resolve(true)}>
          {request.confirmLabel}
        </button>
      </div>
    </dialog>
  );
}

/** Human-in-the-loop gate for every mutating WebMCP tool (HW2). */
export function ConsentDialog() {
  const request = useSyncExternalStore(subscribeConsent, getConsentSnapshot, getConsentSnapshot);
  return request ? <OpenConsent key={request.id} request={request} /> : null;
}
