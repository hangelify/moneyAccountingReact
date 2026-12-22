# HAN-147 Limit History Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On `/households/:id/limits`, every category whose limit changed gets an expandable "History" block (versions + gaps without a limit), and deleted categories with history appear as archived rows.

**Architecture:** A separate history query (`include_history=true`) loads alongside the current limits. A pure builder turns versions into per-category entries; `buildLimitRows` attaches them to rows and adds archived rows for deleted categories known only from history. `LimitHistory` renders the block under `LimitRow`.

**Tech Stack:** React 18, TypeScript, TanStack Query, react-i18next, Vitest + Testing Library, axios-mock-adapter.

**Spec:** `docs/superpowers/specs/2026-12-02-han-147-limit-history-design.md`

## Global Constraints

- No server changes. Endpoint: `GET /households/:hid/category-limits?include_history=true` → `CategoryLimit[]`, ordered by `category_id, effective_from`.
- `effective_to` is half-open: the first day without the version. All `effective_from`/`effective_to` are first-of-month dates.
- Intervals are always months: `Nov 2026`, `Sep–Oct 2026`, `Nov 2026 – Feb 2027`, open → `Since Nov 2026`. Month names via `Intl.DateTimeFormat(lang, { month: 'short', timeZone: 'UTC' })`.
- Amount in the version's own currency via `formatAmount`; period type after it via existing `per.*` keys.
- Entries newest first. Block shown only when a category has more than one entry.
- History loading or failed → no History button; page otherwise unchanged.
- UI strings only in `src/i18n/locales/en/limits.json`.
- Commits: `enh(limits): … (HAN-147)` with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. `docs/` is gitignored — plan/spec need `git add -f`.

## Review Focus

1. A category that is in the budget but has no current limit, with past versions → row "No limit" plus a History button.
2. Interval crossing a year (`2026-11-01`→`2027-03-01`) → `Nov 2026 – Feb 2027`, not `Nov–Feb 2027`.
3. An ending version (removed, `effective_to` in the future) is a closed entry, not "Since…".
4. History query error → no button and no error banner (the current-limits error UI stays the only one).
5. After a save or removal, history refetches, so the new version/gap appears without reload.

---

### Task 1: History API method, query hook, cache refresh

**Files:**
- Modify: `src/api/categoryLimits.ts`, `src/hooks/useCategoryLimits.ts`
- Test: `src/api/categoryLimits.test.ts`, `src/hooks/useCategoryLimits.test.tsx`

**Interfaces:**
- Produces: `categoryLimitsApi.history(hid: string): Promise<CategoryLimit[]>`; `categoryLimitHistoryKey(hid) = ['households', hid, 'category-limits', 'history'] as const`; `useCategoryLimitHistoryQuery(hid: string): UseQueryResult<CategoryLimit[]>`.

- [ ] **Step 1: Failing tests**
  - api: `it('history GETs every version with include_history=true')` — `mock.onGet('/households/hh-1/category-limits', { params: { include_history: true } }).reply(200, [limit()])`; expect result `[limit()]`.
  - hook: `it('refetches the history after a save')` — seed `categoryLimitHistoryKey('hh-1')` with `[]`, observe it with `useCategoryLimitHistoryQuery` in the same `renderHook` wrapper, stub `history` to return `[limit()]`, run `useSaveCategoryLimit` mutate; `await waitFor` → history data equals `[limit()]`.
- [ ] **Step 2:** `npm run test:run -- src/api/categoryLimits.test.ts src/hooks/useCategoryLimits.test.tsx` → new tests FAIL.
- [ ] **Step 3: Implement.** `history` passes `{ params: { include_history: true } }` to the LIST path. In `storeLimit`, after the existing `refetchType: 'none'` invalidation, add `void client.invalidateQueries({ queryKey: categoryLimitHistoryKey(hid) })` (default refetch — the history is on screen). `useRefreshCategoryLimits` already covers history through the key prefix; no change.
- [ ] **Step 4:** same command → PASS.
- [ ] **Step 5: Commit** `enh(limits): load every limit version (HAN-147)`.

