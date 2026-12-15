import '@/i18n';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { apiClient } from '@/auth/apiClient';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui/tooltip';
import { BillItemCard } from './BillItemCard';
import type { BillEditItem } from '@/types/bills';
import { HouseholdTestProvider } from '@/test/household';

function makeItem(overrides: Partial<BillEditItem> = {}): BillEditItem {
  return {
    name: 'Bread',
    quantity: 1,
    unit: 'piece',
    weight_kg: null,
    price_per_kg: null,
    final_price: 1.2,
    sub_category: null,
    category: null,
    group: null,
    category_confidence: 0.9,
    ...overrides,
  };
}

function renderCard(
  item: BillEditItem,
  onChange = vi.fn()
): ReturnType<typeof render> {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <HouseholdTestProvider>
        <TooltipProvider>
          <BillItemCard item={item} index={0} onChange={onChange} />
        </TooltipProvider>
      </HouseholdTestProvider>
    </QueryClientProvider>
  );
}

describe('BillItemCard — category', () => {
  it('shows a line with only a category', () => {
    renderCard(makeItem({ category: { id: 'c1', name: 'Dairy' } }));
    expect(
      screen.getByRole('combobox', { name: /category/i })
    ).toHaveTextContent('Dairy');
  });
});

describe('BillItemCard — price', () => {
  const sign = (): HTMLElement =>
    screen.getByRole('button', { name: 'Change sign' });

  // An iPhone's decimal keypad has no minus.
  it.each([
    [2, -2],
    [-2, 2],
  ])('turns %d into %d with the sign button', async (from, to) => {
    const onChange = vi.fn();
    renderCard(makeItem({ final_price: from }), onChange);
    await userEvent.click(sign());
    expect(onChange).toHaveBeenCalledWith({ final_price: to });
  });

  it.each([null, 0])('has nothing to flip for %s', (final_price) => {
    renderCard(makeItem({ final_price }));
    expect(sign()).toBeDisabled();
  });

  it('asks to check a zero price', () => {
    renderCard(makeItem({ final_price: 0 }));
    expect(screen.getByLabelText('Price')).toHaveAccessibleDescription(
      'Price is 0 — check it'
    );
  });
});

describe('BillItemCard (refactor parity)', () => {
  it('renders name and price inputs in a card layout', () => {
    renderCard(makeItem());
    expect(screen.getByDisplayValue('Bread')).toBeInTheDocument();
    expect(screen.getByDisplayValue('1.2')).toBeInTheDocument();
  });

  it('shows weight + price/kg fields only when unit is kg', () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const { rerender } = render(
      <QueryClientProvider client={client}>
        <HouseholdTestProvider>
          <TooltipProvider>
            <BillItemCard
              item={makeItem({ unit: 'piece' })}
              index={0}
              onChange={vi.fn()}
            />
          </TooltipProvider>
        </HouseholdTestProvider>
      </QueryClientProvider>
    );
    expect(screen.queryByLabelText(/weight \(kg\)/i)).toBeNull();

    rerender(
      <QueryClientProvider client={client}>
        <HouseholdTestProvider>
          <TooltipProvider>
            <BillItemCard
              item={makeItem({ unit: 'kg', weight_kg: 0.5, price_per_kg: 10 })}
              index={0}
              onChange={vi.fn()}
            />
          </TooltipProvider>
        </HouseholdTestProvider>
      </QueryClientProvider>
    );
    expect(screen.getByLabelText(/weight \(kg\)/i)).toBeInTheDocument();
  });
});

describe('BillItemCard — group', () => {
  it('moves the line to a group', async () => {
    const mock = new MockAdapter(apiClient);
    mock.onGet('/households/hh-1/category-groups').reply(200, {
      groups: [
        {
          id: 'g2',
          name: 'Pets',
          sort_order: 0,
          template_key: null,
          created_at: '',
          updated_at: '',
          categories: [],
        },
      ],
      ungrouped: [],
    });
    const onChange = vi.fn();
    renderCard(makeItem(), onChange);
    const chip = screen.getByRole('button', { name: /group of bread/i });
    await waitFor(() => expect(chip).toBeEnabled());
    await userEvent.click(chip);
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Pets' }));
    expect(onChange).toHaveBeenLastCalledWith({
      group: { id: 'g2', name: 'Pets', manual: true },
    });
    mock.restore();
  });
});
