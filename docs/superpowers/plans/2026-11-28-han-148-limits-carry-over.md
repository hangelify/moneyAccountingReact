# HAN-148 Limits Carry-Over Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On the limits report (`/dashboard/limits`) show how each limit is made up (base + carry-over), flag inaccurate carry-over, and let the user mark a past/current period "don't carry over" and undo it.

**Architecture:** New API method + React Query mutation (`PUT …/carry-over`) that toasts the result and invalidates the report; no optimistic update — the server recomputes the whole chain. A presentational `CarryOverLine` is rendered under each category row by `LimitsReportTab`, which knows the period, today and the limits list.

**Tech Stack:** React 19, TypeScript, TanStack Query, react-i18next (en only), Vitest + Testing Library + axios-mock-adapter, Tailwind/shadcn `Button`, `toast` from `@/components/ui/use-toast`.

**Spec:** `docs/superpowers/specs/2026-11-28-han-148-limits-carry-over-design.md`

## Global Constraints

- English copy only, in `src/i18n/locales/en/limits.json` (namespace `limits`).
- Amounts via `formatAmount(value, currency, i18n.language)`; signed carry amounts as today: `${v > 0 ? '+' : ''}${money(v)}` (gives `+€20.00` / `-€10.00`).
- Never compute carry-over on the client; after the PUT (success or error) invalidate `limitReportKey(hid)`.
- No button for future periods (`periodTiming(...).kind === 'future'`).
- 403 errors: no toast (the household provider redirects) — use `isHouseholdForbidden(err)`.
- Branch `enh/han-148-limits-carry-over`; commit messages `feat(limits): … (HAN-148)` / `test(limits): …`, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Done = `npm run verify` green (type-check, lint, format, arch, dup, knip, tests).

## Review Focus

1. **Double click / rapid toggle** — while the PUT for a row is in flight its button is `disabled` and `aria-busy`; a second click sends nothing (Task 4 test).
2. **Limits list failed or not loaded** — "Limit removed" text needs the list; without it the row shows the ordinary "won't carry over" text and still works (Task 4 test).
3. **403 on PUT** — no toast, report still invalidated (Task 2 test).
4. **Marked period with no exchange rate** (`carry_over: false`, `remaining: null`) — the "Carry over" button is still shown so the mark can be undone (Task 3 test).
5. **Archived category** — line and button shown as for any other category (Task 4 test).

---

### Task 1: API method for carry-over

**Files:**
- Modify: `src/types/limitReport.ts` (add request type)
- Modify: `src/const/categoryLimits.ts` (endpoint)
- Modify: `src/api/categoryLimits.ts` (method)
- Test: `src/api/categoryLimits.test.ts`

**Interfaces:**
- Produces:
  - `export interface CarryOverRequest { period_type: LimitPeriodType; period_start: string; carry_over: boolean }` in `src/types/limitReport.ts`
  - `CATEGORY_LIMITS_ENDPOINTS.CARRY_OVER: (categoryId: string) => string` → `/category-limits/${categoryId}/carry-over`
  - `categoryLimitsApi.setCarryOver(hid: string, categoryId: string, body: CarryOverRequest): Promise<LimitReportCategory>` — the category for the **next** period.

- [ ] **Step 1: Write the failing test** `it('setCarryOver PUTs the mark and returns the next period category')`: `mock.onPut('/households/hh-1/category-limits/c1/carry-over').reply(200, makeReportCategory({ limit: 90 }))`; call with `{ period_type: 'MONTHLY', period_start: '2026-10-01', carry_over: false }`; expect resolved value equals the reply, and `JSON.parse(mock.history.put[0].data)` equals the body.
- [ ] **Step 2: Run** `npx vitest run src/api/categoryLimits.test.ts` — expected FAIL (`setCarryOver` is not a function).
- [ ] **Step 3: Implement** the type, endpoint and method (same shape as `update`, `apiClient.put<LimitReportCategory>(householdPath(...), body)`).
- [ ] **Step 4: Run** the same command — expected PASS.
- [ ] **Step 5: Commit** `feat(limits): carry-over API method (HAN-148)`.

