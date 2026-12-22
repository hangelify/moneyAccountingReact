# HAN-29 Limits Report Dashboard Tab Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Split `/dashboard` into two route tabs — `/dashboard/limits` (new: how the active budget is doing against its category limits for a chosen calendar period) and `/dashboard/spending` (the existing spending breakdown, unchanged).

**Architecture:** Pure helpers (period stepping, URL params, level/sort) next to a thin API client and a React Query hook keyed under `['households', hid, 'dashboard', …]` so existing bill mutations refresh it. `Dashboard` becomes a layout route with `SegmentedNav` + `<Outlet/>`; the limits tab composes a period control (type tabs + a `PeriodStepper` extracted from `PeriodPicker`) and report rows with an accessible progress bar.

**Tech Stack:** React 19, TypeScript, React Router 6 (nested routes, `Navigate`), @tanstack/react-query 5, i18next, Tailwind, Vitest + Testing Library + axios-mock-adapter.

**Spec:** `docs/superpowers/specs/2026-11-19-han-29-limits-report-dashboard-design.md` (read it: decisions, states table, copy intent).

## Global Constraints

- Branch `enh/han-29-limits-report`; every commit message ends with `(HAN-29)` and the trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. `docs/` is gitignored — plan/spec files need `git add -f`.
- Period types exactly `MONTHLY | QUARTERLY | SEMI_ANNUAL | YEARLY`; periods half-open `[start, end)`; "today" is the **UTC** date (`todayUtcIsoDate()` from `src/lib/limitPeriods.ts`).
- Report endpoint: `GET /households/:hid/category-limits/report?period_type=<T>&date=<YYYY-MM-DD>`; the client always sends the **period start** as `date`.
- Levels: `limit === null` → `unknown`; `remaining < 0` → `over`; `limit <= 0` → `warning`; `percent >= 80` → `warning`; else `ok`. Exactly 100 % is `warning`.
- Colors only from theme tokens: `success`, `warning`, `destructive`, `muted`. State is always also given as text («Over by», «Left»).
- URL of the limits tab: `?type=<T>&date=<period start>`. Any user navigation writes **both**; landing without params writes nothing.
- Report cache key: `['households', hid, 'dashboard', 'limits-report', { type, date }]`.
- Copy: English only, namespaces `limits` (`report.*`) and `dashboard` (`tabs.*`), exact strings in Task 6/7/8/9.
- Layer rules (`npm run arch`): no imports between different `src/pages/<x>/` folders; `components/ui` imports only `lib`; axios only in `src/api`.
- `npm run verify` must pass at the end.

## Review Focus

- Shared link `/dashboard/limits?date=2026-11-15` (no `type`, mid-period date): normalizes to `date=2026-11-01` with `replace`, no extra history entry — Task 8 test.
- Household switch while on a quarter: the old household's report never renders under the new one (placeholder only within one `hid`) — Task 2 test.
- A category whose limit has no exchange rate (`limit: null`) next to normal ones: no bar, «no exchange rate» text, total shows «not in the total» note — Tasks 6 and 8 tests.
- Clicking «Next» on the period after the current one is impossible (button disabled), but «Previous» from there works — Task 7 test.
- Old bookmark `/dashboard?period=quarter&anchor=2026-08-01&category=c1` lands on `/dashboard/spending` with the same query — Task 9 test.

---

### Task 1: Move period formatting to `src/lib` and add stepping helpers

The dashboard page may not import from `src/pages/households/limits` (`no-page-to-page`).

**Files:**
- Modify: `src/lib/limitPeriods.ts`, `src/lib/limitPeriods.test.ts`
- Modify: `src/lib/format.ts` (+ its test file, create `src/lib/format.test.ts` if absent)
- Modify: `src/pages/households/limits/limitHint.ts` (remove `formatPeriod`), `limitHint.test.ts` (move `formatPeriod` cases), `LimitRow.tsx`, `LimitForm.tsx`, `RemoveLimitDialog.tsx` (imports)
- Delete: `src/pages/households/limits/formatDate.ts`

