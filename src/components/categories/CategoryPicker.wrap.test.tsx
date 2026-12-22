import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiClient } from '@/auth/apiClient';
import { HouseholdTestProvider } from '@/test/household';
import { CategoryPicker } from './CategoryPicker';

const LABEL = 'Household & Domestic Goods › foil & cling film';

function renderPicker(wrapOnPhone?: boolean): void {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <HouseholdTestProvider>
        <CategoryPicker
          value={{
            category: { id: 'c1', name: 'Household & Domestic Goods' },
            sub_category: {
              id: 's1',
              name: 'foil & cling film',
              category_name: 'Household & Domestic Goods',
            },
          }}
          onChange={vi.fn()}
          aria-label="Category"
          {...(wrapOnPhone === undefined ? {} : { wrapOnPhone })}
        />
      </HouseholdTestProvider>
    </QueryClientProvider>
  );
}

describe('CategoryPicker long names', () => {
  let mock: MockAdapter;
  beforeEach(() => {
    mock = new MockAdapter(apiClient);
    mock.onGet().reply(200, []);
  });
  afterEach(() => {
    mock.restore();
  });

  it('cuts a long name on one line by default', () => {
    renderPicker();
    expect(screen.getByRole('combobox', { name: 'Category' })).toHaveClass(
      'h-9'
    );
    expect(screen.getByText(LABEL)).toHaveClass('truncate');
  });

  it('wraps a long name below 768px with wrapOnPhone', () => {
    renderPicker(true);
    const trigger = screen.getByRole('combobox', { name: 'Category' });
    expect(trigger).toHaveClass('min-h-9', 'md:h-9');
    expect(trigger).not.toHaveClass('h-9');
    const text = screen.getByText(LABEL);
    expect(text).toHaveClass('min-w-0', 'break-words', 'md:truncate');
    expect(text).not.toHaveClass('truncate');
  });
});
