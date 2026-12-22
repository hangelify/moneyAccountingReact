import { useRef, type BaseSyntheticEvent } from 'react';
import { useForm, useWatch, type UseFormReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { ApiError } from '@/auth/apiError';
import { isHouseholdForbidden } from '@/auth/isHouseholdForbidden';
import { toast } from '@/components/ui/use-toast';
import type { useSaveCategoryGroup } from '@/hooks/useCategoryGroups';
import {
  categoryGroupSchema,
  type CategoryGroupFormData,
} from '@/lib/validation-schemas';
import type { CategoryGroup } from '@/types/categoryGroups';

interface UseGroupNameFormResult {
  form: UseFormReturn<CategoryGroupFormData>;
  submit: (e?: BaseSyntheticEvent) => Promise<void>;
  /** A rename that changes nothing. */
  unchanged: boolean;
}

/** State and saving of a group's name; `group` null creates one. */
export function useGroupNameForm(
  group: CategoryGroup | null,
  mutation: ReturnType<typeof useSaveCategoryGroup>,
  onDone: () => void
): UseGroupNameFormResult {
  const { t } = useTranslation('categoryGroups');
  // isPending re-renders a tick late: a fast double click would POST twice.
  const inFlight = useRef(false);
  const form = useForm<CategoryGroupFormData>({
    resolver: zodResolver(categoryGroupSchema),
    defaultValues: { name: group?.name ?? '' },
  });
  const name = useWatch({ control: form.control, name: 'name' });

  const showUnderField = (message: string): void => {
    form.setError('name', { message }, { shouldFocus: true });
  };

  const onError = (error: unknown): void => {
    // The household provider handles 403 for every mutation.
    if (isHouseholdForbidden(error)) return;
    const status = error instanceof ApiError ? error.status : undefined;
    if (status === 409) {
      showUnderField(t('errors.duplicate'));
    } else if (error instanceof ApiError && status === 400) {
      showUnderField(error.messages[0] ?? t('errors.saveFailed'));
    } else if (status === 404 && group !== null) {
      toast({ variant: 'destructive', title: t('errors.gone') });
      onDone();
    } else {
      toast({ variant: 'destructive', title: t('errors.saveFailed') });
    }
  };

  const save = async (values: CategoryGroupFormData): Promise<void> => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      await mutation.mutateAsync({ id: group?.id ?? null, name: values.name });
      onDone();
    } catch (error) {
      onError(error);
    } finally {
      inFlight.current = false;
    }
  };
  const submit = (e?: BaseSyntheticEvent): Promise<void> =>
    form.handleSubmit(save)(e);

  return {
    form,
    submit,
    unchanged: group !== null && name.trim() === group.name,
  };
}
