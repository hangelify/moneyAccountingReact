import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { formatAmount } from '@/lib/format';
import { formatPeriod, limitPeriodStart } from '@/lib/limitPeriods';
import { isByCategory, isOutsideLimits } from '@/types/billsSlice';
import type { SliceView } from '../listSlice';
import { SliceFilterChip } from './SliceFilterChip';
import { SliceTotal } from './SliceTotal';

interface HeaderTexts {
  chip: string;
  remove: string;
  // null until the slice's data is loaded.
  total: string | null;
}

function categoryTexts(
  view: SliceView,
  t: TFunction<'bills'>,
  lang: string
): HeaderTexts {
  const data = view.data && isByCategory(view.data) ? view.data : null;
  let chip: string;
  if (view.unavailable) chip = t('category.unavailable');
  else if (data) chip = t('category.chip', { name: data.category.name });
  // After an error the name will not come, so no "…".
  else if (view.failed) chip = t('category.filter');
  else chip = t('category.chip', { name: '…' });
  return {
    chip,
    remove: t('category.remove'),
    total: data
      ? t('category.total', {
          name: data.category.name,
          amount: formatAmount(
            data.category_total,
            data.household_currency,
            lang
          ),
        })
      : null,
  };
}

function outsideTexts(
  view: SliceView,
  t: TFunction<'bills'>,
  lang: string
): HeaderTexts {
  const data = view.data && isOutsideLimits(view.data) ? view.data : null;
  // The period is known from the URL at once.
  const f = view.slice.kind === 'outside_limits' ? view.slice.period : null;
  const period = f
    ? formatPeriod(f.period_type, limitPeriodStart(f.period_type, f.date), lang)
    : '';
  return {
    chip: t('outsideLimits.chip', { period }),
    remove: t('outsideLimits.remove'),
    total: data
      ? t('outsideLimits.total', {
          amount: formatAmount(data.other_total, data.household_currency, lang),
        })
      : null,
  };
}

// The slice's chip and, once loaded, its total.
export function SliceHeader({
  view,
  onRemove,
}: {
  view: SliceView;
  onRemove: () => void;
}): ReactElement {
  const { t, i18n } = useTranslation('bills');
  const texts = (view.slice.kind === 'category' ? categoryTexts : outsideTexts)(
    view,
    t,
    i18n.language
  );
  return (
    <div className="flex flex-col gap-2">
      <SliceFilterChip
        label={texts.chip}
        removeLabel={texts.remove}
        onRemove={onRemove}
      />
      {texts.total !== null && view.data && (
        <SliceTotal
          text={texts.total}
          unconvertedLines={view.data.unconverted_lines}
          stale={view.stale}
        />
      )}
    </div>
  );
}
