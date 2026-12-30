import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useHouseholds } from '@/contexts/HouseholdContext';
import { HouseholdSelect } from './HouseholdSelect';

interface HouseholdPickerProps {
  disabled?: boolean;
  /** Shown when the user has no budget at all. */
  emptyText: string;
}

/** The active budget of the app: a choice when there are several, or why
 *  there is none. */
export function HouseholdPicker({
  disabled = false,
  emptyText,
}: HouseholdPickerProps): ReactElement {
  const { t } = useTranslation('households');
  const { status, households, activeHousehold, setActiveHouseholdId, refetch } =
    useHouseholds();

  return (
    <>
      {households.length > 1 && activeHousehold && (
        <HouseholdSelect
          households={households}
          value={activeHousehold.id}
          onChange={setActiveHouseholdId}
          disabled={disabled}
        />
      )}
      {status === 'empty' && (
        <p className="text-sm text-muted-foreground">{emptyText}</p>
      )}
      {status === 'error' && (
        <div className="flex items-center justify-between gap-2 text-sm">
          <p className="font-medium text-destructive">{t('loadFailed')}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
          >
            {t('retry')}
          </Button>
        </div>
      )}
    </>
  );
}
