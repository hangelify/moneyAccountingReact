import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import MockAdapter from 'axios-mock-adapter';
import type { ReactElement, ReactNode } from 'react';
import { apiClient } from '@/auth/apiClient';
import { HouseholdTestProvider } from '@/test/household';
import { MarketCombobox, type MarketChoice } from './MarketCombobox';
import '@/i18n';

function Wrapper({ children }: { children: ReactNode }): ReactElement {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return (
    <QueryClientProvider client={qc}>
      <HouseholdTestProvider>{children}</HouseholdTestProvider>
    </QueryClientProvider>
  );
}

const market = (id: string, name: string): object => ({
  id,
  name,
  address: null,
  city: null,
  country: null,
  created_at: '2026-01-01T00:00:00Z',
  bill_count: 1,
});

async function open(
  value: MarketChoice | null,
  onChange: (next: MarketChoice | null) => void
): Promise<void> {
  render(
    <MarketCombobox value={value} onChange={onChange} aria-label="Market" />,
    {
      wrapper: Wrapper,
    }
  );
  const trigger = screen.getByRole('combobox', { name: 'Market' });
  await waitFor(() => expect(trigger).not.toBeDisabled());
  await userEvent.click(trigger);
}

describe('MarketCombobox', () => {
  let mock: MockAdapter;
  beforeEach(() => {
    mock = new MockAdapter(apiClient);
    mock
      .onGet('/households/hh-1/markets')
      .reply(200, [market('m1', 'Lidl'), market('m2', 'Kaufland')]);
  });
  afterEach(() => {
    mock.restore();
  });

  it('marks the trigger invalid and links its error', () => {
    render(
      <>
        <MarketCombobox
          value={null}
          onChange={vi.fn()}
          aria-label="Market"
          aria-invalid
          aria-describedby="error"
        />
        <p id="error">Market not found</p>
      </>,
      { wrapper: Wrapper }
    );
    const trigger = screen.getByRole('combobox', { name: 'Market' });
    expect(trigger).toHaveAttribute('aria-invalid', 'true');
    expect(trigger).toHaveAccessibleDescription('Market not found');
    expect(trigger).toHaveClass('aria-[invalid=true]:border-destructive');
  });

  it('lists markets and picks one as {id, name}', async () => {
    const onChange = vi.fn();
    await open(null, onChange);
    await userEvent.click(await screen.findByRole('option', { name: 'Lidl' }));
    expect(onChange).toHaveBeenCalledWith({ id: 'm1', name: 'Lidl' });
  });

  it('typing a new name offers Create «Kiosk» and sets {id: null, name}', async () => {
    const onChange = vi.fn();
    await open(null, onChange);
    await screen.findByRole('option', { name: 'Lidl' });
    await userEvent.type(
      screen.getByPlaceholderText('Search markets…'),
      '  Kiosk '
    );
    await userEvent.click(
      screen.getByRole('option', { name: 'Create «Kiosk»' })
    );
    expect(onChange).toHaveBeenCalledWith({ id: null, name: 'Kiosk' });
  });

  it('an exact name match in any case offers no Create item', async () => {
    await open(null, vi.fn());
    await screen.findByRole('option', { name: 'Lidl' });
    await userEvent.type(
      screen.getByPlaceholderText('Search markets…'),
      'lidl'
    );
    expect(screen.getByRole('option', { name: 'Lidl' })).toBeInTheDocument();
    expect(
      screen.queryByRole('option', { name: /Create/ })
    ).not.toBeInTheDocument();
  });

  it('a Tab right after picking moves past the trigger', async () => {
    const user = userEvent.setup({ delay: null });
    render(
      <>
        <MarketCombobox value={null} onChange={vi.fn()} aria-label="Market" />
        <button type="button">after</button>
      </>,
      { wrapper: Wrapper }
    );
    const trigger = screen.getByRole('combobox', { name: 'Market' });
    await waitFor(() => expect(trigger).not.toBeDisabled());
    trigger.focus();
    await user.keyboard('{Enter}');
    await screen.findByPlaceholderText('Search markets…');
    await user.keyboard('{Enter}{Tab}');
    expect(screen.getByRole('button', { name: 'after' })).toHaveFocus();
  });

  it('typing on the focused trigger keeps every letter', async () => {
    render(
      <MarketCombobox value={null} onChange={vi.fn()} aria-label="Market" />,
      {
        wrapper: Wrapper,
      }
    );
    const trigger = screen.getByRole('combobox', { name: 'Market' });
    await waitFor(() => expect(trigger).not.toBeDisabled());
    trigger.focus();
    await userEvent.keyboard('ki');
    expect(await screen.findByPlaceholderText('Search markets…')).toHaveValue(
      'ki'
    );
  });

  it('None clears the value', async () => {
    const onChange = vi.fn();
    await open({ id: 'm1', name: 'Lidl' }, onChange);
    await userEvent.click(
      await screen.findByRole('option', { name: 'No market' })
    );
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('shows a new market by name on the trigger', () => {
    render(
      <MarketCombobox
        value={{ id: null, name: 'Kiosk' }}
        onChange={vi.fn()}
        aria-label="Market"
      />,
      { wrapper: Wrapper }
    );
    expect(screen.getByRole('combobox', { name: 'Market' })).toHaveTextContent(
      'Kiosk'
    );
  });
});
