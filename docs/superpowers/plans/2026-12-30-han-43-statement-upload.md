# HAN-43 Statement Upload — Implementation Plan

> **Execution:** task by task with superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A PDF bank statement can be uploaded from any page and opens its import page, with a clear reason for every failure.

**Architecture:** `BankImportDialog` lives in `Header`; its state machine is the hook `useStatementUpload`, which maps every failure to a `kind` in `src/api`. The drop area is a shared `FileDropArea` taken out of `BillPhotoDropzone`. `/bank-imports/:id` shows a summary from `GET :id`. One constant hides all of it outside dev.

**Tech Stack:** React 19, TypeScript strict, TanStack Query, react-router 7, react-i18next, Tailwind, Vitest + Testing Library + axios-mock-adapter.

**Spec:** `docs/superpowers/specs/2026-12-30-han-43-statement-upload-design.md`

## Global Constraints

- **Waiting for the owner** (spec, «Открытые вопросы»): the header widths (Task 5, steps marked Q1) and closing the dialog while reading (Task 4, steps marked Q2). Get the answers before starting those tasks.
- PDF only: MIME `application/pdf` **or** a name ending in `.pdf` in any case; not empty; at most `5 * 1024 * 1024` bytes. `accept="application/pdf,.pdf"`.
- Never show the server's `message`; all texts come from `src/i18n/locales/en/bankImports.json`. The word "household" never appears in a text.
- `NewBillModal.tsx` must not grow. No new `eslint-disable`, no `as unknown as`, no edits to lint, jscpd or knip configs and baselines. Functions up to 80 lines, `.tsx` up to 250.
- `docs/` is gitignored but tracked: add new files there with `git add -f`.
- Run locally only `npm run type-check`, `npx eslint --max-warnings 0 <changed files>` and `npx vitest run <paths>`. `npm run verify`, the whole suite and the build run on GitHub CI.
- Commits: `enh(bank-import): … (HAN-43)`, configured git identity, no trailers.

## Review Focus

1. A phone gives the PDF an empty MIME type — it must upload. Test in Task 2.
2. A file dropped on the disabled area, or beside it in the dialog, must not make the browser leave the app. Tests in Tasks 1 and 4.
3. The reply arrives after the user cancelled or signed out — no navigation. Test in Task 4.
4. The budget is switched in the header on `/bank-imports/:id` — "not in this budget", not an endless spinner or the old summary. Test in Task 3.
5. The access token expired: the upload is replayed after the refresh and must still carry the file. Test in Task 2.

---

### Task 1: Shared `FileDropArea`

**Files:**
- Create: `src/components/common/FileDropArea.tsx`, `src/lib/fileInput.ts`
- Modify: `src/components/bills/BillPhotoDropzone.tsx`
- Test: `src/components/common/FileDropArea.test.tsx`, `src/components/bills/BillPhotoDropzone.test.tsx`

**Interfaces — produces:**

```ts
// lib/fileInput.ts
takeInputFiles(input: HTMLInputElement): File[]              // and clears the input, so the same file can be chosen again
droppedFiles(data: DataTransfer, multiple: boolean): File[]  // the first one unless multiple
// FileDropArea.tsx
interface FileDropAreaProps {
  accept: string; multiple?: boolean; disabled?: boolean;
  icon: ReactNode; title: string; hint?: string;
  onFiles: (files: File[]) => void;   // never called with []
}
```

- [ ] **Step 1: Prepare the worktree.** `npm ci` (it has no `node_modules`).
- [ ] **Step 2: Write failing tests** in `FileDropArea.test.tsx`:
  - `it('passes accept to the input and hands over the chosen file')`; choosing the same file twice calls `onFiles` twice.
  - `it.each(['{Enter}', ' '])('opens the picker with %s')` — spy on `HTMLInputElement.prototype.click`, focus `getByRole('button')`.
  - `it('takes only the first dropped file unless multiple')`.
  - `it('disabled: keeps the browser from opening a dropped file')` — `expect(fireEvent.drop(area, { dataTransfer: { files: [pdf] } })).toBe(false)`, the same for `dragOver`; `onFiles` not called; a click does not open the picker; `aria-disabled="true"`, `tabIndex` -1.
  - `BillPhotoDropzone.test.tsx`: `it('adds photos dropped on the empty area')` with `multiple` true (2 files) and false (1 file).
