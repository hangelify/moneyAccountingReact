import { useState } from 'react';
import type { BillEdits } from '@/types/bills';
import { billEditErrors, type BillEditError } from './billEditErrors';
import { focusBillField } from './focusBillField';

interface ShownBillErrors {
  errors: BillEditError[];
  // The errors once the user tried to send this bill, until then none.
  shown: BillEditError[];
  // Whether the bill can be sent; if not, shows why and focuses the first
  // field to fix.
  check: () => boolean;
  reset: () => void;
}

export function useShownBillErrors(
  id: string | undefined,
  edits: BillEdits | null
): ShownBillErrors {
  // The bill id, so that opening another bill starts clean.
  const [attemptedId, setAttemptedId] = useState<string | null>(null);
  const errors = edits ? billEditErrors(edits) : [];
  return {
    errors,
    shown: attemptedId !== null && attemptedId === id ? errors : [],
    check: () => {
      const [first] = errors;
      if (!first) return true;
      setAttemptedId(id ?? null);
      focusBillField(first.field);
      return false;
    },
    reset: () => setAttemptedId(null),
  };
}
