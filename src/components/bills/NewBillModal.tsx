import { useEffect, useRef, useState, type ReactElement } from 'react';
import { cn } from '@/lib/utils';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { BillPhotoDropzone, type SelectedPhoto } from './BillPhotoDropzone';
import { preparePhotos, useBatchUpload } from './useBatchUpload';
import { billsApi } from '@/api/bills';
import { validateBillImage } from '@/lib/imageValidation';
import { BATCH_MAX_FILES } from '@/const/bills';
import { useBillDraftStore } from '@/stores/billDraftStore';
import { toast } from '@/components/ui/use-toast';
import { ApiError } from '@/auth/apiError';
import { tokenStorage } from '@/auth/tokenStorage';
import { useAuth } from '@/contexts/AuthContext';
import { useHouseholds } from '@/contexts/HouseholdContext';
import { toParsePhotoFailure } from '@/api/parsePhotoError';
import { HouseholdSelect } from './HouseholdSelect';
import { SegmentedTabs } from '@/components/ui/segmented-tabs';
import { ManualExpensesForm } from './manual/ManualExpensesForm';

export type NewBillTab = 'photo' | 'manual';

// Module-level so they survive closing and reopening the modal. A rate limit
// keeps counting down, and "not available" lasts until a page reload.
let retryUntil: number | null = null;
let scanDisabled = false;
let batchDisabled = false;
// The tab the modal opens on when the caller doesn't pick one.
let lastTab: NewBillTab = 'photo';

export function __resetNewBillModalState(): void {
  retryUntil = null;
  scanDisabled = false;
  batchDisabled = false;
  lastTab = 'photo';
}

function secondsUntil(deadline: number | null): number {
  return deadline === null
    ? 0
    : Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
}

interface SendVars {
  file: File;
  hid: string;
  /** Per request, so a late reply can tell it was aborted. */
  controller: AbortController;
}

interface NewBillModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The tab to open on; the last used one when omitted. */
  initialTab?: NewBillTab | undefined;
}

