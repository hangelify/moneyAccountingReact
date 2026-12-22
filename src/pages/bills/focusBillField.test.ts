import { describe, it, expect, afterEach } from 'vitest';
import { focusBillField } from './focusBillField';

describe('focusBillField', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  // A line is in the desktop table and in the phone cards; one is hidden.
  it('focuses the field that is on screen', () => {
    document.body.innerHTML =
      '<input id="row" data-bill-field="items.0.name" />' +
      '<input id="card" data-bill-field="items.0.name" />';
    const card = document.getElementById('card');
    Object.defineProperty(card, 'offsetParent', { value: document.body });
    focusBillField('items.0.name');
    expect(card).toHaveFocus();
  });

  it('does nothing for a field that is not there', () => {
    expect(() => focusBillField('bill_date')).not.toThrow();
  });
});
