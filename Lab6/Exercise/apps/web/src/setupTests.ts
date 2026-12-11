import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

// Unit tests never read the real .env: a fixed public config is injected instead.
vi.mock('./lib/env', () => ({
  env: {
    VITE_API_URL: 'http://api.test',
    VITE_PUSHER_KEY: 'test-key',
    VITE_PUSHER_CLUSTER: 'ap1',
    VITE_FIREBASE_API_KEY: 'demo',
    VITE_FIREBASE_AUTH_DOMAIN: 'demo.firebaseapp.com',
    VITE_FIREBASE_PROJECT_ID: 'demo',
    VITE_FIREBASE_APP_ID: 'demo',
  },
}));

// jsdom implements <dialog> partially; give it the modal API used by AuthDialog.
if (typeof HTMLDialogElement !== 'undefined' && typeof HTMLDialogElement.prototype.showModal !== 'function') {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
}

// jsdom limitation: `new FormData(form)` reads file inputs from jsdom's internal file list, which
// user-event / fireEvent cannot set (they patch `input.files`), so every file arrives as an empty File.
// Test-only shim: re-read file inputs through `input.files`. The real browser path is covered by the
// Playwright E2E upload test.
class FormDataWithFiles extends FormData {
  constructor(form?: HTMLFormElement, submitter?: HTMLElement | null) {
    super(form, submitter);
    if (!form) return;
    for (const input of form.querySelectorAll<HTMLInputElement>('input[type="file"][name]')) {
      if (input.disabled || input.closest('fieldset:disabled')) continue;
      const files = Array.from(input.files ?? []);
      if (files.length === 0) continue;
      this.delete(input.name);
      for (const file of files) this.append(input.name, file);
    }
  }
}
globalThis.FormData = FormDataWithFiles;
