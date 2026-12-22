import '@/i18n';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import MockAdapter from 'axios-mock-adapter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiClient } from '@/auth/apiClient';
import { TooltipProvider } from '@/components/ui/tooltip';
import { BillItemRow } from './BillItemRow';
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

function renderRow(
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
          <table>
            <tbody>
              <BillItemRow item={item} index={0} onChange={onChange} />
            </tbody>
          </table>
        </TooltipProvider>
      </HouseholdTestProvider>
    </QueryClientProvider>
  );
}

// Stateful host so userEvent.type can drive a controlled input the way
// the real page does (React applies each patch and re-renders).
function StatefulRow({
  initial,
  onPatch,
}: {
  initial: BillEditItem;
  onPatch: (patch: Partial<BillEditItem>) => void;
}): React.ReactElement {
  const [item, setItem] = useState(initial);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return (
    <QueryClientProvider client={client}>
      <HouseholdTestProvider>
        <TooltipProvider>
          <table>
            <tbody>
              <BillItemRow
                item={item}
                index={0}
                onChange={(patch) => {
                  setItem((prev) => ({ ...prev, ...patch }));
                  onPatch(patch);
                }}
              />
            </tbody>
          </table>
        </TooltipProvider>
      </HouseholdTestProvider>
    </QueryClientProvider>
  );
}

describe('BillItemRow (refactor parity)', () => {
  it('renders name, quantity, unit, and final price inputs', () => {
    renderRow(makeItem({ name: 'Bread', final_price: 1.2 }));
    expect(screen.getByDisplayValue('Bread')).toBeInTheDocument();
    expect(screen.getByDisplayValue('1.2')).toBeInTheDocument();
  });

  it('emits patches when the name field changes', async () => {
    const onPatch = vi.fn();
    render(
      <StatefulRow initial={makeItem({ name: 'Bread' })} onPatch={onPatch} />
    );
    const input = screen.getByDisplayValue('Bread');
    await userEvent.clear(input);
    await userEvent.type(input, 'Sourdough');
    expect(onPatch).toHaveBeenLastCalledWith({ name: 'Sourdough' });
  });

  it('disables weight + price/kg inputs when unit is not kg', () => {
    renderRow(makeItem({ unit: 'piece', weight_kg: null, price_per_kg: null }));
    expect(screen.getByLabelText(/weight \(kg\)/i)).toBeDisabled();
    expect(screen.getByLabelText(/price \/ kg/i)).toBeDisabled();
  });

  it('enables weight + price/kg inputs when unit is kg', () => {
    renderRow(makeItem({ unit: 'kg', weight_kg: 0.5, price_per_kg: 10 }));
    expect(screen.getByLabelText(/weight \(kg\)/i)).not.toBeDisabled();
    expect(screen.getByDisplayValue('0.5')).toBeInTheDocument();
  });
});

describe('BillItemRow — price', () => {
  it.each([0, 0.004])('asks to check a price of %d', (final_price) => {
    renderRow(makeItem({ final_price }));
    const price = screen.getByLabelText('Price');
    expect(price).toHaveAccessibleDescription('Price is 0 — check it');
    expect(price).not.toHaveAttribute('aria-invalid');
  });

  it.each([2, -2, null])('has no zero hint for %s', (final_price) => {
    renderRow(makeItem({ final_price }));
    expect(screen.queryByText('Price is 0 — check it')).toBeNull();
  });

  it('takes a minus in the price but not in the quantity', async () => {
    const onPatch = vi.fn();
    render(<StatefulRow initial={makeItem()} onPatch={onPatch} />);
    await userEvent.clear(screen.getByLabelText('Price'));
    await userEvent.type(screen.getByLabelText('Price'), '-2');
    expect(onPatch).toHaveBeenLastCalledWith({ final_price: -2 });
    await userEvent.clear(screen.getByLabelText('Qty'));
    await userEvent.type(screen.getByLabelText('Qty'), '-2');
    expect(onPatch).toHaveBeenLastCalledWith({ quantity: 2 });
  });
});

