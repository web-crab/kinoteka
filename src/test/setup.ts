import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { webcrypto } from 'node:crypto';
import { afterEach } from 'vitest';

// findBy и waitFor сами ждут секунду, а рядом с прогонами других сессий дольше идёт уже один
// вывод ключа при входе.
configure({ asyncUtilTimeout: 5000 });

afterEach(() => {
  cleanup();
});

// В jsdom нет WebCrypto subtle, а входу нужны PBKDF2 и AES-GCM.
if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, 'crypto', {
    value: webcrypto,
    configurable: true,
  });
}

// Остальное — для jsdom: тесты логики (*.test.ts) идут в node, без страницы.
if (typeof window !== 'undefined') fillInThePage();

function fillInThePage() {
  // Модальных окон в jsdom нет: их заменяет атрибут open.
  HTMLDialogElement.prototype.showModal = function showModal(
    this: HTMLDialogElement,
  ) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
  };

  window.scrollTo = () => {};
  // Прокрутки элементов тоже: положение меняется сразу.
  Element.prototype.scrollTo = function scrollTo(
    this: Element,
    opts?: ScrollToOptions | number,
  ) {
    if (typeof opts !== 'object') return;
    if (opts.left !== undefined) this.scrollLeft = opts.left;
    if (opts.top !== undefined) this.scrollTop = opts.top;
  };

  // Картинки jsdom не загружает: считаем их готовыми, иначе страница ждала бы их (`appear`).
  Object.defineProperty(HTMLImageElement.prototype, 'complete', {
    get: () => true,
    configurable: true,
  });

  // matchMedia в jsdom нет: по умолчанию телефон, тест раскладки компьютера подменяет его сам.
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