**Interfaces:**
- Produces (in `src/lib/limitPeriods.ts`):
  - `formatPeriod(type: LimitPeriodType, isoStart: string, lang: string): string` — moved verbatim.
  - `shiftLimitPeriod(type: LimitPeriodType, start: string, dir: -1 | 1): string` — start of the previous/next period.
  - `canGoNextLimitPeriod(type: LimitPeriodType, start: string, today: string): boolean` — `start <= limitPeriodStart(type, today)`.
  - `periodTiming(type: LimitPeriodType, start: string, today: string): { kind: 'past' } | { kind: 'current'; daysLeft: number } | { kind: 'future' }` — `daysLeft = diffDays(today, limitPeriodEnd(type, start))`.
- Produces (in `src/lib/format.ts`): `formatLongDate(isoDate: string, lang: string): string` — moved verbatim.

- [ ] **Step 1: Write failing tests** in `limitPeriods.test.ts`:

```ts
it('shiftLimitPeriod steps over year and half boundaries', () => {
  expect(shiftLimitPeriod('MONTHLY', '2026-01-01', -1)).toBe('2025-12-01');
  expect(shiftLimitPeriod('QUARTERLY', '2026-10-01', 1)).toBe('2027-01-01');
  expect(shiftLimitPeriod('SEMI_ANNUAL', '2026-07-01', -1)).toBe('2026-01-01');
  expect(shiftLimitPeriod('SEMI_ANNUAL', '2026-07-01', 1)).toBe('2027-01-01');
  expect(shiftLimitPeriod('YEARLY', '2026-01-01', -1)).toBe('2025-01-01');
});
it('canGoNextLimitPeriod allows one period past the current one', () => {
  expect(canGoNextLimitPeriod('MONTHLY', '2026-11-01', '2026-11-19')).toBe(true);
  expect(canGoNextLimitPeriod('MONTHLY', '2026-12-01', '2026-11-19')).toBe(false);
  expect(canGoNextLimitPeriod('MONTHLY', '2020-01-01', '2026-11-19')).toBe(true);
});
it('periodTiming', () => {
  expect(periodTiming('MONTHLY', '2026-11-01', '2026-11-19')).toEqual({ kind: 'current', daysLeft: 12 });
  expect(periodTiming('MONTHLY', '2026-11-01', '2026-11-30')).toEqual({ kind: 'current', daysLeft: 1 });
  expect(periodTiming('MONTHLY', '2026-12-01', '2026-11-19')).toEqual({ kind: 'future' });
  expect(periodTiming('QUARTERLY', '2026-07-01', '2026-11-19')).toEqual({ kind: 'past' });
});
```

Move the existing `formatPeriod` cases from `limitHint.test.ts` into `limitPeriods.test.ts` (import from `@/lib/limitPeriods`); add a `formatLongDate('2026-12-01', 'en')` → `'December 1, 2026'` case to `format.test.ts`.

- [ ] **Step 2: Run** `npx vitest run src/lib` — Expected: FAIL (functions not exported).
- [ ] **Step 3: Implement** the three helpers via `limitPeriodStart/limitPeriodEnd` and `diffDays` from `@/lib/isoDate`; move `formatPeriod` and `formatLongDate`; update the four limits-page imports; delete `formatDate.ts`.
- [ ] **Step 4: Run** `npx vitest run src/lib src/pages/households/limits && npm run arch && npm run knip` — Expected: PASS, no orphans/unused exports.
- [ ] **Step 5: Commit** `refactor(limits): period formatting and stepping helpers in lib (HAN-29)`.

---

### Task 2: Report types, API client, hook, cache invalidation

**Files:**
- Create: `src/types/limitReport.ts`, `src/hooks/useLimitReport.ts`, `src/hooks/useLimitReport.test.tsx`
- Modify: `src/const/categoryLimits.ts`, `src/api/categoryLimits.ts`, `src/api/categoryLimits.test.ts`, `src/hooks/useCategoryLimits.ts`, `src/hooks/useCategoryLimits.test.tsx`

**Interfaces:**
- Produces (`src/types/limitReport.ts`), field names exactly as the server (spec «Что уже есть»):
  - `LimitReportFigures { limit: number | null; spent: number; remaining: number | null; percent: number | null; carried_in: number }`
  - `LimitReportCategory extends LimitReportFigures { category_id; category_name; category_archived: boolean; limit_id; limit_amount: number; limit_currency: string; base_limit: number | null; carry_over: boolean; carry_incomplete: boolean; unconverted_lines: number }`
  - `LimitReportTotal { base_limit: number; carried_in: number; limit: number; spent: number; remaining: number; percent: number | null }`
  - `LimitReport { period_type: LimitPeriodType; start: string; end: string; currency: string; categories: LimitReportCategory[]; total: LimitReportTotal; other_spent: number; unconverted: UnconvertedBucket[] }` (`UnconvertedBucket` from `@/types/dashboard`)
  - `LimitReportParams { type: LimitPeriodType; date: string }` — `date` is a period start.