- [ ] **Step 3: Run** `npx vitest run src/components/common/FileDropArea.test.tsx src/components/bills/BillPhotoDropzone.test.tsx` — the new `FileDropArea` tests FAIL.
- [ ] **Step 4: Implement.** Move the empty area (`BillPhotoDropzone.tsx:169-199`) with its own hidden input into `FileDropArea`; disabled classes become `cursor-not-allowed opacity-50` instead of `pointer-events-none`, otherwise a drop falls through to the page. `BillPhotoDropzone` renders `FileDropArea` when there are no photos and its own input only when there are, so there is always one `input[type=file]`. Both use `lib/fileInput.ts`.
- [ ] **Step 5: Run** `npx vitest run src/components/common/FileDropArea.test.tsx src/components/bills` — PASS.
- [ ] **Step 6: Commit** `enh(bank-import): shared file drop area (HAN-43)`.

### Task 2: API, file check and failure kinds

**Files:**
- Create: `src/types/bankImports.ts`, `src/const/bankImports.ts`, `src/api/bankImports.ts`, `src/api/statementUploadError.ts`, `src/lib/statementValidation.ts`, `src/lib/bankImportPath.ts`
- Test: `src/api/bankImports.test.ts`, `src/api/statementUploadError.test.ts`, `src/lib/statementValidation.test.ts`

**Interfaces — produces:**

```ts
// types/bankImports.ts
type BankImportStatus = 'processing' | 'pending' | 'confirmed' | 'cancelled' | 'failed';
type BankTransactionStatus = 'new' | 'created' | 'linked' | 'already_imported' | 'skipped' | 'skipped_by_user';
interface BankImport { id: string; bank: string | null; status: BankImportStatus; created_at: string;
  total: number; counts: Record<BankTransactionStatus, number> }
// const/bankImports.ts
BANK_IMPORT_ENABLED: boolean = import.meta.env.DEV   // comment: HAN-82 removes it
STATEMENT_ACCEPT = 'application/pdf,.pdf'; STATEMENT_MAX_BYTES = 5 * 1024 * 1024
// api/bankImports.ts
bankImportsApi.upload(hid: string, file: File, opts?: { signal?: AbortSignal }): Promise<{ id: string }>
bankImportsApi.get(hid: string, id: string): Promise<BankImport>
// lib
validateStatementFile(file: File): 'unsupported_format' | 'empty_file' | 'too_large' | null
bankImportPath(id: string, hid: string): string      // `/bank-imports/${id}` + withHid('', hid)
// api/statementUploadError.ts
type RepeatedFileStatus = 'processing' | 'pending' | 'confirmed'
type StatementUploadFailure =
  | { kind: 'cancelled' | 'forbidden' | 'import_cancelled' | 'unsupported_file' | 'parse_failed' | 'too_large' | 'connection' | 'failed' }
  | { kind: 'already_imported'; importId: string; status: RepeatedFileStatus }
  | { kind: 'busy' | 'rate_limited'; retryAfterSec: number }
toStatementUploadFailure(err: unknown): StatementUploadFailure
```

