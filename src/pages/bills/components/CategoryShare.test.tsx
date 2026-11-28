import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@/i18n';
import { CategoryShare } from './CategoryShare';

describe('CategoryShare', () => {
  it('renders the share in the household currency', () => {
    render(<CategoryShare name="Food" amount={12.5} currency="EUR" />);
    expect(screen.getByText('of which Food €12.50')).toBeVisible();
  });

  it('renders nothing without an amount', () => {
    const { container } = render(
      <CategoryShare name="Food" amount={null} currency="EUR" />
    );
    expect(container).toBeEmptyDOMElement();
  });
});