- Produces: `CATEGORY_LIMITS_ENDPOINTS.REPORT = '/category-limits/report'`; `categoryLimitsApi.report(hid: string, p: LimitReportParams): Promise<LimitReport>` (query `{ period_type: p.type, date: p.date }`).
- Produces (`src/hooks/useLimitReport.ts`):
  - `limitReportKey(hid: string) => ['households', hid, 'dashboard', 'limits-report'] as const`
  - `useLimitReport(params: LimitReportParams | null): UseQueryResult<LimitReport>` — active household (`useActiveHouseholdId`), key `[...limitReportKey(hid), params]`, `enabled: hid !== null && params !== null`, `placeholderData` exactly like `useSpendingBreakdown` (only when `prevQuery.queryKey[1] === hid`).
- Modifies: `storeLimit` and `useRefreshCategoryLimits` in `useCategoryLimits.ts` also call `invalidateQueries({ queryKey: limitReportKey(hid) })`; fix the comment on `categoryLimitsKey` (the report no longer shares its prefix).

- [ ] **Step 1: Write failing tests**
  - `categoryLimitsApi.report` sends `GET /households/hh-1/category-limits/report` with params `{ period_type: 'QUARTERLY', date: '2026-10-01' }` and returns the body.
  - `useLimitReport`: with `params = null` no request is made; switching the active household from `hh-1` to `hh-2` (rerender with another `HouseholdTestProvider` value) makes `result.current.data` `undefined` until `hh-2` answers.
  - `useSaveCategoryLimit` success marks a cached report query (seeded with `setQueryData([...limitReportKey('hh-1'), {type:'MONTHLY',date:'2026-11-01'}], …)`) as invalidated: `client.getQueryState(key)?.isInvalidated === true`.
- [ ] **Step 2: Run** `npx vitest run src/api/categoryLimits.test.ts src/hooks` — Expected: FAIL.
- [ ] **Step 3: Implement** the types, endpoint, API method, hook and invalidations.
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** `feat(limits): limits report API client and hook (HAN-29)`.

---

### Task 3: Level, bar width and sort

**Files:**
- Create: `src/pages/dashboard/limits/limitLevel.ts`, `limitLevel.test.ts`

**Interfaces:**
- Consumes: `LimitReportFigures`, `LimitReportCategory` (Task 2).
- Produces:
  - `type LimitLevel = 'ok' | 'warning' | 'over' | 'unknown'`; `WARNING_PERCENT = 80`
  - `limitLevel(f: LimitReportFigures): LimitLevel` — rule from Global Constraints, in that order.
  - `barPercent(f: LimitReportFigures): number | null` — `null` for `unknown`; `100` for `over` or `limit <= 0`; else `clamp(percent ?? 0, 0, 100)`.
  - `sortReportCategories(cs: LimitReportCategory[]): LimitReportCategory[]` — new array: `over` first, then `percent` descending, `percent: null` last; ties keep input order (server sorts by name).

- [ ] **Step 1: Write failing tests** (table-driven, `fig({...})` helper with defaults `limit: 100, spent: 0, remaining: 100, percent: 0, carried_in: 0`):

| figures | level | bar |
|---|---|---|
| `percent: 0` | ok | 0 |
| `percent: 79.99` | ok | 79.99 |
| `percent: 80` | warning | 80 |
| `percent: 100, remaining: 0` | warning | 100 |
| `percent: 100.01, remaining: -0.01` | over | 100 |
| `limit: -10, percent: null, remaining: -10` | over | 100 |
| `limit: 0, percent: null, remaining: 0` | warning | 100 |
| `limit: null, remaining: null, percent: null` | unknown | null |
| `percent: -5, remaining: 105` | ok | 0 |

  Sort: input `[A 50%, B over 120%, C percent null (limit null), D 90%, E over, percent null (limit -5)]` → `B, E, D, A, C` (over group first, inside each group percent desc with null last).