- [ ] **Step 1: Write failing tests.**
  - `validateStatementFile`: `('a.pdf', 'application/pdf')` → null; `('a.pdf', '')` → null; `('A.PDF', '')` → null; `('statement', 'application/pdf')` → null; `('a.png', 'image/png')` and `('a.xlsx', '')` → `unsupported_format`; 0 bytes → `empty_file`; exactly 5 242 880 → null; 5 242 881 → `too_large` (set `size` with `Object.defineProperty`).
  - `toStatementUploadFailure`, one case per row, built with `new ApiError(status, body, headers, message, { code })`:

    | Error | Result |
    |---|---|
    | code `ERR_CANCELED` | `cancelled` |
    | 403 | `forbidden` |
    | 409 `file_already_imported`, `import_id: 'i1'`, each of the 3 statuses | `already_imported` with both |
    | 409 `file_already_imported` without `import_id`, or with status `failed` | `failed` |
    | 409 `not_pending` | `import_cancelled` |
    | 413 | `too_large` |
    | 422 `unsupported_file` / `parse_failed` / other reason | the same kind / `failed` |
    | 429, no header / `retry-after: 12` | `rate_limited` 60 / 12 |
    | 503 `busy`, no header / header 7 | `busy` 5 / 7 |
    | 503 without `reason` | `failed` |
    | status undefined; code `ECONNABORTED` | `connection` |
    | 400, 401, 500, `new Error('x')` | `failed` |
  - `bankImports.test.ts`: `upload` posts to `/households/hh-1/bank-imports` a `FormData` whose only key is `file`, with `timeout` 120000 and the given `signal`; `it('replays the file after a token refresh')` — first POST 401, `/auth/refresh` 200 with a token response as in the existing `apiClient` tests, second POST 201 → resolves, and the second request's `data` is still a `FormData` with `file`; `get` reads `/households/hh-1/bank-imports/i1`.
- [ ] **Step 2: Run** `npx vitest run src/api/bankImports.test.ts src/api/statementUploadError.test.ts src/lib/statementValidation.test.ts` — FAIL.
- [ ] **Step 3: Implement.** Upload with `apiClient.postForm(url, formData, { timeout: 120_000, … })`: it sets the multipart type itself, so the cast in `bills.ts` is not copied. The mapper reuses `isCancel` and `retryAfterSec` from `./retryAfter`; read `reason`, `import_id` and `status` from the body with runtime checks.
- [ ] **Step 4: Run** the same tests — PASS; `npm run type-check` — clean.
- [ ] **Step 5: Commit** `enh(bank-import): upload API, file check and failure kinds (HAN-43)`.

### Task 3: Page `/bank-imports/:id`

**Files:**
- Move: `src/pages/bills/useBillLinkHousehold.ts` → `src/hooks/useLinkHousehold.ts` (`git mv`; `useLinkHousehold`, `LinkState`; behaviour unchanged), update `BillDetailRoute.tsx`
- Create: `src/hooks/useBankImport.ts`, `src/pages/bankImports/BankImportPage.tsx`, `src/pages/bankImports/BankImportSummary.tsx`, `src/i18n/locales/en/bankImports.json`
- Modify: `src/i18n/index.ts` (namespace `bankImports`), `src/App.tsx`
- Test: `src/pages/bankImports/BankImportPage.test.tsx`, `src/App.bankImport.test.tsx`

**Interfaces:**
- Consumes: `bankImportsApi.get`, `BankImport`, `BANK_IMPORT_ENABLED` (Task 2).
- Produces: `useBankImport(id: string | undefined): UseQueryResult<BankImport>`, key `['households', hid, 'bank-imports', id]`, `...ALWAYS_FROM_SERVER`; `BankImportPage`; namespace `bankImports`.

Texts (`bankImports.json`):

```json
"page": {
  "title": "Bank statement",
  "bank": "Bank", "unknownBank": "Unknown bank", "status": "Status", "uploaded": "Uploaded", "total": "Operations",
  "comingSoon": "Reviewing the operations and turning them into bills is coming soon.",
  "notFound": "This import isn't in the current budget.",
  "inaccessible": "This import is in a budget you can't access.",
  "loadFailed": "Couldn't load the import.",
  "toBills": "Go to bills"
},
"status": { "processing": "Being read", "pending": "Waiting for review", "confirmed": "Imported", "cancelled": "Cancelled", "failed": "Not read" },
"counts": { "new": "New", "created": "Bills created", "linked": "Linked to bills", "already_imported": "Imported before", "skipped": "Not expenses", "skipped_by_user": "Skipped by you" }
```

