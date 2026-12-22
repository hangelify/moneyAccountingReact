import { useRef, useState, type BaseSyntheticEvent } from 'react';
import { useForm, useWatch, type UseFormReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { ApiError } from '@/auth/apiError';
import {
  readSaveConflict,
  type LimitConflict,
  type LimitSaveConflict,
} from '@/api/limitConflicts';
import { toast } from '@/components/ui/use-toast';
import {
  useRefreshCategoryLimits,
  useSaveLimit,
} from '@/hooks/useCategoryLimits';
import type { LimitPeriodType } from '@/lib/limitPeriods';
import {
  categoryLimitSchema,
  type CategoryLimitFormData,
  type CategoryLimitFormInput,
} from '@/lib/validation-schemas';
import type { LimitTarget, SpendingLimit } from '@/types/categoryLimits';
import type { LimitReplace } from './LimitConflictDialog';

export type LimitFormApi = UseFormReturn<
  CategoryLimitFormInput,
  unknown,
  CategoryLimitFormData
>;

interface UseLimitFormResult {
  form: LimitFormApi;
  submit: (e?: BaseSyntheticEvent) => Promise<void>;
  periodType: LimitPeriodType;
  pending: boolean;
  /** Save is off: an open limit without changes. */
  unchanged: boolean;
  /** Inline text: a plain 409, or one of the rule whose list can't be read. */
  conflict: LimitSaveConflict | null;
  /** Waits for the user: replace these limits or keep the form. */
  replace: LimitReplace | null;
  confirmReplace: () => Promise<void>;
  cancelReplace: () => void;
}

/** Tells how a save failed for a reason other than a 409. */
function reportFailure(
  error: unknown,
  {
    t,
    target,
    form,
    refresh,
    onDone,
  }: {
    t: TFunction<'limits'>;
    target: LimitTarget;
    form: LimitFormApi;
    refresh: (withCategories: boolean) => void;
    onDone: (saved: boolean) => void;
  }
): void {
  const status = error instanceof ApiError ? error.status : undefined;
  if (status === 404) {
    toast({
      variant: 'destructive',
      title: t(target.type === 'group' ? 'errors.gone_group' : 'errors.gone'),
    });
    refresh(true);
    onDone(false);
  } else if (error instanceof ApiError && status === 400) {
    form.setError('amount', {
      message: error.messages[0] ?? t('errors.saveFailed'),
    });
  } else {
    toast({ variant: 'destructive', title: t('errors.saveFailed') });
  }
}

/** State and saving of one target's inline limit form. */
export function useLimitForm(
  hid: string,
  target: LimitTarget,
  current: SpendingLimit | null,
  onDone: (saved: boolean) => void
): UseLimitFormResult {
  const { t } = useTranslation('limits');
  const mutation = useSaveLimit(hid);
  const refresh = useRefreshCategoryLimits(hid);
  const [conflict, setConflict] = useState<LimitSaveConflict | null>(null);
  const [replace, setReplace] = useState<LimitReplace | null>(null);
  // What the last save sent, for a repeat with the limits to replace.
  const lastValues = useRef<CategoryLimitFormData | null>(null);
  // isPending re-renders a tick late: a fast double click would POST twice.
  const inFlight = useRef(false);
  const hasOpenLimit = current?.effective_to === null;

  const form = useForm<CategoryLimitFormInput, unknown, CategoryLimitFormData>({
    resolver: zodResolver(categoryLimitSchema),
    defaultValues: {
      amount: current ? String(current.amount) : '',
      period_type: current?.period_type ?? 'MONTHLY',
    },
  });
  const periodType = useWatch({ control: form.control, name: 'period_type' });

  const onError = (error: unknown, agreed?: LimitConflict[]): void => {
    const found = readSaveConflict(error);
    const limits = found?.kind === 'rule' ? found.limits : null;
    // Only a list the user can see is offered for replacing.
    setReplace(
      found?.kind === 'rule' && limits !== null
        ? { reason: found.reason, limits, changed: agreed !== undefined }
        : null
    );
    if (found === null) {
      reportFailure(error, { t, target, form, refresh, onDone });
      return;
    }
    if (limits === null) setConflict(found);
    refresh(false);
  };

  const save = async (
    values: CategoryLimitFormData,
    agreed?: LimitConflict[]
  ): Promise<void> => {
    if (inFlight.current) return;
    inFlight.current = true;
    lastValues.current = values;
    setConflict(null);
    try {
      await mutation.mutateAsync({
        target,
        hasOpenLimit,
        body: values,
        ...(agreed && { replaceLimitIds: agreed.map((l) => l.id) }),
      });
      setReplace(null);
      onDone(true);
    } catch (error) {
      onError(error, agreed);
    } finally {
      inFlight.current = false;
    }
  };
  const submit = (e?: BaseSyntheticEvent): Promise<void> =>
    form.handleSubmit((values) => save(values))(e);

  return {
    form,
    submit,
    periodType,
    pending: mutation.isPending,
    unchanged: hasOpenLimit && !form.formState.isDirty,
    conflict,
    replace,
    confirmReplace: async () => {
      if (replace && lastValues.current) {
        await save(lastValues.current, replace.limits);
      }
    },
    cancelReplace: () => {
      setReplace(null);
    },
  };
}