- [ ] **Step 2: Run** `npx vitest run src/pages/dashboard/limits/limitLevel.test.ts` — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat(limits): limit level, bar width and ordering (HAN-29)`.

---

### Task 4: Extract `PeriodStepper` from `PeriodPicker`

**Files:**
- Create: `src/components/common/PeriodStepper.tsx`, `PeriodStepper.test.tsx`
- Modify: `src/pages/dashboard/components/PeriodPicker.tsx`

**Interfaces:**
- Produces: `PeriodStepper({ label, onPrev, onNext, nextDisabled, prevLabel, nextLabel }: { label: string; onPrev: () => void; onNext: () => void; nextDisabled: boolean; prevLabel: string; nextLabel: string }): ReactElement` — the existing «← label →» markup and classes of `PeriodPicker` moved as is.

- [ ] **Step 1: Write failing test** `PeriodStepper.test.tsx`: renders `label`; buttons named by `prevLabel`/`nextLabel`; clicks call `onPrev`/`onNext`; `nextDisabled` disables the next button.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement**, then make `PeriodPicker` render `<PeriodStepper … prevLabel={t('previous')} nextLabel={t('next')} nextDisabled={!canGoNext(range)} />`.
- [ ] **Step 4: Run** `npx vitest run src/components/common src/pages/dashboard` — PASS, `PeriodPicker.test.tsx` and `SpendingBreakdownCard.test.tsx` unchanged. `npm run dup` — PASS.
- [ ] **Step 5: Commit** `refactor(dashboard): extract PeriodStepper (HAN-29)`.

---

### Task 5: URL params of the limits tab

**Files:**
- Create: `src/pages/dashboard/limits/limitReportSearchParams.ts`, `limitReportSearchParams.test.ts`

**Interfaces:**
- Consumes: `LIMIT_PERIOD_TYPES`, `LimitPeriodType` (`src/lib/limitPeriods.ts`); `CategoryLimit` (`src/types/categoryLimits.ts`); `parseIsoDate`.
- Produces:
  - `ParsedLimitSearch { type: LimitPeriodType | null; date: string | null; invalid: boolean }`
  - `parseLimitReportSearchParams(sp: URLSearchParams): ParsedLimitSearch` — unknown `type` → `type: null, invalid: true`; unparsable `date` → `date: null, invalid: true`; absent values → `null`, not invalid. (Not-a-period-start is handled by the tab in Task 8, after the type is known.)
  - `toLimitReportSearchParams(p: { type: LimitPeriodType | null; date: string | null }): URLSearchParams` — writes each non-null value, `type` first.
  - `defaultLimitType(limits: CategoryLimit[]): LimitPeriodType` — first of `LIMIT_PERIOD_TYPES` that appears in `limits` (any `effective_to`), else `'MONTHLY'`.

- [ ] **Step 1: Write failing tests**: `''` → `{type:null,date:null,invalid:false}`; `type=QUARTERLY&date=2026-10-01` → valid; `type=WEEKLY` → `type:null, invalid:true`; `date=2026-13-01` → `date:null, invalid:true`; `toLimitReportSearchParams({type:'YEARLY',date:'2026-01-01'}).toString()` → `'type=YEARLY&date=2026-01-01'`; `defaultLimitType([])` → `MONTHLY`; only quarterly + yearly limits → `QUARTERLY`.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat(limits): limits tab URL params (HAN-29)`.

---

### Task 6: Report row (category and total)

**Files:**
- Create: `src/pages/dashboard/limits/LimitReportRow.tsx`, `LimitReportRow.test.tsx`
- Modify: `src/i18n/locales/en/limits.json` (add `report` keys below)

**Interfaces:**
- Consumes: `limitLevel`, `barPercent` (Task 3), `LimitReportFigures` (Task 2), `formatAmount`.
- Produces: `LimitReportRow(props: { name: string; figures: LimitReportFigures; currency: string; archived?: boolean; noRate?: { amount: number; currency: string }; unconvertedLines?: number; total?: boolean }): ReactElement`

Layout per spec «Строка категории»: name (+ «Archived» badge from `row.archived`, muted row) and rounded percent on the right; the bar; then «Spent X of Y» and «Left Z» / «Over by Z»; optional lines below. `total` renders the name in bold with a top border. Bar fill class by level: `ok` → `bg-success`, `warning` → `bg-warning`, `over` → `bg-destructive`; track `bg-muted`. Bar element: `role="progressbar"`, `aria-label={name}`, `aria-valuemin={0}`, `aria-valuemax={100}`, `aria-valuenow={Math.round(barPercent)}` (omitted when `percent === null`), `aria-valuetext` = `report.valueText`.