- [ ] **Step 1: Write failing tests.** `BankImportPage.test.tsx` (MockAdapter, `HouseholdTestProvider`, `MemoryRouter`, `retry: false`; import `{ bank: 'maib', status: 'pending', created_at: '2026-12-30T10:00:00Z', total: 42, counts: { new: 30, already_imported: 8, skipped: 4, the rest 0 } }`):
  - pending: shows `maib`, `Waiting for review`, `December 30, 2026`, `42`, `30`, `8`, `4`, the `comingSoon` text; no `Bills created`; no button named confirm or cancel.
  - `it.each` of the other four statuses: its label, no `comingSoon`; `failed` with `bank: null` shows `Unknown bank`.
  - 404 → `notFound` and a link to `/bills`; 500 → `loadFailed`, `Try again` (`common:actions.retry`) loads it.
  - `?hid=hh-2` with `hh-1` active → `setActiveHouseholdId('hh-2')`; an unknown `hid` → `inaccessible` after the refetch.
  - `it('says so when the budget is switched')` — shown for `hh-1`, rerender with `hh-2` active, its GET 404 → `notFound`, no `maib`.
  - `App.bankImport.test.tsx`: mock `@/const/bankImports` with a getter over a `vi.hoisted` flag, set-up as in `App.test.tsx` (signed out), start at `/bank-imports/i1`. On → redirected to `/login`; off → stays at `/bank-imports/i1` and no page is rendered.
- [ ] **Step 2: Run** `npx vitest run src/pages/bankImports src/App.bankImport.test.tsx` — FAIL.
- [ ] **Step 3: Implement.** Page: `useLinkHousehold` state first (`pending` → `LoadingFallback`), then the query; data wins over a background error. Date: `Intl.DateTimeFormat(i18n.language, { dateStyle: 'long' })` in the user's time zone. Use `PageContainer`, `PageHeader`, `Card`, `Badge`, `Alert`; the summary is a `<dl>`. In `App.tsx` the check wraps the `<Route>` in JSX, inside `guard(…)`.
- [ ] **Step 4: Run** `npx vitest run src/pages/bankImports src/App.bankImport.test.tsx src/App.test.tsx src/pages/bills/BillDetailRoute.test.tsx` — PASS.
- [ ] **Step 5: Commit** `enh(bank-import): import page with a summary (HAN-43)`.

### Task 4: Import dialog

**Files:**
- Create: `src/components/bankImports/BankImportDialog.tsx`, `StatementUploadProblem.tsx`, `useStatementUpload.ts` (same folder), `src/hooks/useCountdown.ts`, `src/components/bills/HouseholdPicker.tsx`
- Modify: `src/components/bills/NewBillModal.tsx` (use `HouseholdPicker`), `src/i18n/locales/en/bankImports.json`
- Test: `src/components/bankImports/BankImportDialog.test.tsx`

**Interfaces:**
- Consumes: `FileDropArea` (Task 1); `bankImportsApi.upload`, `validateStatementFile`, `toStatementUploadFailure`, `bankImportPath`, `STATEMENT_ACCEPT` (Task 2).
- Produces:

```ts
BankImportDialog({ open: boolean; onOpenChange: (open: boolean) => void })   // stays mounted while closed
useCountdown(): { secondsLeft: number; start: (seconds: number) => void }    // counts to a deadline, survives closing
HouseholdPicker({ disabled?: boolean; emptyText: string })  // NewBillModal's select, "no budget" and "retry" blocks
useStatementUpload(onUploaded: (id: string, hid: string) => void):
  { upload(hid: string, file: File): void; cancel(): void; reset(): void;
    isUploading: boolean; problem: StatementProblem | null; secondsLeft: number }
type StatementProblem = Exclude<StatementUploadFailure, { kind: 'cancelled' | 'forbidden' }>
  | { kind: 'unsupported_format' | 'empty_file' }   // too_large is shared by both checks
```

