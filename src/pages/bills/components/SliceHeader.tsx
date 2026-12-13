import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { formatAmount } from '@/lib/format';
import { formatPeriod, limitPeriodStart } from '@/lib/limitPeriods';
import type { LimitPeriodRef } from '@/api/buildBillsQueryParams';
import { isByCategory, isByGroup, isOutsideLimits } from '@/types/billsSlice';
import type { SliceView } from '../listSlice';
import { SliceFilterChip } from './SliceFilterChip';
import { SliceTotal } from './SliceTotal';

interface HeaderTexts {
  chip: string;
  remove: string;
  // null until the slice's data is loaded.
  total: string | null;
}

// The period of a slice, known from the URL at once.
function periodLabel(period: LimitPeriodRef, lang: string): string {
  return formatPeriod(
    period.period_type,
    limitPeriodStart(period.period_type, period.date),
    lang
  );
}

// The chip of a named slice: unavailable, the name, a plain filter after an
// error (the name will not come, so no "…"), or "…" while loading.
function namedChip(
  view: SliceView,
  name: string | null,
  texts: { unavailable: string; filter: string; chip: (n: string) => string }
): string {
  if (view.unavailable) return texts.unavailable;
  if (name !== null) return texts.chip(name);
  if (view.failed) return texts.filter;
  return texts.chip('…');
}

function categoryTexts(
  view: SliceView,
  t: TFunction<'bills'>,
  lang: string
): HeaderTexts {
  const data = view.data && isByCategory(view.data) ? view.data : null;
  const period =
    view.slice.kind === 'category' && view.slice.period
      ? periodLabel(view.slice.period, lang)
      : null;
  const chip = namedChip(view, data?.category.name ?? null, {
    unavailable: t('category.unavailable'),
    filter: t('category.filter'),
    chip: (name) =>
      period === null
        ? t('category.chip', { name })
        : t('category.chipPeriod', { name, period }),
  });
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

function groupTexts(
  view: SliceView,
  t: TFunction<'bills'>,
  lang: string
): HeaderTexts {
  const data = view.data && isByGroup(view.data) ? view.data : null;
  const slice = view.slice.kind === 'group' ? view.slice : null;
  let name: string | null = null;
  if (data && slice) {
    let category: string | null = null;
    if (slice.category === 'none') category = t('group.noCategory');
    else if (slice.category !== null) category = data.category?.name ?? null;
    name =
      category === null ? data.group.name : `${data.group.name} › ${category}`;
  }
  const period = slice ? periodLabel(slice.period, lang) : '';
  return {
    chip: namedChip(view, name, {
      unavailable: t('group.unavailable'),
      filter: t('group.filter'),
      chip: (n) => t('group.chip', { name: n, period }),
    }),
    remove: t('group.remove'),
    total:
      data && name !== null
        ? t('category.total', {
            name,
            amount: formatAmount(
              data.group_total,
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
  const period =
    view.slice.kind === 'outside_limits'
      ? periodLabel(view.slice.period, lang)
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

const TEXTS: Record<
  SliceView['slice']['kind'],
  (view: SliceView, t: TFunction<'bills'>, lang: string) => HeaderTexts
> = {
  category: categoryTexts,
  group: groupTexts,
  outside_limits: outsideTexts,
};

// The slice's chip and, once loaded, its total.
export function SliceHeader({
  view,
  onRemove,
}: {
  view: SliceView;
  onRemove: () => void;
}): ReactElement {
  const { t, i18n } = useTranslation('bills');
  const texts = TEXTS[view.slice.kind](view, t, i18n.language);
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
