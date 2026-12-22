import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@/i18n';
import type { BillResponseDto } from '@/types/bills';
import type { SliceRows } from '../listSlice';
import { BillSliceShare, SliceShare } from './SliceShare';

const bill: BillResponseDto = {
  id: 'b1',
  bill_date: '2026-11-05',
  total_amount: 55,
  amount_mismatch: false,
  currency: 'EUR',
  description: null,
  market: null,
  created_at: '2026-11-05T10:00:00Z',
  status: 'confirmed',
  household_currency: 'EUR',
  household_amount: 55,
};

const outsideRows = (amount: number | null): SliceRows => ({
  categoryName: null,
  noCategory: false,
  currency: 'EUR',
  amount: () => amount,
});

describe('SliceShare', () => {
  it('renders the share in the household currency', () => {
    render(<SliceShare label="Food" amount={12.5} currency="EUR" />);
    expect(screen.getByText('of which Food €12.50')).toBeVisible();
  });

  it('renders nothing without an amount', () => {
    const { container } = render(
      <SliceShare label="Food" amount={null} currency="EUR" />
    );
    expect(container).toBeEmptyDOMElement();
  });
});

describe('BillSliceShare', () => {
  it('names the outside-limits share', () => {
    render(
      <BillSliceShare bill={bill} slice={outsideRows(12.5)} className="" />
    );
    expect(screen.getByText('of which outside limits €12.50')).toBeVisible();
  });

  it('names the category share', () => {
    render(
      <BillSliceShare
        bill={bill}
        slice={{
          categoryName: 'Food',
          noCategory: false,
          currency: 'EUR',
          amount: () => 30,
        }}
        className=""
      />
    );
    expect(screen.getByText('of which Food €30.00')).toBeVisible();
  });

  it("names the share of a group's lines without a category", () => {
    render(
      <BillSliceShare
        bill={bill}
        slice={{
          categoryName: null,
          noCategory: true,
          currency: 'EUR',
          amount: () => 30,
        }}
        className=""
      />
    );
    expect(screen.getByText('of which No category €30.00')).toBeVisible();
  });

  it('renders nothing without an amount', () => {
    const { container } = render(
      <BillSliceShare bill={bill} slice={outsideRows(null)} className="" />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('renders nothing off a slice', () => {
    const { container } = render(
      <BillSliceShare bill={bill} slice={undefined} className="" />
    );
    expect(container).toBeEmptyDOMElement();
  });
});