Texts:

```json
"dialog": {
  "title": "Import from bank",
  "description": "Upload a PDF statement from your bank. No bills are created until you review it.",
  "noBudget": "No budget available. Statements can't be imported right now.",
  "drop": "Drop a PDF here or click to choose", "constraints": "One PDF file, up to 5 MB",
  "reading": "Reading the statement…", "openImport": "Open the import"
},
"problem": {
  "unsupported_format": "Only PDF statements can be imported.",
  "empty_file": "This file is empty. Choose another one.",
  "too_large": "This file is larger than 5 MB.",
  "unsupported_file": "We couldn't read this file as a bank statement. It may be password-protected, scanned, or from a bank we don't support yet.",
  "parse_failed": "We recognized the bank, but couldn't read any operations in this statement.",
  "import_cancelled": "This import was cancelled while the file was being read. Choose the file to upload it again.",
  "busy": "Another statement is being read. Try again in {{seconds}} s.",
  "rate_limited": "Too many uploads. Try again in {{seconds}} s.",
  "connection": "The connection was lost. The statement may already be uploaded: choose the same file to check.",
  "failed": "The statement wasn't imported. Please try again.",
  "already_imported": {
    "processing": "This file is being read right now.",
    "pending": "This statement is already uploaded and waits for review.",
    "confirmed": "This statement has already been imported."
  }
}
```

- [ ] **Step 1: Write failing tests** (MockAdapter; a wrong-format file goes in by `fireEvent.drop`, since `userEvent.upload` obeys `accept`):
  - choosing a PDF posts at once to `/households/hh-1/bank-imports`, shows `Reading the statement…` in a `status`, then 201 `{ id: 'i1' }` → `onOpenChange(false)` and the location is `/bank-imports/i1?hid=hh-1`.
  - one budget → no `Budget` select; two → select with `hh-1`, changing it calls `setActiveHouseholdId('hh-2')`; with `hh-2` active the POST goes to `/households/hh-2/bank-imports`; disabled while reading.
  - status `empty` → `noBudget` text; `error` → `Could not load your budgets.` and `Try again` calls `refetch`; in both the area is disabled.
  - `it.each` over client problems: text in an `alert`, no request.
  - `it.each` over every server failure in the spec's table: exact text in an `alert`, and the area is enabled again (except during a countdown). 403: no `alert`.
  - `already_imported` in each status: its text and link `Open the import` to `/bank-imports/i9?hid=hh-1`; clicking it closes the dialog.
  - connection lost, then the same file answers 409 `pending` → the link is shown.
  - busy (fake timers): `Try again in 5 s.`, area disabled; still counting after close and reopen; after 5 s no text, area enabled, no second request was sent.
  - other problems disappear after close and reopen, after a budget change and when the next upload starts.
  - `fireEvent.drop` on the dialog title returns `false`.
  - unmounting while reading: the request's `signal` is aborted and a late 201 does not navigate.
  - **Q2:** while reading, Escape and an outside click do not close the dialog and there is no close button; `Cancel` aborts, the area is enabled, no `alert`, a late 201 does not navigate.
- [ ] **Step 2: Run** `npx vitest run src/components/bankImports` — FAIL.
- [ ] **Step 3: Extract `HouseholdPicker`** from `NewBillModal.tsx` (the three blocks after `DialogHeader`), pass `t('bills:newBillModal.noHousehold')` as `emptyText`. Run `npx vitest run src/components/bills` — PASS.
- [ ] **Step 4: Implement the hook and the dialog.**
  - `useMutation` with variables `{ hid, file, controller }`; ignore any reply whose `controller.signal.aborted`; abort on unmount. Leave a 403 to the central handler in `HouseholdContext`: do not set `OWN_FORBIDDEN_META`.
  - `reset()` keeps `busy` and `rate_limited`; those are shown only while `secondsLeft > 0`.
  - While reading, the same `FileDropArea` stays mounted, disabled, with a spinner icon and the `reading` title; announce it with `role="status"`.
  - `DialogContent` prevents the default of `dragover` and `drop`.
  - **Q2:** `hideCloseButton`, `onEscapeKeyDown` and `onInteractOutside` as in `NewBillModal`; `Cancel` is `common:actions.cancel`.
