import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@/i18n';
import { CategoryTotal } from './CategoryTotal';

describe('CategoryTotal', () => {
  it('renders the total and no note when every line converted', () => {
    render(
      <CategoryTotal
        name="Food"
        total={42.34}
        currency="EUR"
        unconvertedLines={0}
      />
    );
    expect(screen.getByText('In Food: €42.34')).toBeVisible();
    expect(screen.queryByText(/exchange rate/)).toBeNull();
  });

  it('notes one unconverted line', () => {
    render(
      <CategoryTotal
        name="Food"
        total={0}
        currency="EUR"
        unconvertedLines={1}
      />
    );
    expect(
      screen.getByText('1 line without an exchange rate is not in the total')
    ).toBeVisible();
  });
});