describe('BillItemRow — sub-category', () => {
  let mock: MockAdapter;
  beforeEach(() => {
    mock = new MockAdapter(apiClient);
  });
  afterEach(() => {
    mock.restore();
  });

  it('emits a whole category, confidence=1 and clears reasoning', async () => {
    mock
      .onGet('/households/hh-1/categories')
      .reply(200, [
        { id: 'c1', name: 'Dairy', created_at: '', updated_at: '' },
      ]);
    mock.onGet('/households/hh-1/sub-categories').reply(200, []);
    const onChange = vi.fn();
    renderRow(
      makeItem({ category_confidence: 0.3, category_reasoning: 'guess' }),
      onChange
    );
    const combobox = screen.getByRole('combobox', { name: /category/i });
    await waitFor(() => expect(combobox).toBeEnabled());
    await userEvent.click(combobox);
    await userEvent.click(await screen.findByRole('option', { name: 'Dairy' }));

    expect(onChange).toHaveBeenLastCalledWith({
      sub_category: null,
      category: { id: 'c1', name: 'Dairy' },
      category_confidence: 1,
      category_reasoning: undefined,
    });
  });

  it('emits sub_category, confidence=1 and clears reasoning when picked', async () => {
    mock
      .onGet('/households/hh-1/categories')
      .reply(200, [
        { id: 'c1', name: 'Dairy', created_at: '', updated_at: '' },
      ]);
    mock.onGet('/households/hh-1/sub-categories').reply(200, [
      {
        id: '1',
        name: 'milk',
        category_id: 'c1',
        category_name: 'Dairy',
        created_at: '',
        updated_at: '',
      },
    ]);
    const onChange = vi.fn();
    renderRow(
      makeItem({ category_confidence: 0.3, category_reasoning: 'guess' }),
      onChange
    );
    const combobox = screen.getByRole('combobox', { name: /category/i });
    await waitFor(() => expect(combobox).toBeEnabled());
    await userEvent.click(combobox);
    await userEvent.click(await screen.findByRole('option', { name: 'milk' }));

    expect(onChange).toHaveBeenLastCalledWith({
      sub_category: { id: '1', name: 'milk', category_name: 'Dairy' },
      category: { id: 'c1', name: 'Dairy' },
      category_confidence: 1,
      category_reasoning: undefined,
    });
  });

  it('shows a line with only a category, flagged when unsure', async () => {
    mock.onGet('/households/hh-1/categories').reply(200, []);
    mock.onGet('/households/hh-1/sub-categories').reply(200, []);
    renderRow(
      makeItem({
        category: { id: 'c1', name: 'Dairy' },
        category_confidence: 0.3,
      })
    );
    const combobox = screen.getByRole('combobox', { name: /category/i });
    await waitFor(() => {
      expect(combobox).not.toBeDisabled();
    });
    expect(combobox).toHaveTextContent('Dairy');
    expect(
      screen.getByLabelText(/low category confidence/i)
    ).toBeInTheDocument();
  });

  it('calls onDelete when the trash button is clicked', async () => {
    const onDelete = vi.fn();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        <HouseholdTestProvider>
          <TooltipProvider>
            <table>
              <tbody>
                <BillItemRow
                  item={makeItem()}
                  index={0}
                  onChange={vi.fn()}
                  onDelete={onDelete}
                />
              </tbody>
            </table>
          </TooltipProvider>
        </HouseholdTestProvider>
      </QueryClientProvider>
    );
    await userEvent.click(screen.getByRole('button', { name: /delete item/i }));
    expect(onDelete).toHaveBeenCalled();
  });
});

describe('BillItemRow — group', () => {
  let mock: MockAdapter;
  beforeEach(() => {
    mock = new MockAdapter(apiClient);
    mock
      .onGet('/households/hh-1/categories')
      .reply(200, [
        { id: 'c1', name: 'Dairy', created_at: '', updated_at: '' },
      ]);
    mock.onGet('/households/hh-1/sub-categories').reply(200, []);
    const group = (id: string, name: string, categories: object[]): object => ({
      id,
      name,
      sort_order: 0,
      template_key: null,
      created_at: '',
      updated_at: '',
      categories,
    });
    mock.onGet('/households/hh-1/category-groups').reply(200, {
      groups: [
        group('g1', 'Food', [{ id: 'c1', name: 'Dairy' }]),
        group('g2', 'Pets', []),
      ],
      ungrouped: [],
    });
  });
  afterEach(() => {
    mock.restore();
  });

  const categoryBox = async (): Promise<HTMLElement> => {
    const box = screen.getByRole('combobox', { name: /category/i });
    await waitFor(() => expect(box).toBeEnabled());
    return box;
  };

  it('says No category for a group-only line', async () => {
    renderRow(makeItem({ group: { id: 'g2', name: 'Pets', manual: true } }));
    expect(await categoryBox()).toHaveTextContent('No category');
  });

  it('keeps the placeholder for a non-manual group without a category', async () => {
    renderRow(makeItem({ group: { id: 'g1', name: 'Food', manual: false } }));
    expect(await categoryBox()).toHaveTextContent(/^—$/);
  });

  it('keeps the placeholder for an empty line', async () => {
    renderRow(makeItem());
    expect(await categoryBox()).toHaveTextContent(/^—$/);
  });

  it('moves the line to a group', async () => {
    const onChange = vi.fn();
    renderRow(makeItem(), onChange);
    const chip = screen.getByRole('button', { name: /group of bread/i });
    await waitFor(() => expect(chip).toBeEnabled());
    await userEvent.click(chip);
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Pets' }));
    expect(onChange).toHaveBeenLastCalledWith({
      group: { id: 'g2', name: 'Pets', manual: true },
    });
  });

  it('moves a non-manual group with a new category', async () => {
    const onChange = vi.fn();
    renderRow(makeItem(), onChange);
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: /group of bread/i })
      ).toBeEnabled()
    );
    const combobox = screen.getByRole('combobox', { name: /category/i });
    await waitFor(() => expect(combobox).toBeEnabled());
    await userEvent.click(combobox);
    await userEvent.click(await screen.findByRole('option', { name: 'Dairy' }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        group: { id: 'g1', name: 'Food', manual: false },
      })
    );
  });
});
