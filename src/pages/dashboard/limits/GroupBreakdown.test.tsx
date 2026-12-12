import '@/i18n';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { makeReportGroup } from '@/test/limitReport';
import { GroupBreakdown } from './GroupBreakdown';

const MANUAL_NOTE = 'Lines marked "manually" were moved to this group by hand.';
const PAST_NOTE = 'Groups as they are today; past periods are counted by them.';
const lines = makeReportGroup().categories;

const show = (
  props: Partial<Parameters<typeof GroupBreakdown>[0]> = {}
): HTMLElement =>
  render(
    <GroupBreakdown
      id="bd"
      lines={lines}
      members={new Set(['c-dairy', 'c-bread'])}
      currency="EUR"
      past={false}
      {...props}
    />
  ).container;

describe('GroupBreakdown', () => {
  it('lists the spending by category with manual marks', () => {
    const root = show();
    expect(root.querySelector('#bd')).not.toBeNull();
    expect(screen.getByText('Dairy')).toBeInTheDocument();
    expect(screen.getByText('€300.00')).toBeInTheDocument();
    expect(screen.getByText('Bread')).toBeInTheDocument();
    expect(screen.getByText('Cat food · manually')).toBeInTheDocument();
    expect(screen.getByText('No category · manually')).toBeInTheDocument();
    expect(screen.getByText(MANUAL_NOTE)).toBeInTheDocument();
    expect(screen.queryByText(PAST_NOTE)).not.toBeInTheDocument();
  });

  it('has no manual note without manual lines', () => {
    show({
      lines: lines.filter((l) => l.category_id !== null),
      members: new Set(['c-dairy', 'c-bread', 'c-cat']),
    });
    expect(screen.getByText('Cat food')).toBeInTheDocument();
    expect(screen.queryByText(MANUAL_NOTE)).not.toBeInTheDocument();
  });

  it('notes the group makeup in a past period', () => {
    show({ past: true });
    expect(screen.getByText(PAST_NOTE)).toBeInTheDocument();
  });

  it('shows an archived category as archived, not manual', () => {
    show({
      lines: [
        {
          category_id: 'c-old',
          category_name: 'Old',
          category_archived: true,
          spent: 5,
          unconverted_lines: 2,
        },
      ],
    });
    expect(screen.getByText('Old')).toBeInTheDocument();
    expect(screen.getByText('Archived')).toBeInTheDocument();
    expect(screen.queryByText(MANUAL_NOTE)).not.toBeInTheDocument();
    expect(
      screen.getByText(
        '2 lines without an exchange rate — spending is incomplete'
      )
    ).toBeInTheDocument();
  });
});