- [ ] **Step 5: Run** `npx vitest run src/components/bankImports src/components/bills` — PASS; type-check and ESLint on the changed files — clean.
- [ ] **Step 6: Commit** `enh(bank-import): statement upload dialog (HAN-43)`.

### Task 5: Header and mobile menu

**Files:**
- Modify: `src/components/Header.tsx`, `src/components/header/DesktopNav.tsx`, `MobileNav.tsx`, `src/i18n/locales/en/header.json` (`nav.bankImport`: `"Import from bank"`); **Q1:** `HouseholdSwitcher.tsx`, `UserMenu.tsx`
- Test: `src/components/Header.test.tsx`, `src/components/header/MobileNav.test.tsx`

**Interfaces:**
- Consumes: `BankImportDialog` (Task 4), `BANK_IMPORT_ENABLED` (Task 2).
- Produces: `DesktopNav` and `MobileNav` prop `onOpenBankImport?: (() => void) | undefined`; without it there is no button.

- [ ] **Step 1: Write failing tests.** `Header.test.tsx` (mock `BankImportDialog` like `NewBillModal`, and the flag with a getter): on → `Import from bank` opens the dialog; off → no button and the dialog is not rendered; signed out → neither. `MobileNav.test.tsx`: the item closes the menu and calls `onOpenBankImport`; without the prop there is no item.
- [ ] **Step 2: Run** `npx vitest run src/components/Header.test.tsx src/components/header` — FAIL.
- [ ] **Step 3: Implement.** Order in the row: Quick entry, Import from bank (both `outline`, `sm`), New Bill. In the mobile menu: New Bill, Quick entry, Import from bank. Only `Header.tsx` reads the flag.
- [ ] **Step 4 (Q1): Fit the header.** `DesktopNav` `md:flex` → `xl:flex` and `gap-6` → `gap-4`; the `MobileNav` trigger `md:hidden` → `xl:hidden`; the budget and user names `max-w-[10rem]` → `max-w-[7rem]`. The `md` switches of the right side stay.
- [ ] **Step 5: Run** the same tests — PASS.
- [ ] **Step 6: Look at it.** `npm run dev`, signed in, at 768, 1024, 1279, 1280 and 1440 px, with a short and a long budget and user name, and with the upload bell visible: one line, no wrapped link, no horizontal scroll. At 1280 px keep a vertical scrollbar on the page.
- [ ] **Step 7: Commit** `enh(bank-import): open the import from the header and the menu (HAN-43)`.

### Task 6: Check and open the PR

- [ ] **Step 1:** `npm run type-check`; `npx eslint --max-warnings 0` on every file changed since `origin/dev`; `npx vitest run src/components/bankImports src/components/bills src/components/common/FileDropArea.test.tsx src/components/header src/components/Header.test.tsx src/pages/bankImports src/pages/bills/BillDetailRoute.test.tsx src/api/bankImports.test.ts src/api/statementUploadError.test.ts src/lib/statementValidation.test.ts src/i18n src/App.test.tsx src/App.bankImport.test.tsx` — all green.
- [ ] **Step 2:** Try it against the local server: a maib PDF opens its page; the same file again shows the link; a password-protected PDF shows the shared text.
- [ ] **Step 3:** Push `enh/han-43-statement-upload`, open a PR into `dev` with `Fixes HAN-43`. List in it the owner's manual check: choosing a PDF from Files on a real iPhone and Android phone. The full verify, the whole suite and the build must be green on CI.
