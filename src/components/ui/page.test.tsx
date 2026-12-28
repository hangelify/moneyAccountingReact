import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PageContainer, PageHeader, Section } from './page';

describe('PageContainer', () => {
  it('lays out full-width blocks in a column', () => {
    render(<PageContainer>Text</PageContainer>);
    expect(screen.getByText('Text')).toHaveClass(
      'container mx-auto px-4 py-6 sm:py-8',
      'flex flex-col gap-4'
    );
  });

  it.each([
    ['2xl', 'max-w-2xl'],
    ['md', 'max-w-md'],
  ] as const)('narrows the content to %s', (width, maxWidth) => {
    const { container } = render(
      <PageContainer width={width} gap={6}>
        Text
      </PageContainer>
    );
    expect(container.firstChild).toHaveClass('container', 'px-4');
    expect(screen.getByText('Text')).toHaveClass(
      maxWidth,
      'flex flex-col gap-6'
    );
  });

  it('puts className on the outer element', () => {
    const { container } = render(
      <PageContainer width="md" className="py-8">
        Text
      </PageContainer>
    );
    expect(container.firstChild).toHaveClass('py-8');
    expect(container.firstChild).not.toHaveClass('py-6');
  });
});

describe('PageHeader', () => {
  it('shows the title, the way back, the subtitle and the actions', () => {
    render(
      <PageHeader
        title="Limits"
        back={<a href="/households">Back</a>}
        actions={<button type="button">New</button>}
      >
        <p>EUR</p>
      </PageHeader>
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Limits' })
    ).toHaveClass('text-2xl font-bold sm:text-3xl');
    expect(screen.getByRole('link', { name: 'Back' })).toBeInTheDocument();
    expect(screen.getByText('EUR')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New' })).toBeInTheDocument();
  });

  it('takes focus on the title only when given a ref', () => {
    const ref = createRef<HTMLHeadingElement>();
    const { rerender } = render(<PageHeader title="Budgets" />);
    expect(screen.getByRole('heading')).not.toHaveAttribute('tabindex');
    rerender(<PageHeader title="Budgets" titleRef={ref} />);
    ref.current?.focus();
    expect(screen.getByRole('heading')).toHaveFocus();
  });
});

describe('Section', () => {
  it.each([
    ['lg', 2, 'text-lg'],
    ['sm', 3, 'text-sm'],
  ] as const)('%s is a region named by its heading', (size, level, text) => {
    render(
      <Section title="Items" size={size}>
        Text
      </Section>
    );
    expect(screen.getByRole('region', { name: 'Items' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level, name: 'Items' })).toHaveClass(
      text,
      'font-semibold'
    );
  });

  it('shares the heading id and passes the ref and the id through', () => {
    const ref = createRef<HTMLElement>();
    render(
      <Section ref={ref} id="failed" title="Failed" titleId="failed-title">
        Text
      </Section>
    );
    expect(ref.current).toHaveAttribute('id', 'failed');
    expect(screen.getByRole('heading')).toHaveAttribute('id', 'failed-title');
    expect(ref.current).toHaveAttribute('aria-labelledby', 'failed-title');
  });
});