`limits.json` → `"report"`:

```json
{
  "spentOf": "Spent {{spent}} of {{limit}}",
  "left": "Left {{amount}}",
  "over": "Over by {{amount}}",
  "carried": "Includes carry-over {{amount}}",
  "noRate": "Limit {{amount}} — no exchange rate",
  "spent": "Spent {{amount}}",
  "unconvertedLines_one": "{{count}} line without an exchange rate — spending is incomplete",
  "unconvertedLines_other": "{{count}} lines without an exchange rate — spending is incomplete",
  "valueText": "{{name}}: {{state}}",
  "percent": "{{value}}%"
}
```

`valueText` state = `"<percent>%, <left|over text>"` when percent exists, else the left/over text alone. Carry amount is signed: `+€20.00` / `-€10.00` (prefix `+` when `> 0`), shown only when `carried_in !== 0`. With `noRate`: no bar, `report.noRate` with `formatAmount(noRate.amount, noRate.currency)` and `report.spent` instead of «Spent X of Y», no left/over, no percent.

- [ ] **Step 1: Write failing tests**:
  - over: `{limit:100, spent:112, remaining:-12, percent:112}` EUR → text `Over by €12.00`, `112%`, progressbar `aria-valuenow="100"` and `aria-valuetext` containing `Over by €12.00`; fill has class `bg-destructive`.
  - ok: `{limit:100, spent:40, remaining:60, percent:40}` → `Left €60.00`, `bg-success`, `aria-valuenow="40"`.
  - `carried_in: -10` → `Includes carry-over -€10.00`; `carried_in: 0` → no carry text.
  - `noRate={{amount:100,currency:'USD'}}`, figures `limit:null` → `Limit $100.00 — no exchange rate`, no `progressbar` role.
  - `unconvertedLines={2}` → `2 lines without an exchange rate — spending is incomplete`.
  - `archived` → `Archived` visible.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat(limits): limits report row with progress bar (HAN-29)`.

---

### Task 7: Period controls

**Files:**
- Create: `src/pages/dashboard/limits/LimitPeriodControls.tsx`, `LimitPeriodControls.test.tsx`
- Modify: `src/i18n/locales/en/limits.json`

**Interfaces:**
- Consumes: `SegmentedTabs` (`@/components/ui/segmented-tabs`), `PeriodStepper` (Task 4), `formatPeriod`, `shiftLimitPeriod`, `canGoNextLimitPeriod`, `periodTiming`, `limitPeriodStart`, `todayUtcIsoDate` (Task 1), `formatLongDate`.
- Produces: `LimitPeriodControls({ type, start, hid, onChange, today }: { type: LimitPeriodType; start: string; hid: string; onChange: (p: { type: LimitPeriodType; date: string }) => void; today?: string }): ReactElement`
  - Type tabs: labels from existing `period.*`, `aria-label` `report.periodType`; picking a type → `onChange({ type: picked, date: limitPeriodStart(picked, today) })`.
  - Stepper: `label = formatPeriod(type, start, lang)`, prev → `shiftLimitPeriod(type, start, -1)`, next → `+1`, `nextDisabled = !canGoNextLimitPeriod(type, start, today)`; aria labels `report.previous` / `report.next`.
  - Caption under the stepper from `periodTiming`: current → `report.daysLeft`, future → `report.planned` with `formatLongDate(start)`, past → nothing.
  - Link `report.configure` → `/households/${hid}/limits`.

Keys added to `"report"`:

```json
{
  "periodType": "Period type",
  "previous": "Previous period",
  "next": "Next period",
  "daysLeft_one": "{{count}} day left",
  "daysLeft_other": "{{count}} days left",
  "planned": "Planned, starts {{date}}",
  "configure": "Set up limits"
}
```

- [ ] **Step 1: Write failing tests** (`today="2026-11-19"`, inside `MemoryRouter`):
  - `MONTHLY`, `2026-11-01`: shows `November 2026` and `12 days left`; Previous → `onChange({type:'MONTHLY',date:'2026-10-01'})`; Next → `2026-12-01`.
  - `MONTHLY`, `2026-12-01`: `Planned, starts December 1, 2026`; Next disabled; Previous enabled.
  - `QUARTERLY`, `2026-07-01`: `Q3 2026`, no caption.
  - clicking the `Half-year` tab → `onChange({type:'SEMI_ANNUAL',date:'2026-07-01'})`.
  - `Set up limits` link `href="/households/hh-1/limits"`.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat(limits): limits period controls (HAN-29)`.

