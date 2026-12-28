import { describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DecimalInput, type DecimalInputProps } from './DecimalInput';

function Controlled({
  initial,
  onValueChange,
  ...props
}: {
  initial: number | null;
  onValueChange?: (v: number | null) => void;
} & Omit<DecimalInputProps, 'value' | 'onValueChange'>): React.ReactElement {
  const [value, setValue] = useState(initial);
  return (
    <>
      <DecimalInput
        aria-label="amount"
        {...props}
        value={value}
        onValueChange={(v) => {
          setValue(v);
          onValueChange?.(v);
        }}
      />
      <button type="button" onClick={() => setValue(7.25)}>
        reset
      </button>
    </>
  );
}

const field = (): HTMLInputElement => screen.getByLabelText('amount');

describe('DecimalInput', () => {
  it('opens the decimal keypad on phones', () => {
    render(<Controlled initial={1} />);
    expect(field()).toHaveAttribute('inputmode', 'decimal');
  });

  it('can be cleared without snapping back to 0', async () => {
    const onValueChange = vi.fn();
    render(<Controlled initial={10} onValueChange={onValueChange} />);
    await userEvent.clear(field());
    expect(field()).toHaveValue('');
    expect(onValueChange).toHaveBeenLastCalledWith(null);
  });

  it('keeps the dot while a fraction is being typed', async () => {
    const onValueChange = vi.fn();
    render(<Controlled initial={null} onValueChange={onValueChange} />);
    await userEvent.type(field(), '12.');
    expect(field()).toHaveValue('12.');
    expect(onValueChange).toHaveBeenLastCalledWith(12);
    await userEvent.type(field(), '5');
    expect(field()).toHaveValue('12.5');
    expect(onValueChange).toHaveBeenLastCalledWith(12.5);
  });

  it('accepts a comma as the separator', async () => {
    const onValueChange = vi.fn();
    render(<Controlled initial={null} onValueChange={onValueChange} />);
    await userEvent.type(field(), '12,5');
    expect(field()).toHaveValue('12,5');
    expect(onValueChange).toHaveBeenLastCalledWith(12.5);
  });

  it('ignores keystrokes that would not make a number', async () => {
    render(<Controlled initial={null} />);
    await userEvent.type(field(), '1a2.3.');
    expect(field()).toHaveValue('12.3');
  });

  it('shows a value set from outside', async () => {
    render(<Controlled initial={1} />);
    await userEvent.click(screen.getByRole('button', { name: 'reset' }));
    expect(field()).toHaveValue('7.25');
  });

  it('flags an empty field with the missing message', () => {
    render(
      <DecimalInput
        aria-label="amount"
        value={null}
        onValueChange={vi.fn()}
        missingMessage="Enter an amount"
      />
    );
    expect(field()).toHaveAttribute('aria-invalid', 'true');
    expect(field()).toHaveAccessibleDescription('Enter an amount');
    expect(field()).toHaveClass('aria-[invalid=true]:border-destructive');
  });

  it('shows no message while the field has a value', () => {
    render(
      <DecimalInput
        aria-label="amount"
        value={3}
        onValueChange={vi.fn()}
        missingMessage="Enter an amount"
      />
    );
    expect(field()).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByText('Enter an amount')).toBeNull();
  });

  it('shows a negative value it was given and lets it be erased', async () => {
    const onValueChange = vi.fn();
    render(<Controlled initial={-5} onValueChange={onValueChange} />);
    expect(field()).toHaveValue('-5');
    await userEvent.type(field(), '{Backspace}');
    expect(field()).toHaveValue('-');
    await userEvent.type(field(), '{Backspace}');
    expect(field()).toHaveValue('');
    expect(onValueChange).toHaveBeenLastCalledWith(null);
  });

  it('refuses a typed minus unless negatives are allowed', async () => {
    const onValueChange = vi.fn();
    render(<Controlled initial={null} onValueChange={onValueChange} />);
    await userEvent.type(field(), '-3');
    expect(field()).toHaveValue('3');
    expect(onValueChange).toHaveBeenLastCalledWith(3);
  });

  it('takes a negative number when allowed; a lone minus is empty', async () => {
    const onValueChange = vi.fn();
    render(
      <Controlled
        initial={2}
        allowNegative
        missingMessage="Enter an amount"
        onValueChange={onValueChange}
      />
    );
    await userEvent.clear(field());
    await userEvent.type(field(), '-');
    expect(field()).toHaveValue('-');
    expect(onValueChange).toHaveBeenLastCalledWith(null);
    expect(field()).toHaveAccessibleDescription('Enter an amount');
    await userEvent.type(field(), '3,5');
    expect(onValueChange).toHaveBeenLastCalledWith(-3.5);
  });

  it.each([
    [1e-7, '0.0000001'],
    [-1e-7, '-0.0000001'],
    [1e21, '1000000000000000000000'],
  ])('shows %d without an exponent', (initial, text) => {
    render(<Controlled initial={initial} />);
    expect(field()).toHaveValue(text);
  });

  it('survives a value it cannot write as a decimal', () => {
    render(<Controlled initial={NaN} />);
    expect(field()).toBeInTheDocument();
  });

  // A bill line is on the page twice, as a table row and as a phone card.
  it('keeps a twin field in step while a tiny number is typed', async () => {
    function Twins(): React.ReactElement {
      const [value, setValue] = useState<number | null>(null);
      return (
        <>
          <DecimalInput
            aria-label="amount"
            value={value}
            onValueChange={setValue}
          />
          <DecimalInput
            aria-label="twin"
            value={value}
            onValueChange={setValue}
          />
        </>
      );
    }
    render(<Twins />);
    await userEvent.type(field(), '0.0000001');
    expect(field()).toHaveValue('0.0000001');
    expect(screen.getByLabelText('twin')).toHaveValue('0.0000001');
  });

  it('shows an error passed from outside', () => {
    render(<Controlled initial={0} errorMessage="Too low" hint="Check it" />);
    expect(field()).toHaveAttribute('aria-invalid', 'true');
    expect(field()).toHaveAccessibleDescription('Too low');
    expect(screen.queryByText('Check it')).toBeNull();
  });

  it('shows only the missing message on an empty field', () => {
    render(
      <Controlled
        initial={null}
        errorMessage="Too low"
        missingMessage="Enter an amount"
      />
    );
    expect(field()).toHaveAccessibleDescription('Enter an amount');
    expect(screen.queryByText('Too low')).toBeNull();
  });

  it('shows a hint without marking the field invalid', () => {
    render(<Controlled initial={0} hint="Check it" />);
    expect(field()).toHaveAccessibleDescription('Check it');
    expect(field()).not.toHaveAttribute('aria-invalid');
  });
});
