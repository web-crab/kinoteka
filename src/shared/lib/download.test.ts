// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { downloadText } from './download';

afterEach(() => vi.restoreAllMocks());

it('downloadText saves the text under the name', async () => {
  const created: Blob[] = [];
  URL.createObjectURL = vi.fn((blob: Blob) => {
    created.push(blob);
    return 'blob:kinoteka/1';
  });
  URL.revokeObjectURL = vi.fn();
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe('kinoteka-2026-12-16.json');
      expect(this.href).toBe('blob:kinoteka/1');
    });
  downloadText('kinoteka-2026-12-16.json', '{"items":[]}');
  expect(click).toHaveBeenCalledTimes(1);
  expect(created[0]?.type).toBe('application/json');
  expect(await created[0]?.text()).toBe('{"items":[]}');
});