export function NewBillModal({
  open,
  onOpenChange,
  initialTab,
}: NewBillModalProps): ReactElement {
  const { t } = useTranslation(['bills', 'common', 'errors', 'households']);
  const navigate = useNavigate();
  const {
    status,
    households,
    activeHousehold,
    setActiveHouseholdId,
    handleForbidden,
    refetch,
  } = useHouseholds();
  const hid = status === 'ready' ? (activeHousehold?.id ?? null) : null;
  const setDraft = useBillDraftStore((s) => s.setDraft);
  const userId = useAuth().user?.id ?? null;

  const [tab, setTab] = useState<NewBillTab>(() => initialTab ?? lastTab);
  // A manual save in flight holds the budget and the tab: its reply closes
  // the dialog and must not land in another budget's form.
  const [manualSending, setManualSending] = useState(false);
  const [shownOpen, setShownOpen] = useState(open);
  if (shownOpen !== open) {
    setShownOpen(open);
    if (open) setTab(initialTab ?? lastTab);
  }
  useEffect(() => {
    lastTab = tab;
  }, [tab]);
  const [photos, setPhotos] = useState<SelectedPhoto[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(() =>
    secondsUntil(retryUntil)
  );
  const [unavailable, setUnavailable] = useState(scanDisabled);
  const [singleOnly, setSingleOnly] = useState(batchDisabled);
  const abortRef = useRef<AbortController | null>(null);
  // Preview URLs this modal must revoke. A sent batch hands its URLs to the
  // batch store, so they leave this set without being revoked.
  const ownedUrls = useRef(new Set<string>());

  // A scan must not outlive the modal or the session that started it.
  useEffect(() => {
    const owned = ownedUrls.current;
    return () => {
      abortRef.current?.abort();
      owned.forEach((url) => URL.revokeObjectURL(url));
      owned.clear();
    };
  }, []);
  // A different user doesn't inherit the rate limit or "not available".
  const lastUserId = useRef(userId);
  useEffect(() => {
    if (lastUserId.current === userId) return;
    lastUserId.current = userId;
    abortRef.current?.abort();
    __resetNewBillModalState();
  }, [userId]);
  const [shownUserId, setShownUserId] = useState(userId);
  if (shownUserId !== userId) {
    setShownUserId(userId);
    setSecondsLeft(0);
    setUnavailable(false);
    setSingleOnly(false);
  }

  const counting = secondsLeft > 0;
  useEffect(() => {
    if (!counting) return;
    const id = setInterval(() => {
      const left = secondsUntil(retryUntil);
      setSecondsLeft(left);
      if (left <= 0) retryUntil = null;
    }, 250);
    return () => clearInterval(id);
  }, [counting]);

  const release = (list: SelectedPhoto[], revoke: boolean): void => {
    for (const { previewUrl } of list) {
      if (revoke) URL.revokeObjectURL(previewUrl);
      ownedUrls.current.delete(previewUrl);
    }
  };

  const clearSelection = (revoke: boolean): void => {
    release(photos, revoke);
    setPhotos([]);
    setClientError(null);
    setServerError(null);
  };
  const resetLocal = (): void => clearSelection(true);

  const startCountdown = (sec: number): void => {
    retryUntil = Date.now() + sec * 1000;
    setSecondsLeft(sec);
  };
  const disableScan = (): void => {
    scanDisabled = true;
    setUnavailable(true);
  };
  const markPhotos = (errors: Map<number, string>): void =>
    setPhotos((prev) =>
      prev.map((p, i) => {
        const error = errors.get(i);
        return error === undefined ? p : { ...p, error };
      })
    );

  const batch = useBatchUpload({
    onSent: () => {
      clearSelection(false);
      onOpenChange(false);
    },
    onSessionEnded: () => onOpenChange(false),
    onForbidden: (err) => void handleForbidden(err),
    markPhotos,
    showError: setServerError,
    startCountdown,
    disableScan,
    onDisabled: () => {
      batchDisabled = true;
      setSingleOnly(true);
      release(photos.slice(1), true);
      setPhotos((prev) => prev.slice(0, 1));
    },
  });

  const mutation = useMutation({
    mutationFn: async ({ file: f, hid: sendHid, controller }: SendVars) => {
      abortRef.current = controller;
      const parsed = await billsApi.parsePhoto(sendHid, f, {
        signal: controller.signal,
      });
      return { parsed, hid: sendHid };
    },
    onSuccess: ({ parsed, hid: sentHid }, { file: f, controller }) => {
      if (controller.signal.aborted) return;
      setDraft({ file: f, parsed, hid: sentHid, mode: 'confirm' });
      if (parsed.duplicate) {
        toast({ title: t('bills:newBillModal.duplicate') });
      }
      resetLocal();
      onOpenChange(false);
      void navigate('/bills/review');
    },
    onError: (err, { file: f, hid: sentHid, controller }) => {
      if (controller.signal.aborted) return;
      const failure = toParsePhotoFailure(err);
      const reference = (requestId: string | null): string | undefined =>
        requestId ? t('errors:reference', { requestId }) : undefined;
      switch (failure.kind) {
        case 'cancelled':
          return;
        case 'auth':
          // The interceptor has already tried a refresh. If that ended the
          // session (token cleared), AuthProvider redirects and shows the
          // session toast. Otherwise (refresh failed with a network/5xx error)
          // show the upload-failed toast and keep the photo.
          // tokenStorage is read rather than useAuth(): the sign-out event
          // fired synchronously, but React has not re-rendered yet here.
          if (!tokenStorage.getAccessToken()) {
            onOpenChange(false);
            return;
          }
          toast({ variant: 'destructive', title: t('errors:uploadFailed') });
          return;
        case 'forbidden':
          void handleForbidden(err);
          return;
        case 'bad-photo':
          setServerError(failure.message);
          return;
        case 'save-failed': {
          setDraft({
            file: f,
            parsed: failure.parsed,
            hid: sentHid,
            mode: 'create',
          });
          const description = reference(failure.requestId);
          toast({
            title: t('bills:newBillModal.saveFailedFallback'),
            ...(description ? { description } : {}),
          });
          resetLocal();
          onOpenChange(false);
          void navigate('/bills/review');
          return;
        }
        case 'retry-later':
          startCountdown(failure.retryAfterSec);
          toast({ variant: 'destructive', title: failure.message });
          return;
        case 'unavailable':
          disableScan();
          toast({ variant: 'destructive', title: failure.message });
          return;
        case 'failed': {
          const noResponse =
            err instanceof ApiError && err.status === undefined;
          const title = failure.timedOut
            ? t('errors:recognitionTimeout')
            : noResponse
              ? t('errors:network')
              : failure.message || t('errors:recognitionFailed');
          const description = reference(failure.requestId);
          toast({
            variant: 'destructive',
            title,
            ...(description ? { description } : {}),
          });
          return;
        }
      }
    },
  });

  const busy = preparing || mutation.isPending || batch.isPending;

  const toSelected = (file: File): SelectedPhoto => {
    const previewUrl = URL.createObjectURL(file);
    ownedUrls.current.add(previewUrl);
    // Size is checked after resizing, on Send.
    const check = validateBillImage(file);
    const badType = !check.ok && check.reason === 'unsupported_format';
    return {
      file,
      previewUrl,
      error: badType ? t('bills:validation.unsupportedFormat') : null,
    };
  };

  const handleAdd = (picked: File[]): void => {
    setServerError(null);
    if (singleOnly) {
      const [first] = picked;
      if (!first) return;
      release(photos, true);
      setClientError(null);
      setPhotos([toSelected(first)]);
      return;
    }
    const room = Math.max(0, BATCH_MAX_FILES - photos.length);
    setClientError(
      picked.length > room ? t('bills:validation.tooManyFiles') : null
    );
    const added = picked.slice(0, room).map(toSelected);
    setPhotos((prev) => [...prev, ...added]);
  };

  const handleRemove = (index: number): void => {
    const photo = photos[index];
    if (!photo) return;
    release([photo], true);
    setPhotos((prev) => prev.filter((_, i) => i !== index));
    setClientError(null);
    setServerError(null);
  };

  const handleSend = async (): Promise<void> => {
    if (!hid || photos.length === 0) return;
    const sendHid = hid;
    const selection = photos;
    const controller = new AbortController();
    abortRef.current = controller;
    setServerError(null);
    setPreparing(true);
    const { prepared, errors } = await preparePhotos(selection, t).finally(() =>
      setPreparing(false)
    );
    if (controller.signal.aborted) return;
    if (errors.size > 0) {
      markPhotos(errors);
      return;
    }

    const [single] = prepared;
    if (prepared.length === 1 || singleOnly) {
      if (single) mutation.mutate({ file: single, hid: sendHid, controller });
      return;
    }
    batch.send({
      files: prepared,
      hid: sendHid,
      controller,
      thumbnails: Object.fromEntries(
        selection.map((p, i) => [i, p.previewUrl])
      ),
    });
  };

  const attemptClose = (): void => {
    if (busy) return;
    if (photos.length > 0) {
      setConfirmDiscard(true);
    } else {
      onOpenChange(false);
    }
  };

  const handleDiscard = (): void => {
    setConfirmDiscard(false);
    resetLocal();
    onOpenChange(false);
  };

  const handleDialogOpenChange = (next: boolean): void => {
    if (next) {
      onOpenChange(true);
      return;
    }
    attemptClose();
  };

  const canSend =
    photos.length > 0 &&
    photos.every((p) => p.error === null) &&
    hid !== null &&
    !busy &&
    secondsLeft <= 0 &&
    !unavailable;

  return (
    <>
      <Dialog open={open} onOpenChange={handleDialogOpenChange}>
        <DialogContent
          className={cn('relative', tab === 'manual' && 'max-w-4xl')}
          onInteractOutside={(e) => {
            if (busy) e.preventDefault();
          }}
          onEscapeKeyDown={(e) => {
            if (busy) e.preventDefault();
          }}
          hideCloseButton={busy}
        >
          <DialogHeader>
            <DialogTitle>
              {tab === 'manual'
                ? t('bills:manual.title')
                : t('bills:newBillModal.title')}
            </DialogTitle>
            <DialogDescription>
              {tab === 'manual'
                ? t('bills:manual.description')
                : t('bills:newBillModal.description')}
            </DialogDescription>
          </DialogHeader>

          {households.length > 1 && activeHousehold && (
            <HouseholdSelect
              households={households}
              value={activeHousehold.id}
              onChange={setActiveHouseholdId}
              disabled={busy || manualSending}
            />
          )}
          {status === 'empty' && (
            <p className="text-sm text-muted-foreground">
              {t('bills:newBillModal.noHousehold')}
            </p>
          )}
          {status === 'error' && (
            <div className="flex items-center justify-between gap-2 text-sm">
              <p className="font-medium text-destructive">
                {t('households:loadFailed')}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void refetch()}
              >
                {t('households:retry')}
              </Button>
            </div>
          )}

          <SegmentedTabs
            aria-label={t('bills:newBillModal.tabs.label')}
            idPrefix="new-bill"
            value={tab}
            onValueChange={setTab}
            items={[
              {
                value: 'photo',
                label: t('bills:newBillModal.tabs.photo'),
                disabled: manualSending,
              },
              {
                value: 'manual',
                label: t('bills:newBillModal.tabs.manual'),
                disabled: busy,
              },
            ]}
          />

          {tab === 'manual' && (
            <div
              role="tabpanel"
              id="new-bill-panel"
              aria-labelledby="new-bill-tab-manual"
            >
              {hid && userId && activeHousehold && (
                <ManualExpensesForm
                  key={hid}
                  hid={hid}
                  userId={userId}
                  householdCurrency={activeHousehold.currency}
                  onSaved={() => onOpenChange(false)}
                  onSessionEnded={() => onOpenChange(false)}
                  onForbidden={(err) => void handleForbidden(err)}
                  onSendingChange={setManualSending}
                />
              )}
            </div>
          )}

          {tab === 'photo' && (
            <>
              <div
                role="tabpanel"
                id="new-bill-panel"
                aria-labelledby="new-bill-tab-photo"
                className="space-y-2"
              >
                <BillPhotoDropzone
                  photos={photos}
                  multiple={!singleOnly}
                  clientError={clientError}
                  disabled={busy}
                  onAdd={handleAdd}
                  onRemove={handleRemove}
                />
                {serverError && (
                  <p className="text-sm font-medium text-destructive">
                    {serverError}
                  </p>
                )}
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={attemptClose}
                  disabled={busy}
                >
                  {t('common:actions.cancel')}
                </Button>
                <Button
                  type="button"
                  onClick={() => void handleSend()}
                  disabled={!canSend}
                >
                  {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {secondsLeft > 0
                    ? t('bills:newBillModal.retryIn', { seconds: secondsLeft })
                    : t('common:actions.send')}
                </Button>
              </DialogFooter>
            </>
          )}

          {busy && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-lg bg-background/70 backdrop-blur-sm">
              <Loader2 className="h-8 w-8 animate-spin" />
              <p className="px-6 text-center text-sm font-medium">
                {batch.retrying
                  ? t('bills:batch.busyRetrying')
                  : batch.isPending || (preparing && photos.length > 1)
                    ? t('bills:batch.uploading')
                    : t('bills:newBillModal.pending')}
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={() => abortRef.current?.abort()}
              >
                {t('bills:newBillModal.cancelUpload')}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title={t('bills:newBillModal.discardTitle')}
        description={t('bills:newBillModal.discardDescription')}
        confirmLabel={t('common:actions.discard')}
        variant="destructive"
        onConfirm={handleDiscard}
      />
    </>
  );
}