### Task 2: Pure history builder and month labels

**Files:**
- Create: `src/pages/households/limits/limitHistory.ts`, `src/pages/households/limits/limitHistory.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type HistoryEntry =
    | { kind: 'version'; from: string; lastMonth: string | null; limit: CategoryLimit }
    | { kind: 'gap'; from: string; lastMonth: string };
  /** Per category, newest first. `from`/`lastMonth` are `YYYY-MM-01`. */
  export function buildLimitHistory(versions: CategoryLimit[]): Map<string, HistoryEntry[]>;
  /** "Nov 2026" | "Sep–Oct 2026" | "Nov 2026 – Feb 2027". */
  export function monthRange(from: string, lastMonth: string, lang: string): string;
  /** "Nov 2026". */
  export function monthLabel(month: string, lang: string): string;
  ```

- [ ] **Step 1: Failing tests** (fixtures via `makeLimit` from `./testLimits`):
  - `groups versions by category, newest first` — c1: `[09-01,11-01) 300`, `[11-01,null) 400`; c2: one version → c1 entries `[version from 2026-11-01 lastMonth null, version from 2026-09-01 lastMonth 2026-10-01]`; c2 has 1 entry.
  - `inserts a gap between versions` — `[2026-03-01,2026-05-01)`, `[2026-07-01,null)` → middle entry `{ kind: 'gap', from: '2026-05-01', lastMonth: '2026-06-01' }`.
  - `adds no gap for adjacent versions or after the last closed one` — `[09-01,11-01)` only → 1 entry.
  - `keeps an ending version closed` — `effective_to: '2026-12-01'` → `lastMonth: '2026-11-01'`.
  - `sorts by effective_from even if input is unsorted`.
  - `monthRange`, `lang 'en'`: `('2026-11-01','2026-11-01')` → `'Nov 2026'`; `('2026-09-01','2026-10-01')` → `'Sep–Oct 2026'`; `('2026-11-01','2027-02-01')` → `'Nov 2026 – Feb 2027'`.
- [ ] **Step 2:** `npm run test:run -- limitHistory` → FAIL (module missing).
- [ ] **Step 3: Implement.** `lastMonth = addDays(effective_to, -1).slice(0, 8) + '01'` (`addDays` from `@/lib/isoDate`). Same year → `"<short month>–<short month> <year>"` (en dash, no spaces); different years → `"<label> – <label>"` (spaced en dash).
- [ ] **Step 4:** → PASS.
- [ ] **Step 5: Commit** `enh(limits): build a category's limit history (HAN-147)`.

### Task 3: Rows carry history; archived rows from history

**Files:**
- Modify: `src/pages/households/limits/limitRows.ts`
- Test: `src/pages/households/limits/limitRows.test.ts`, `src/pages/households/limits/LimitRow.test.tsx` (`row()` fixture gets `history: []`)

**Interfaces:**
- Consumes: `buildLimitHistory`, `HistoryEntry` (Task 2).
- Produces: `LimitRowModel.history: HistoryEntry[]` (empty when not loaded); `buildLimitRows(categories, limits, householdCurrency, history?: CategoryLimit[])`. A row with `state: 'archived'` may have `limit: null`.

- [ ] **Step 1: Failing tests**
  - `attaches history entries to each row` — Food has two versions in history → `rows.find(r => r.categoryId === 'c1').history.length === 2`; Rent without history → `[]`.
  - `adds an archived row for a deleted category known only from history` — history version `category_id: 'gone', category_name: 'Gym', category_archived: true, effective_to: '2026-06-01'`, not in categories or limits → last row `{ categoryId: 'gone', name: 'Gym', limit: null, state: 'archived', otherCurrency: false }` with 1 history entry.
  - `ignores history-only versions of a category still in the budget` — no extra row for `c3` (category exists, no current limit) — its row is `state: 'none'` with history.
  - `without history every row has empty history` — existing calls keep working.
