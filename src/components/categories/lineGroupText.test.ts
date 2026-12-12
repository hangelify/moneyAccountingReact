import i18n from '@/i18n';
import { describe, it, expect } from 'vitest';
import { formatLineLabel } from './lineGroupText';

const t = i18n.getFixedT('en', 'bills');

describe('formatLineLabel', () => {
  it('shows the category', () => {
    expect(
      formatLineLabel(
        {
          sub_category: null,
          category: { id: 'c1', name: 'Dairy' },
          group: { id: 'g1', name: 'Food', manual: false },
        },
        t
      )
    ).toBe('Dairy');
  });

  it('shows a manual group when there is no category', () => {
    expect(
      formatLineLabel(
        {
          sub_category: null,
          category: null,
          group: { id: 'g2', name: 'Pets', manual: true },
        },
        t
      )
    ).toBe('Pets · manually');
  });

  it('shows a non-manual group without the mark', () => {
    expect(
      formatLineLabel(
        {
          sub_category: null,
          category: null,
          group: { id: 'g2', name: 'Pets', manual: false },
        },
        t
      )
    ).toBe('Pets');
  });

  it('is null with neither', () => {
    expect(formatLineLabel({ sub_category: null }, t)).toBeNull();
  });
});
