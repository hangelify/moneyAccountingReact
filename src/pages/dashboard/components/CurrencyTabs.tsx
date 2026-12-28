import type { ReactElement, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { SegmentedTabs } from '@/components/ui/segmented-tabs';

const ID_PREFIX = 'spending-currency';

export interface CurrencyTabsProps {
  tabs: { key: string; label: string }[];
  selected: string;
  onSelect: (key: string) => void;
  children: ReactNode;
}

/** One tab per currency view over the selected view; with a single currency
 *  only the view is shown. */
export function CurrencyTabs({
  tabs,
  selected,
  onSelect,
  children,
}: CurrencyTabsProps): ReactElement {
  const { t } = useTranslation('dashboard');
  const tabbed = tabs.length > 1;
  return (
    <>
      {tabbed && (
        <SegmentedTabs
          aria-label={t('currencyTabs')}
          idPrefix={ID_PREFIX}
          items={tabs.map(({ key, label }) => ({ value: key, label }))}
          value={selected}
          onValueChange={onSelect}
        />
      )}
      <div
        className="flex flex-col gap-3"
        {...(tabbed && {
          role: 'tabpanel',
          id: `${ID_PREFIX}-panel`,
          'aria-labelledby': `${ID_PREFIX}-tab-${selected}`,
        })}
      >
        {children}
      </div>
    </>
  );
}
