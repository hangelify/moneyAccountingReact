import { useState, type ReactElement } from 'react';
import { DecimalInput } from '@/components/common/DecimalInput';

export const id = 'decimal-input';
export const title = 'DecimalInput';
export const order = 30;

export function Section(): ReactElement {
  const [empty, setEmpty] = useState<number | null>(null);
  const [filled, setFilled] = useState<number | null>(12.5);
  const [signed, setSigned] = useState<number | null>(-3.5);
  const [zero, setZero] = useState<number | null>(0);
  return (
    <div className="grid gap-2">
      <DecimalInput
        aria-label="Empty"
        value={empty}
        onValueChange={setEmpty}
        missingMessage="Enter an amount"
      />
      <DecimalInput
        aria-label="Filled"
        value={filled}
        onValueChange={setFilled}
      />
      <DecimalInput
        aria-label="Negative allowed"
        allowNegative
        value={signed}
        onValueChange={setSigned}
      />
      <DecimalInput
        aria-label="With an error"
        value={zero}
        onValueChange={setZero}
        errorMessage="The total must be more than 0"
      />
      <DecimalInput
        aria-label="With a hint"
        value={zero}
        onValueChange={setZero}
        hint="Price is 0 — check it"
      />
    </div>
  );
}