### Task 2: `useSetCarryOver` mutation with toasts

**Files:**
- Modify: `src/hooks/useCategoryLimits.ts`
- Modify: `src/i18n/locales/en/limits.json` (add `carry.saved*`, `carry.errors.*`)
- Test: `src/hooks/useCategoryLimits.test.tsx` (add `setCarryOver: vi.fn()` to the existing `vi.mock`; mock `toast` as in `src/hooks/useDuplicateMutations.test.tsx:12-14`)

**Interfaces:**
- Consumes: `categoryLimitsApi.setCarryOver`, `CarryOverRequest` (Task 1); `limitReportKey` from `./useLimitReport`.
- Produces:
  ```ts
  export interface SetCarryOverVars {
    categoryId: string;
    body: CarryOverRequest;
    /** formatPeriod(...) of the period after body.period_start, for the toast. */
    nextLabel: string;
    /** Budget currency, for the toast amount. */
    currency: string;
  }
  export function useSetCarryOver(
    hid: string
  ): UseMutationResult<LimitReportCategory, unknown, SetCarryOverVars>;
  ```

Copy (add to `limits.json` under `"carry"`):
- `"saved": "{{period}} limit: {{amount}}"` (when response `limit !== null`)
- `"savedNoRate": "Saved"` (when response `limit === null`)
- `"errors": { "invalid": "This period can't be changed", "gone": "The limit for this period no longer exists — the report was refreshed", "failed": "Couldn't save. Please try again." }`

Behaviour: `onSuccess` → `toast({ title: t('carry.saved', { period: nextLabel, amount: formatAmount(limit, currency, i18n.language) }) })`; `onError` → 403 nothing; 400 → `console.error('carry-over rejected', vars.body, err)` + `carry.errors.invalid`; 404 → `carry.errors.gone`; other → `carry.errors.failed`; `onSettled` → `invalidateQueries({ queryKey: limitReportKey(hid) })`.