---

### Task 8: Limits report tab

**Files:**
- Create: `src/pages/dashboard/limits/LimitsReportTab.tsx`, `LimitsReportTab.test.tsx`, `src/test/limitReport.ts` (fixtures `makeReport(overrides)`, `makeReportCategory(overrides)`)
- Modify: `src/i18n/locales/en/limits.json`

**Interfaces:**
- Consumes: Tasks 2, 3, 5, 6, 7; `useCategoryLimitsQuery(hid)`; `useActiveHouseholdId`; `UnconvertedNote` (`../components/UnconvertedNote`); `isHouseholdForbidden`; `limitPeriodStart`, `todayUtcIsoDate`, `formatPeriod`.
- Produces: `LimitsReportTab(): ReactElement` (route element for `/dashboard/limits`).

Behavior:
1. `hid === null` → skeleton (same shape as `SpendingBreakdownCard`'s `Skeleton`, local copy is fine).
2. Parse URL (Task 5). `type = parsed.type ?? (limits loaded ? defaultLimitType(limits) : null)`; while `type === null` → skeleton, no report request.
3. `start = limitPeriodStart(type, parsed.date ?? today)`. Effect: if `parsed.invalid` or (`parsed.date !== null && parsed.date !== start`) → `setSearchParams(toLimitReportSearchParams({ type: parsed.type, date: parsed.date === null ? null : start }), { replace: true })`.
4. `onChange(p)` from controls → `setSearchParams(toLimitReportSearchParams(p))` (push, both params).
5. `useLimitReport({ type, date: start })`. States per spec «Пустые состояния»: forbidden → `null`; pending without data → skeleton; error without data → `report.error` + `report.retry`; error with data → banner + data; `categories.length === 0` → if `limits.length === 0`: `report.emptyNone` + link `report.setLimits` → `/households/${hid}/limits`; else `report.emptyType_<TYPE>` with `{ period: formatPeriod(...) }`. A 400 is `console.error`ed.
6. Body: rows `sortReportCategories(report.categories)` → `LimitReportRow` with `noRate` when `limit === null` (`{ amount: limit_amount, currency: limit_currency }`), `unconvertedLines`, `archived`; total row `name=t('report.total')`, `total`; then `report.totalMissing` when any category has `limit === null` (count of them); then `report.other` + `report.otherHint` when `other_spent > 0`; then `<UnconvertedNote buckets={report.unconverted} />`. Data shown is dimmed (`opacity-60`) while `isPlaceholderData`.

Keys added to `"report"`:

```json
{
  "total": "Total",
  "totalMissing_one": "{{count}} category without an exchange rate is not in the total",
  "totalMissing_other": "{{count}} categories without an exchange rate are not in the total",
  "other": "Spending in categories without limits: {{amount}}",
  "otherHint": "Categories with limits for another period are on their own tabs.",
  "emptyNone": "No limits yet",
  "setLimits": "Set limits",
  "emptyType_MONTHLY": "No monthly limits for {{period}}",
  "emptyType_QUARTERLY": "No quarterly limits for {{period}}",
  "emptyType_SEMI_ANNUAL": "No half-year limits for {{period}}",
  "emptyType_YEARLY": "No yearly limits for {{period}}",
  "error": "Couldn't load limits for this period",
  "retry": "Retry"
}
```

- [ ] **Step 1: Write failing tests** (axios-mock-adapter on `apiClient`, `QueryClientProvider` with `retry: false`, `HouseholdTestProvider`, `MemoryRouter initialEntries={['/dashboard/limits' + search]}` + a `LocationProbe`, fake `Date` at `2026-11-19T12:00:00Z`):
  - no params, limits list `[quarterly limit]` → report requested with `period_type=QUARTERLY&date=2026-10-01`; URL search stays `''`.
  - `?date=2026-11-15` with monthly limits → URL becomes `?date=2026-11-01` (replace); report requested for `2026-11-01`.
  - `?type=WEEKLY` → URL rewritten without `type`.
  - clicking Previous → URL `?type=MONTHLY&date=2026-10-01`.
  - rows sorted: report `[Food 50%, Rent over 120%]` → first progressbar named `Rent`.
  - one category `limit: null` → `1 category without an exchange rate is not in the total`.
  - `other_spent: 30` → `Spending in categories without limits: €30.00`.
  - `categories: []`, limits list `[]` → `No limits yet`, link `Set limits` → `/households/hh-1/limits`.
  - `categories: []`, limits list non-empty → `No monthly limits for November 2026`.
  - 500 → `Couldn't load limits for this period`; click Retry → second request.
  - data loaded, then a refetch (invalidate) answers 500 → rows stay visible together with the error banner and Retry.
  - `unconverted: [{currency:'USD', bill_count: 2, amount: 10}]` → `UnconvertedNote` text visible.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat(limits): limits report dashboard tab (HAN-29)`.

---

### Task 9: Dashboard route tabs and redirects

**Files:**
- Modify: `src/pages/dashboard/Dashboard.tsx`, `src/App.tsx`, `src/i18n/locales/en/dashboard.json`
- Create: `src/pages/dashboard/DashboardIndexRedirect.tsx`, `src/pages/dashboard/Dashboard.test.tsx`

**Interfaces:**
- Consumes: `SegmentedNav` (`@/components/ui/segmented-tabs`), `LimitsReportTab` (Task 8), `SpendingBreakdownCard`.
- Produces:
  - `Dashboard()` — layout: existing `h1`, `SegmentedNav` (`aria-label` `tabs.label`, items `/dashboard/limits` → `tabs.limits`, `/dashboard/spending` → `tabs.spending`), `<Outlet />`.
  - `SPENDING_SEARCH_KEYS = ['period', 'anchor', 'from', 'to', 'category'] as const`; `DashboardIndexRedirect()` — `<Navigate replace to={`/dashboard/${hasSpendingKey ? 'spending' : 'limits'}${search}`} />`.
  - `App.tsx`: `/dashboard` → `guard(<Dashboard />)` with children: `index` → `DashboardIndexRedirect`, `limits` → lazy `LimitsReportTab`, `spending` → lazy `SpendingBreakdownCard`, `*` → `<Navigate to="/dashboard" replace />`.

`dashboard.json` → `"tabs": { "label": "Dashboard sections", "limits": "Budget limits", "spending": "Spending analysis" }`.

- [ ] **Step 1: Write failing tests** `Dashboard.test.tsx` — render the same route tree as `App.tsx` (export a small `dashboardRoutes` element from `Dashboard.tsx` if that keeps `App.tsx` and the test in sync; otherwise duplicate the four `<Route>`s) inside `MemoryRouter` with a `LocationProbe`, API mocked:
  - `/dashboard` → pathname `/dashboard/limits`, link `Budget limits` has `aria-current="page"`.
  - `/dashboard?period=quarter&anchor=2026-08-01&category=c1` → `/dashboard/spending?period=quarter&anchor=2026-08-01&category=c1`.
  - `/dashboard?type=YEARLY&date=2026-01-01` → `/dashboard/limits?type=YEARLY&date=2026-01-01`.
  - `/dashboard/foo` → `/dashboard/limits`.
  - clicking `Spending analysis` → pathname `/dashboard/spending`, search `''`.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** Keep every existing `navigate('/dashboard')` call untouched.
- [ ] **Step 4: Run** `npx vitest run src/pages/dashboard src/App.test.tsx src/components/header` — PASS (the header `Dashboard` link stays active on `/dashboard/limits`).
- [ ] **Step 5: Commit** `feat(dashboard): limits and spending route tabs (HAN-29)`.

---

### Task 10: Full verification

- [ ] **Step 1: Run** `npm run verify` — Expected: every stage passes (type-check, lint, format, arch, dup, knip, tests). Fix and amend into the owning task's commit series as a new `chore(limits): verify fixes (HAN-29)` commit if needed.
- [ ] **Step 2: Manual check in the browser** (dev server, preview tools): `/dashboard` lands on limits; light + dark theme colors of the three levels; mobile width (375 px) — type tabs and stepper don't overflow.
- [ ] **Step 3: Commit** any fixes; push the branch (`git push -u origin enh/han-29-limits-report`) only when the owner asks.
