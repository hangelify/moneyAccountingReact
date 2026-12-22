// jest-dom 8: the /vitest entry extends Vitest's expect and types its matchers.
import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import '@/i18n';

// Radix Toast starts a 5 s close timer and never clears it on unmount. A toast
// shown near the end of a file then fires after jsdom is torn down
// ("document is not defined"). Track the timers a test starts and clear the
// ones still pending once it ends.
const pendingTimers = new Set<ReturnType<typeof setTimeout>>();
const realSetTimeout = globalThis.setTimeout;
const realClearTimeout = globalThis.clearTimeout;
globalThis.setTimeout = ((
  handler: (...args: unknown[]) => void,
  ms?: number,
  ...args: unknown[]
) => {
  const id = realSetTimeout(() => {
    pendingTimers.delete(id);
    handler(...args);
  }, ms);
  pendingTimers.add(id);
  return id;
}) as typeof setTimeout;
globalThis.clearTimeout = (id?: ReturnType<typeof setTimeout>) => {
  if (id !== undefined) pendingTimers.delete(id);
  realClearTimeout(id);
};

// Cleanup after each test
afterEach(() => {
  cleanup();
  pendingTimers.forEach((id) => realClearTimeout(id));
  pendingTimers.clear();
});

// jsdom has neither; Radix Popover measures its trigger and cmdk scrolls the
// active row into view.
if (!('ResizeObserver' in globalThis)) {
  globalThis.ResizeObserver = class {
    observe(): void {
      // no-op
    }
    unobserve(): void {
      // no-op
    }
    disconnect(): void {
      // no-op
    }
  };
}
Element.prototype.scrollIntoView = (): void => {
  // no-op
};

// jsdom lacks pointer capture; Radix Toast's swipe handler calls it on pointerdown.
Element.prototype.hasPointerCapture = (): boolean => false;
Element.prototype.setPointerCapture = (): void => {
  // no-op
};
Element.prototype.releasePointerCapture = (): void => {
  // no-op
};
