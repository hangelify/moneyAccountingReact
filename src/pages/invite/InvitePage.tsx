import { useRef, useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import {
  inviteErrorReason,
  type InviteErrorReason,
} from '@/auth/inviteErrorReason';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/use-toast';
import { HOUSEHOLDS_KEY, useHouseholds } from '@/contexts/HouseholdContext';
import { useAcceptInvite } from '@/hooks/useHouseholdInvites';
import type { Household } from '@/types/households';

/** `null` is an unknown failure: the only one worth retrying. */
type Failure = InviteErrorReason | null;

/** /invite/:token — the link an owner sends. Joins only on a click. */
export function InvitePage(): ReactElement {
  const { t } = useTranslation('households');
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { status, households, refetch, setActiveHouseholdId } = useHouseholds();
  const mutation = useAcceptInvite();
  const [failure, setFailure] = useState<Failure | undefined>(undefined);
  // Set from the click until a failure: covers the POST and the list reload
  // after it, so a second click cannot send the invite again.
  const busy = useRef(false);
  const [accepting, setAccepting] = useState(false);

  const onAccept = async (): Promise<void> => {
    if (busy.current) return;
    busy.current = true;
    setAccepting(true);
    // Read once the list has loaded (Accept is disabled until then): the
    // joined budget is the one missing from it.
    const before = new Set(households.map((h) => h.id));
    setFailure(undefined);
    try {
      await mutation.mutateAsync(token);
    } catch (error) {
      busy.current = false;
      setAccepting(false);
      setFailure(inviteErrorReason(error));
      return;
    }
    // The API does not say which budget was joined: it is the new one.
    await refetch();
    const after = queryClient.getQueryData<Household[]>(HOUSEHOLDS_KEY) ?? [];
    const joined = after.find((h) => !before.has(h.id));
    if (joined) {
      setActiveHouseholdId(joined.id);
      toast({
        variant: 'success',
        title: t('invite.joined', { name: joined.name }),
      });
    }
    void navigate('/households', { replace: true });
  };

  const canAccept = failure === undefined || failure === null;

  return (
    <div className="container mx-auto max-w-md space-y-4 px-4 py-8">
      <h1 className="text-xl font-semibold">{t('invite.title')}</h1>
      <p className="text-sm text-muted-foreground">{t('invite.body')}</p>
      {failure !== undefined && (
        <div role="alert" className="space-y-2 text-sm text-destructive">
          <p>{t(`invite.error.${failure ?? 'unknown'}`)}</p>
          {failure === 'already_member' && (
            <Link to="/households" className="underline">
              {t('invite.toBudgets')}
            </Link>
          )}
        </div>
      )}
      {canAccept && (
        <Button
          type="button"
          disabled={accepting || mutation.isPending || status !== 'ready'}
          onClick={() => void onAccept()}
        >
          {accepting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {t('invite.accept')}
        </Button>
      )}
    </div>
  );
}