- [ ] **Step 2:** `npm run test:run -- limitRows` → FAIL.
- [ ] **Step 3: Implement.** Archived-from-history rows: one per `category_id` not in `known` and not in `limits`, using its latest version's `category_name`. `state` for them is `'archived'` explicitly (`stateOf(null)` stays `'none'`).
- [ ] **Step 4:** `npm run test:run -- limitRows LimitRow` → PASS.
- [ ] **Step 5: Commit** `enh(limits): rows for deleted categories with history (HAN-147)`.

### Task 4: History block in the row

**Files:**
- Create: `src/pages/households/limits/LimitHistory.tsx`, `src/pages/households/limits/LimitHistory.test.tsx`
- Modify: `src/pages/households/limits/LimitRow.tsx`, `src/pages/households/limits/LimitRow.test.tsx`, `src/i18n/locales/en/limits.json`

**Interfaces:**
- Consumes: `HistoryEntry`, `monthRange`, `monthLabel` (Task 2); `LimitRowModel.history` (Task 3).
- Produces: `LimitHistory({ name, entries }: { name: string; entries: HistoryEntry[] }): ReactElement | null`.

New i18n keys (exact copy):
```json
"history": {
  "toggle": "History",
  "toggleLabel": "Limit history for {{name}}",
  "since": "Since {{month}}",
  "gap": "No limit"
},
"row": { "expired": "Limit no longer applies" }
```

- [ ] **Step 1: Failing tests** (`LimitHistory.test.tsx`, `import '@/i18n'`):
  - `renders nothing for a single entry`.
  - `expands to versions newest first` — click button named `Limit history for Food` → `aria-expanded="true"`; list items text in order: `Since Nov 2026 · €400.00 / month`, `Sep–Oct 2026 · €300.00 / month`.
  - `shows a gap as No limit` — item `May–Jun 2026 · No limit`.
  - `shows an old version in its own currency` — USD version → contains `$300.00`.
  - `LimitRow.test.tsx`: `hides history while editing`; `shows Limit no longer applies for an archived row without a limit`; `offers history on a row without a current limit`.
- [ ] **Step 2:** `npm run test:run -- LimitHistory LimitRow` → FAIL.
- [ ] **Step 3: Implement.** Toggle button (`variant="ghost" size="sm"`, `aria-expanded`, `aria-controls` = `useId()`), collapsed by default; `<ul>` of entries, gap items `text-muted-foreground`. Version text `"<interval> · <formatAmount(amount, currency, lang)> <t(per.type)>"`; open version interval `t('history.since', { month: monthLabel(from) })`. In `LimitRow`, render `<LimitHistory>` below actions when `!editing`. `LimitSummary`: `row.limit === null && row.state === 'archived'` → `row.expired`.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5: Commit** `enh(limits): show a category's limit history (HAN-147)`.

### Task 5: Page wiring

**Files:**
- Modify: `src/pages/households/limits/CategoryLimitsPage.tsx`, `src/pages/households/limits/CategoryLimitsPage.test.tsx`

**Interfaces:**
- Consumes: `useCategoryLimitHistoryQuery` (Task 1), `buildLimitRows(..., history)` (Task 3).

- [ ] **Step 1: Failing tests** — add `useCategoryLimitHistoryQuery: vi.fn()` to the hook mock (default: `query([])`).
  - `shows history and archived rows once history loads` — history with two Food versions and a deleted `Gym` → button `Limit history for Food` and row `Gym` with `Archived`.
  - `works without history when it fails` — history `{ data: undefined, isPending: false, isError: true }` → rows render, no `Limit history` button, `queryByRole('alert')` is null.
  - `does not wait for history` — history `{ isPending: true }` → rows render.
- [ ] **Step 2:** `npm run test:run -- CategoryLimitsPage` → FAIL.
- [ ] **Step 3: Implement.** Call the hook in `LimitsOf`; pass `history.data` (undefined while pending/error) to `buildLimitRows`. Loading/error gates stay on categories and current limits only.
- [ ] **Step 4:** `npm run test:run` (whole suite), `npm run lint`, `npm run build` → all green.
- [ ] **Step 5: Commit** `enh(limits): load limit history on the limits page (HAN-147)`.
