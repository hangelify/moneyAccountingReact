import { CURRENCY, type Currency } from '@/const/currency';
import { DEFAULT_LIMIT, DEFAULT_PAGE, MAX_LIMIT } from '@/types/pagination';
import { parseIsoDate } from '@/lib/isoDate';
import { LIMIT_PERIOD_TYPES, type LimitPeriodType } from '@/lib/limitPeriods';
import type {
  BillsSlice,
  ConfirmedBillsFilters,
  LimitPeriodRef,
} from '@/api/buildBillsQueryParams';

function parseAmountRange(v: string | null): {
  amount_min: number | null;
  amount_max: number | null;
} {
  if (!v) return { amount_min: null, amount_max: null };
  let min: number | null = null;
  let max: number | null = null;
  for (const tok of v.split(',')) {
    const m = /^gt_(-?\d+(?:\.\d+)?)$/.exec(tok);
    const x = /^lt_(-?\d+(?:\.\d+)?)$/.exec(tok);
    if (m) min = Number(m[1]);
    else if (x) max = Number(x[1]);
  }
  return { amount_min: min, amount_max: max };
}

function parseCurrency(v: string | null): Currency | null {
  if (!v) return null;
  return v in CURRENCY ? v : null;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parseUuid(v: string | null): string | null {
  return v && UUID_RE.test(v) ? v : null;
}

function parsePeriod(
  type: string | null,
  period: string | null
): LimitPeriodRef | null {
  const period_type = LIMIT_PERIOD_TYPES.find(
    (t): t is LimitPeriodType => t === type
  );
  const date = parseIsoDate(period);
  return period_type && date ? { period_type, date } : null;
}

// A group's category: a UUID or 'none'; undefined when malformed.
function parseGroupCategory(v: string | null): string | null | undefined {
  if (v === null) return null;
  if (v === 'none') return 'none';
  return parseUuid(v) ?? undefined;
}

// The slice of a link from the limits report. A category wins over a group,
// a group over outside limits; an incomplete or malformed slice is dropped.
function parseSlice(sp: URLSearchParams): BillsSlice | null {
  const period = parsePeriod(sp.get('period_type'), sp.get('period'));
  const categoryId = parseUuid(sp.get('category_id'));
  if (categoryId) return { kind: 'category', id: categoryId, period };

  if (sp.has('group_id')) {
    const groupId = parseUuid(sp.get('group_id'));
    const category = parseGroupCategory(sp.get('group_category'));
    if (groupId && period && category !== undefined)
      return { kind: 'group', id: groupId, category, period };
    return null;
  }

  const outside = parsePeriod(sp.get('outside_limits'), sp.get('period'));
  return outside ? { kind: 'outside_limits', period: outside } : null;
}

function parsePositiveInt(v: string | null, fallback: number): number {
  if (!v) return fallback;
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) && n >= 1 ? n : fallback;
}

export interface ParsedBillsSearch {
  filters: ConfirmedBillsFilters;
  page: number;
  limit: number;
}

export function parseBillsSearchParams(sp: URLSearchParams): ParsedBillsSearch {
  const namesRaw = sp.getAll('market_names').filter((s) => s.length > 0);
  const market_names = [...new Set(namesRaw)];

  const { amount_min, amount_max } = parseAmountRange(sp.get('amount_range'));

  const filters: ConfirmedBillsFilters = {
    date_from: parseIsoDate(sp.get('date_from')),
    date_to: parseIsoDate(sp.get('date_to')),
    market_names,
    amount_min,
    amount_max,
    currency: parseCurrency(sp.get('currency')),
    include_duplicates: sp.get('include_duplicates') === 'true',
    slice: parseSlice(sp),
  };

  const page = parsePositiveInt(sp.get('page'), DEFAULT_PAGE);
  const limit = Math.min(
    MAX_LIMIT,
    parsePositiveInt(sp.get('limit'), DEFAULT_LIMIT)
  );

  return { filters, page, limit };
}
