import { describe, it, expect } from 'vitest';
import { makeLimit } from '@/pages/households/limits/testLimits';
import { makeGroupLimit } from '@/test/groupLimit';
import { targetKey, targetOf } from './limitTarget';

describe('limitTarget', () => {
  it('derives the target of a category limit', () => {
    expect(targetOf(makeLimit())).toEqual({
      type: 'category',
      id: 'c1',
      name: 'Food',
    });
  });

  it('takes the target of a group limit as sent', () => {
    expect(targetOf(makeGroupLimit('g1', 'Groceries'))).toEqual({
      type: 'group',
      id: 'g1',
      name: 'Groceries',
    });
  });

  it('keys a target by type and id', () => {
    expect(targetKey({ type: 'group', id: 'x' })).not.toBe(
      targetKey({ type: 'category', id: 'x' })
    );
  });
});
