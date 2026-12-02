# HAN-158 Carry Across Period Types — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The limits report and the limit form say where a balance really carries over to (and from) now that the server (HAN-157) carries it across a change of period type.

**Architecture:** The report rows take the next/previous chain period from the server fields `carries_to` / `carried_from`; the front no longer derives it. Only the limit form (no report there) derives the seam/overlap rule itself from the limit in force and the new version start.

**Tech Stack:** React 18, TypeScript, TanStack Query, react-i18next (en only), Vitest + Testing Library, axios-mock-adapter.

**Spec:** `docs/superpowers/specs/2026-12-02-han-158-carry-across-types-design.md` (server contract: `accounting_node/accounting/docs/superpowers/specs/2026-12-02-han-157-carry-across-types-design.md`).

## Global Constraints

- Contract: `carries_to: { period_type: LimitPeriodType; period_start: string } | null`, `carried_from: same | null`, both always present.
- `PUT carry-over` answers with the row for `carries_to` (maybe another type); with `carries_to: null` — the row of the marked period.
- Same type → behaviour and texts of HAN-148 unchanged (existing tests stay green, only fixtures gain fields).
- Periods are formatted with their own type: `formatPeriod(ref.period_type, ref.period_start, i18n.language)`.
- Locale file: `src/i18n/locales/en/limits.json` only.
- `npm run verify` green before the PR.
- Commits: `enh(limits): … (HAN-158)`, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Past period whose limit was removed and that is marked (`carry_over: false`, `carries_to: null`) — must show the "ends" text with no button, not "won't carry over to …". Test in Task 1.
2. `carries_to: null` with `remaining: 0` and `carry_over: true` — still renders nothing (nothing to carry). Test in Task 1.
3. `carried_from` of the same type as the report — breakdown text stays exactly as today. Test in Task 2.
4. Form: limit in force started after `S − 1` (e.g. created this month) switched to quarterly — no carry sentence (we can't see older versions). Test in Task 3.
5. Form: quarterly → monthly on the first day of a quarter — seam, not overlap. Test in Task 3.

---

### Task 1: "Carries over to …" from `carries_to`

**Files:**
- Modify: `src/types/limitReport.ts`, `src/test/limitReport.ts`
- Modify: `src/pages/dashboard/limits/CarryOverLine.tsx`, `useCarryOverLine.tsx`, `LimitsReportTab.tsx` (drop `limits` from `ReportBody` if unused after this)
- Modify: `src/i18n/locales/en/limits.json` (`carry.removed` → `carry.ends`)
- Test: `src/pages/dashboard/limits/CarryOverLine.test.tsx`, `LimitsReportTab.test.tsx`

**Interfaces:**
- Produces: `export interface LimitPeriodRef { period_type: LimitPeriodType; period_start: string }`; `LimitReportCategory.carries_to: LimitPeriodRef | null`, `carried_from: LimitPeriodRef | null`.
- Produces: `CarryOverLineProps.nextLabel: string | null` (prop `removed` deleted); `useCarryOverLine(report, hid)` (no `limits`).
- Fixture defaults: `carries_to: { period_type: 'MONTHLY', period_start: '2026-12-01' }`, `carried_from: null`.

- [ ] **Step 1: Types and fixtures.** Add the type and fields; add fixture defaults above. In `LimitsReportTab.test.tsx` `october()` override `carries_to: { period_type: 'MONTHLY', period_start: '2026-11-01' }`.

- [ ] **Step 2: Write failing tests.**
  - `CarryOverLine.test.tsx`: replace `removed limit text` with
    `it('no next period: says so, without a button')` — `props({ nextLabel: null })` and `props({ nextLabel: null, carryOver: false })` both show `"Balance won't carry over — the limit ends with this period"` and `queryByRole('button')` is null.
    `it('no next period and nothing to carry renders nothing')` — `props({ nextLabel: null, remaining: 0 })` → empty container.
  - `LimitsReportTab.test.tsx` (carry-over block):
    `it('month to quarter: labels the next period by its own type')` — report September (`start '2026-09-01'`, `end '2026-10-01'`, row `remaining: -10`, `carries_to: { period_type: 'QUARTERLY', period_start: '2026-10-01' }`), PUT replies `makeReportCategory({ limit: 290 })`; expects text `'Balance -€10.00 carries over to Q4 2026'`, after click toast titles `['Q4 2026 limit: €290.00']`.
    Replace `removed limit in the current period` with `it('no next period: no carry action')` — `november({ carry_over: false, carries_to: null })` → text `"Balance won't carry over — the limit ends with this period"`, no button `/carry over the balance/i`.
    Replace `without the limits list …` with `it('marked row with a next period offers to resume')` — `november({ carry_over: false })` → `"Balance won't carry over to December 2026"` and button `'Carry over the balance of Food'`.

- [ ] **Step 3: Run** `npx vitest run src/pages/dashboard/limits` — expect the new tests to FAIL.

- [ ] **Step 4: Implement.**
  - `CarryOverLine`: order — nothing to carry (`carryOver && remaining 0/null`) → `null`; `nextLabel === null` → `<span>{t('carry.ends')}</span>` without button (same wrapper classes); otherwise as today minus `removed`.
  - i18n: delete `carry.removed`, add `"ends": "Balance won't carry over — the limit ends with this period"`.
  - `useCarryOverLine`: per category `const nextLabel = c.carries_to && formatPeriod(c.carries_to.period_type, c.carries_to.period_start, i18n.language)`; pass it to `CarryOverLine` and (non-null there, since no button) to `carry.mutate`. Remove `limits`, the `removed` logic and the `shiftLimitPeriod` import; update the doc comment. `SetCarryOverVars.nextLabel` doc: "formatPeriod of `carries_to`".
  - `LimitsReportTab`: call `useCarryOverLine(report, hid)`; drop `limits` from `ReportBodyProps` if nothing else reads it (knip will flag leftovers).

- [ ] **Step 5: Run** `npx vitest run src/pages/dashboard/limits src/hooks` — PASS; `npm run type-check` — clean.

- [ ] **Step 6: Commit** `enh(limits): label carry-over by the next chain period (HAN-158)`.

### Task 2: "… from September" in the breakdown

**Files:**
- Modify: `src/pages/dashboard/limits/LimitReportRow.tsx` (`LimitReportRowProps`, `RowNotes`), `LimitsReportTab.tsx`
- Modify: `src/i18n/locales/en/limits.json` (`report.breakdownFrom`)
- Test: `src/pages/dashboard/limits/LimitReportRow.test.tsx`, `LimitsReportTab.test.tsx`

**Interfaces:**
- Consumes: `LimitReportCategory.carried_from` (Task 1).
- Produces: `LimitReportRowProps.carriedFromLabel?: string` — formatted source period, set only when its type differs from the report's.

- [ ] **Step 1: Write failing tests.**
  - `LimitReportRow.test.tsx`: `it('names the source of a carry-over')` — figures with `carried_in: -10`, `base_limit: 300`, `limit: 290`, `carriedFromLabel: 'September 2026'` → text `'Limit €290.00 = base €300.00 + carry-over -€10.00 from September 2026'`.
  - `LimitsReportTab.test.tsx`: `it('quarter report names the month the carry-over came from')` — `?type=QUARTERLY&date=2026-10-01`, report `period_type: 'QUARTERLY'`, `start '2026-10-01'`, `end '2027-01-01'`, row `carried_in: -10, base_limit: 300, limit: 290, carried_from: { period_type: 'MONTHLY', period_start: '2026-09-01' }` (LIST mock must offer a quarterly limit) → text `/carry-over -€10\.00 from September 2026/`.
    `it('same-type carry-over keeps the plain breakdown')` — November, `carried_in: 20, base_limit: 100, limit: 120, carried_from: { period_type: 'MONTHLY', period_start: '2026-10-01' }` → exact `'Limit €120.00 = base €100.00 + carry-over +€20.00'`.

- [ ] **Step 2: Run** `npx vitest run src/pages/dashboard/limits` — FAIL.

- [ ] **Step 3: Implement.** i18n `"breakdownFrom": "Limit {{limit}} = base {{base}} + carry-over {{carried}} from {{period}}"`. `RowNotes` uses `breakdownFrom` when `carriedFromLabel` is set. `LimitsReportTab` passes `carriedFromLabel` when `c.carried_from && c.carried_from.period_type !== report.period_type`, formatted with `formatPeriod`.

- [ ] **Step 4: Run** the same tests — PASS.

- [ ] **Step 5: Commit** `enh(limits): name the period a cross-type carry-over came from (HAN-158)`.

### Task 3: Balance fate in the period-type hint of the limit form

**Files:**
- Modify: `src/pages/households/limits/limitHint.ts`, `LimitForm.tsx` (`hintText`)
- Modify: `src/i18n/locales/en/limits.json` (`hint.carry`, `hint.carryBreaks`)
- Test: `src/pages/households/limits/limitHint.test.ts`, `LimitForm.test.tsx`

**Interfaces:**
- Produces: `LimitHint.carry: { kind: 'seam'; from: { type: LimitPeriodType; start: string } } | { kind: 'break' } | null`.

Rule (my call, from HAN-157 «Предыдущий период»): `carry` is `null` when `current` is null or of `newType`. Otherwise with `S = start`, `prev = addDays(S, -1)`: if `current.effective_from > prev` → `null` (the version in force on `S − 1` isn't visible to the form). Else if `limitPeriodEnd(oldType, prev) === S` → `{ kind: 'seam', from: { type: oldType, start: limitPeriodStart(oldType, prev) } }`, otherwise `{ kind: 'break' }`.

- [ ] **Step 1: Write failing tests** in `limitHint.test.ts` (TODAY `'2026-11-18'` unless stated; `old = makeLimit({ effective_from: '2026-01-01' })`):
  - `it('monthly to quarterly carries September into Q4')` → `limitHint('QUARTERLY', old, TODAY).carry` equals `{ kind: 'seam', from: { type: 'MONTHLY', start: '2026-09-01' } }`.
  - `it('monthly to yearly carries December of last year')` — `makeLimit({ effective_from: '2025-06-01' })`, `'YEARLY'` → seam from `{ MONTHLY, '2025-12-01' }`.
  - `it('quarterly to monthly mid-quarter breaks the chain')` — `makeLimit({ period_type: 'QUARTERLY', effective_from: '2026-07-01' })`, `'MONTHLY'` → `{ kind: 'break' }`.
  - `it('quarterly to monthly on the first day of a quarter carries the quarter')` — same limit, today `'2027-01-01'` → seam from `{ QUARTERLY, '2026-10-01' }`.
  - `it('says nothing when the limit started after the seam')` — `makeLimit()` (from `2026-11-01`), `'QUARTERLY'` → `null`.
  - existing tests: add `carry: null` to every whole-object `toEqual` (all their limits start `2026-11-01`, after the seam).
  - `LimitForm.test.tsx`: `it('says where the balance goes when the type changes')` — `renderForm(makeLimit({ effective_from: '2026-01-01' }))`, select `QUARTERLY` → text `/The September 2026 balance carries over to Q4 2026\./`.

- [ ] **Step 2: Run** `npx vitest run src/pages/households/limits` — FAIL.

- [ ] **Step 3: Implement** the rule in `limitHint` (`addDays` from `@/lib/isoDate`), i18n `"carry": "The {{from}} balance carries over to {{to}}."`, `"carryBreaks": "The balance won't carry over: the periods overlap."`; `hintText` appends the sentence after `from` / `lost` (`to` = `formatPeriod(newType, hint.start, lang)`).

- [ ] **Step 4: Run** the same tests — PASS.

- [ ] **Step 5: Commit** `enh(limits): tell where the balance goes when the period type changes (HAN-158)`.

### Task 4: Verify and open the PR

- [ ] **Step 1:** `npm run verify` — all green (type-check, lint, format, arch, dup, knip, tests).
- [ ] **Step 2:** Push `enh/han-158-carry-across-types`, PR into `dev` with `Fixes HAN-158`; HAN-158 → In Review with the PR link.
