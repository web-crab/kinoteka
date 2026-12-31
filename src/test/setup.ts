import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { webcrypto } from 'node:crypto';
import { afterEach } from 'vitest';

// findBy and waitFor wait a second by default; next to other sessions' runs the login's
// key derivation alone takes longer.
configure({ asyncUtilTimeout: 5000 });

afterEach(() => {
  cleanup();
});

// jsdom has no WebCrypto subtle API; the login code needs PBKDF2 and AES-GCM.
if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, 'crypto', {
    value: webcrypto,
    configurable: true,
  });
}

// The rest is for jsdom: logic tests (*.test.ts) run in node, without a page.
if (typeof window !== 'undefined') fillInThePage();

function fillInThePage() {
  // jsdom does not implement modal dialogs: model them by the open attribute.
  HTMLDialogElement.prototype.showModal = function showModal(
    this: HTMLDialogElement,
  ) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
  };

  window.scrollTo = () => {};
  // Nor element scrolling: the position moves at once.
  Element.prototype.scrollTo = function scrollTo(
    this: Element,
    opts?: ScrollToOptions | number,
  ) {
    if (typeof opts !== 'object') return;
    if (opts.left !== undefined) this.scrollLeft = opts.left;
    if (opts.top !== undefined) this.scrollTop = opts.top;
  };

  // jsdom has no matchMedia: a phone by default; a test of the computer layout mocks it.
  if (typeof window.matchMedia !== 'function') {
    window.matchMedia = (query: string) =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList;
  }
}
