import {
  render,
  screen,
  waitFor,
  type RenderResult,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import MockAdapter from 'axios-mock-adapter';
import { expect, vi } from 'vitest';
import type { ReactElement } from 'react';
import { apiClient } from '@/auth/apiClient';
import { HouseholdTestProvider } from '@/test/household';
import {
  ManualExpensesForm,
  type ManualExpensesFormProps,
} from './ManualExpensesForm';
import '@/i18n';

export const BATCH_URL = '/households/hh-1/bills/manual-batch';

/** Category, sub-category, group, recent and market lists of hh-1 (and hh-2). */
function mockLists(mock: MockAdapter): void {
  for (const hid of ['hh-1', 'hh-2']) {
    mock.onGet(`/households/${hid}/categories`).reply(200, [
      { id: 'c1', name: 'Dairy', created_at: '', updated_at: '' },
      { id: 'c2', name: 'Snacks', created_at: '', updated_at: '' },
    ]);
    mock.onGet(`/households/${hid}/sub-categories`).reply(200, [
      {
        id: 's1',
        name: 'Cheese',
        category_id: 'c1',
        category_name: 'Dairy',
        created_at: '',
        updated_at: '',
      },
    ]);
    mock.onGet(`/households/${hid}/categories/recent`).reply(200, []);
    mock.onGet(`/households/${hid}/category-groups`).reply(200, {
      groups: [
        {
          id: 'g1',
          name: 'Groceries',
          sort_order: 0,
          template_key: null,
          created_at: '',
          updated_at: '',
          categories: [{ id: 'c1', name: 'Dairy' }],
        },
        {
          id: 'g2',
          name: 'Pets',
          sort_order: 1,
          template_key: null,
          created_at: '',
          updated_at: '',
          categories: [],
        },
      ],
      ungrouped: [{ id: 'c2', name: 'Snacks' }],
    });
    mock.onGet(`/households/${hid}/markets`).reply(200, [
      {
        id: 'm1',
        name: 'Lidl',
        address: null,
        city: null,
        country: null,
        created_at: '',
        bill_count: 1,
      },
    ]);
  }
}

export function newMock(): MockAdapter {
  const mock = new MockAdapter(apiClient);
  mockLists(mock);
  return mock;
}

export function makeProps(
  patch: Partial<ManualExpensesFormProps> = {}
): ManualExpensesFormProps {
  return {
    hid: 'hh-1',
    userId: 'u1',
    householdCurrency: 'EUR',
    onSaved: vi.fn(),
    onSessionEnded: vi.fn(),
    onForbidden: vi.fn(),
    ...patch,
  };
}

export function renderForm(
  props: ManualExpensesFormProps = makeProps(),
  client: QueryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
): RenderResult & { client: QueryClient } {
  const ui = (p: ManualExpensesFormProps): ReactElement => (
    <QueryClientProvider client={client}>
      <HouseholdTestProvider>
        <ManualExpensesForm key={p.hid} {...p} />
      </HouseholdTestProvider>
    </QueryClientProvider>
  );
  const result = render(ui(props));
  return { ...result, client, rerender: (next) => result.rerender(next) };
}

export const field = (row: number, name: string): HTMLElement => {
  const el = document.getElementById(`manual-${String(row)}-${name}`);
  if (!el) throw new Error(`no field manual-${String(row)}-${name}`);
  return el;
};

/** A part's field: `manual-<row>-p<part>-<name>`. */
export const partField = (
  row: number,
  part: number,
  name: string
): HTMLElement => field(row, `p${String(part)}-${name}`);

/** Waits until row 0's amount has focus (the form is ready). */
export async function ready(): Promise<void> {
  await waitFor(() => expect(field(0, 'amount')).toHaveFocus());
  await waitFor(() => expect(field(0, 'category')).not.toBeDisabled());
}

/** Types one row from its focused amount: amount, category, note. */
export async function typeRow(
  amount: string,
  category: string,
  note: string
): Promise<void> {
  await userEvent.keyboard(amount);
  await userEvent.tab();
  await userEvent.keyboard(category);
  await screen.findByRole('option', { name: category });
  await userEvent.keyboard('{Enter}');
  await userEvent.tab();
  if (note) await userEvent.keyboard(note);
}

export function sentBody(mock: MockAdapter): {
  client_batch_id: string;
  rows: Record<string, unknown>[];
} {
  const post = mock.history.post.find((r) => r.url === BATCH_URL);
  if (!post) throw new Error('no batch request');
  return JSON.parse(post.data as string) as {
    client_batch_id: string;
    rows: Record<string, unknown>[];
  };
}
