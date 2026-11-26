import '@testing-library/jest-dom/vitest';

// jsdom has no modal <dialog> support. Minimal stand-in that follows the spec order:
// showModal() throws on an already-open dialog and moves focus inside (dialog focusing steps);
// close() fires the `close` event.
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal() {
    if (this.open) throw new DOMException('Dialog is already open', 'InvalidStateError');
    this.setAttribute('open', '');
    this.querySelector('[autofocus], button, [href], input, [tabindex]:not([tabindex="-1"])')?.focus();
  };
  HTMLDialogElement.prototype.close = function close() {
    if (!this.open) return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
}