- [ ] **Step 1: Write failing tests** in a new `describe('useSetCarryOver')`:
  - `'calls the API and toasts the next period limit'` — `setCarryOver` resolves `makeReportCategory({ limit: 90 })`; vars `{ categoryId: 'c1', body: {…MONTHLY, '2026-10-01', false}, nextLabel: 'November 2026', currency: 'EUR' }`; expect API called with `('hh-1', 'c1', body)` and toast title `'November 2026 limit: €90.00'`.
  - `'toasts Saved when the next limit has no rate'` — `limit: null` → title `'Saved'`.
  - `'invalidates the report on success and on error'` — spy `client.invalidateQueries`; both cases called with `{ queryKey: limitReportKey('hh-1') }`.
  - `'maps 400, 404 and other errors to toasts'` — reject with `new ApiError(400, …)` / `404` / `500` (check `ApiError`'s constructor in `src/auth/apiError.ts`); titles as in the copy above; 400 also calls `console.error` (spy).
  - `'shows no toast on 403'` — reject with an error that `isHouseholdForbidden` accepts (see `src/auth/isHouseholdForbidden.ts`); `toast` not called; invalidation still called.
- [ ] **Step 2: Run** `npx vitest run src/hooks/useCategoryLimits.test.tsx` — expected FAIL (`useSetCarryOver` not exported).
- [ ] **Step 3: Implement** `useSetCarryOver` and the copy.
- [ ] **Step 4: Run** the same command — expected PASS.
- [ ] **Step 5: Commit** `feat(limits): carry-over mutation with toasts (HAN-148)`.

### Task 3: Limit breakdown, inaccurate-carry note and `CarryOverLine`

**Files:**
- Modify: `src/types/limitReport.ts` — move `base_limit: number | null` from `LimitReportCategory` into `LimitReportFigures` (the total's `base_limit: number` still fits).
- Modify: `src/pages/dashboard/limits/LimitReportRow.tsx`
- Create: `src/pages/dashboard/limits/CarryOverLine.tsx`
- Modify: `src/i18n/locales/en/limits.json`
- Modify: `src/test/limitReport.ts` — default `carry_over: true` (false means "marked").
- Test: `src/pages/dashboard/limits/LimitReportRow.test.tsx` (add `base_limit: 100` to its `figures()` helper), `src/pages/dashboard/limits/CarryOverLine.test.tsx` (new); add `base_limit` wherever else the type checker now asks (e.g. `limitLevel.test.ts`).

**Interfaces:**
- Produces:
  - `LimitReportRow` new props: `carryIncomplete?: boolean` (default false); `footer?: ReactNode` rendered as the last child of the row.
  - ```ts
    export interface CarryOverLineProps {
      categoryName: string;
      remaining: number | null;
      carryOver: boolean;
      /** periodTiming(...).kind of the report period; never 'future'. */
      timing: 'past' | 'current';
      /** formatPeriod of the next period of the same type. */
      nextLabel: string;
      currency: string;
      /** The limit ends with this (current) period — DELETE set the mark. */
      removed: boolean;
      pending: boolean;
      onToggle: (carryOver: boolean) => void;
    }
    export function CarryOverLine(p: CarryOverLineProps): ReactElement | null;
    ```
    Returns `null` when `carryOver && (remaining === null || remaining === 0)` (nothing to carry and nothing to undo).

Copy:
- Replace `report.carried` with `"breakdown": "Limit {{limit}} = base {{base}} + carry-over {{carried}}"`; shown when `carried_in !== 0 && base_limit !== null && limit !== null`. `carried` is the signed amount.
- `"report.carryIncomplete": "Carry-over may be inaccurate: earlier periods have lines without an exchange rate"`.
- Under `"carry"`: `"next": "Balance {{amount}} carries over to {{period}}"`, `"nextSoFar": "Balance so far {{amount}} carries over to {{period}}"`, `"stopped": "Balance won't carry over to {{period}}"`, `"removed": "Limit removed — the balance won't carry over"`, `"stop": "Don't carry over"`, `"resume": "Carry over"`, `"stopLabel": "Don't carry over the balance of {{name}}"`, `"resumeLabel": "Carry over the balance of {{name}}"`.

`CarryOverLine` text: `carryOver` → `timing === 'current' ? nextSoFar : next` with signed `remaining`; `!carryOver` → `removed ? removed : stopped`. Button: shadcn `Button` `variant="link"` `size="sm"`, `type="button"`, label `stop`/`resume`, `aria-label` `stopLabel`/`resumeLabel`, `disabled={pending}`, `aria-busy={pending}`, `onClick={() => onToggle(!carryOver)}`.

- [ ] **Step 1: Write failing tests.**
  - `LimitReportRow.test.tsx`: replace `'shows the carry-over only when it is not zero'` with `'shows the breakdown only when the carry-over is not zero'` — `figures({ limit: 90, base_limit: 100, carried_in: -10 })` → text `'Limit €90.00 = base €100.00 + carry-over -€10.00'`; `carried_in: 20, limit: 120` → `'… + carry-over +€20.00'`; `carried_in: 0` → `queryByText(/carry-over/)` null; `base_limit: null, limit: null, carried_in: 5` → no breakdown. `'shows the inaccurate carry-over note'` — `carryIncomplete` → the `report.carryIncomplete` text. `'renders the footer'`.
  - `CarryOverLine.test.tsx`: `'past debt: says what carries over and offers to stop'` (`remaining: -10`, past, nextLabel `'December 2026'` → `'Balance -€10.00 carries over to December 2026'`, click button named `"Don't carry over the balance of Food"` → `onToggle(false)`); `'current period says so far'` (`remaining: 20` → `'Balance so far +€20.00 carries over to …'`); `'marked period offers to resume'` (`carryOver: false` → `"Balance won't carry over to …"`, button `'Carry over the balance of Food'` → `onToggle(true)`); `'removed limit text'` (`carryOver: false, removed: true` → `'Limit removed — the balance won't carry over'`); `'renders nothing with nothing to carry'` (`remaining: 0` and `remaining: null` with `carryOver: true` → container empty); `'marked period without a rate can still resume'` (`carryOver: false, remaining: null` → resume button present); `'disables the button while pending'` (`pending` → disabled, `aria-busy="true"`).
- [ ] **Step 2: Run** `npx vitest run src/pages/dashboard/limits` — expected FAIL.
- [ ] **Step 3: Implement** the type move, row props/breakdown/note, `CarryOverLine`, copy and fixture default.
- [ ] **Step 4: Run** `npx vitest run src/pages/dashboard/limits && npm run type-check` — expected PASS.
- [ ] **Step 5: Commit** `feat(limits): limit breakdown and carry-over line (HAN-148)`.

### Task 4: Wire carry-over into the report tab

**Files:**
- Modify: `src/pages/dashboard/limits/LimitsReportTab.tsx` (`ReportBody`)
- Test: `src/pages/dashboard/limits/LimitsReportTab.test.tsx` (mock `toast` as in Task 2)

**Interfaces:**
- Consumes: `useSetCarryOver`, `SetCarryOverVars` (Task 2); `CarryOverLine`, `LimitReportRow` `footer`/`carryIncomplete` (Task 3); `periodTiming`, `shiftLimitPeriod`, `formatPeriod`, `todayUtcIsoDate` from `@/lib/limitPeriods`.

`ReportBody` gets the limits list (`limits: CategoryLimit[] | undefined`, from `LimitsReport`'s `limitsQuery.data`). For each category: `timing = periodTiming(report.period_type, report.start, todayUtcIsoDate()).kind`; if `'future'` no footer; `nextLabel = formatPeriod(type, shiftLimitPeriod(type, report.start, 1), i18n.language)`; `removed = timing === 'current' && limits?.some(l => l.category_id === c.category_id && l.effective_to === report.end) === true`; `pending = mutation.isPending && mutation.variables?.categoryId === c.category_id`; `onToggle = (carry_over) => mutation.mutate({ categoryId: c.category_id, body: { period_type: report.period_type, period_start: report.start, carry_over }, nextLabel, currency: report.currency })`. Pass `carryIncomplete={c.carry_incomplete}`. `ReportTotal` unchanged except that the breakdown now appears through `LimitReportRow` (no footer).

- [ ] **Step 1: Write failing tests** (fake date is `2026-11-19`):
  - `'marks a past period and refetches the report'` — `?type=MONTHLY&date=2026-10-01`, report `start: '2026-10-01', end: '2026-11-01'`, category `remaining: -10, carry_over: true`; `mock.onPut('/households/hh-1/category-limits/c-food/carry-over').reply(200, makeReportCategory({ limit: 90 }))`; click `"Don't carry over the balance of Food"`; expect PUT body `{ period_type: 'MONTHLY', period_start: '2026-10-01', carry_over: false }`, a second report GET, toast `'November 2026 limit: €90.00'`.
  - `'no carry-over action in a future period'` — `date=2026-12-01`, report start `2026-12-01`, `remaining: 100` → no button named `/carry over the balance/i`.
  - `'removed limit in the current period'` — list `[ { …limit('MONTHLY'), category_id: 'c-food', effective_to: '2026-12-01' } ]`, report start `2026-11-01`, end `2026-12-01`, `carry_over: false` → `'Limit removed — the balance won't carry over'`.
  - `'without the limits list the marked row says won't carry over'` — `mock.onGet(LIST).reply(500)`, same report → `"Balance won't carry over to December 2026"`, resume button present.
  - `'a second click while saving sends one request'` — PUT reply delayed (`mock.onPut(...).reply(() => new Promise(...))` or `withDelayInMs`); click twice → `mock.history.put.length === 1`.
  - `'archived category can be marked'` — `category_archived: true` → button present.
  - `'shows the breakdown and inaccurate note'` — `base_limit: 100, carried_in: -10, limit: 90, carry_incomplete: true`.
- [ ] **Step 2: Run** `npx vitest run src/pages/dashboard/limits/LimitsReportTab.test.tsx` — expected FAIL.
- [ ] **Step 3: Implement** the wiring in `ReportBody`/`LimitsReport`.
- [ ] **Step 4: Run** `npm run verify` — expected: all checks pass.
- [ ] **Step 5: Commit** `feat(limits): carry-over action on the limits report (HAN-148)`.
