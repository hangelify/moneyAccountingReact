import {
  useId,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { householdErrorReason } from '@/auth/householdErrorReason';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { useHouseholdDetail } from '@/hooks/useHouseholdDetail';
import {
  useLeaveHousehold,
  useRemoveMember,
} from '@/hooks/useHouseholdMutations';
import type { Household, HouseholdMember } from '@/types/households';
import { memberLabel, sortMembers } from './sortMembers';

export function MembersSection({
  household,
  onLeft,
}: {
  household: Household;
  /** Called once the member has left, to move focus off the removed card. */
  onLeft?: (() => void) | undefined;
}): ReactElement {
  const { t } = useTranslation('households');
  const titleId = useId();
  const myId = useAuth().user?.id;
  const detail = useHouseholdDetail(household.id, true);
  const isOwner = household.role === 'owner';

  let body: ReactElement;
  if (detail.isError) {
    body = (
      <div className="flex items-center gap-2 text-sm">
        <span>{t('members.loadFailed')}</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void detail.refetch()}
        >
          {t('retry')}
        </Button>
      </div>
    );
  } else if (!detail.data) {
    body = (
      <p className="text-sm text-muted-foreground">{t('members.loading')}</p>
    );
  } else {
    body = (
      <ul aria-labelledby={titleId} className="divide-y rounded-md border">
        {sortMembers(detail.data.members).map((m) => (
          <MemberRow key={m.user_id} member={m} me={m.user_id === myId}>
            {isOwner && m.user_id !== myId && (
              <RemoveMemberButton household={household} member={m} />
            )}
            {!isOwner && m.user_id === myId && (
              <LeaveButton
                household={household}
                uid={m.user_id}
                onLeft={onLeft}
              />
            )}
          </MemberRow>
        ))}
      </ul>
    );
  }

  return (
    <section aria-labelledby={titleId} className="space-y-2">
      <h3 id={titleId} className="text-sm font-semibold">
        {t('members.title')}
      </h3>
      {body}
    </section>
  );
}

function MemberRow({
  member,
  me,
  children,
}: {
  member: HouseholdMember;
  me: boolean;
  children?: ReactNode;
}): ReactElement {
  const { t } = useTranslation('households');
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
      <span className="min-w-0 truncate">
        {memberLabel(member)}
        {me && ` ${t('members.you')}`}
      </span>
      <span className="flex items-center gap-2">
        <span className="rounded bg-muted px-2 py-0.5 text-xs">
          {t(member.role === 'owner' ? 'card.owner' : 'card.member')}
        </span>
        {children}
      </span>
    </li>
  );
}

function RemoveMemberButton({
  household,
  member,
}: {
  household: Household;
  member: HouseholdMember;
}): ReactElement {
  const { t } = useTranslation('households');
  const mutation = useRemoveMember(household.id);
  const [open, setOpen] = useState(false);
  const name = memberLabel(member);

  const onConfirm = async (): Promise<void> => {
    try {
      await mutation.mutateAsync(member.user_id);
      toast({ variant: 'success', title: t('members.removed', { name }) });
    } catch {
      toast({ variant: 'destructive', title: t('members.failed') });
    }
    setOpen(false);
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-label={t('members.removeLabel', { name })}
        onClick={() => setOpen(true)}
      >
        {t('members.remove')}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t('members.removeTitle', { name })}
        description={t('members.removeBody')}
        confirmLabel={t('members.remove')}
        variant="destructive"
        onConfirm={onConfirm}
      />
    </>
  );
}

function LeaveButton({
  household,
  uid,
  onLeft,
}: {
  household: Household;
  uid: string;
  onLeft?: (() => void) | undefined;
}): ReactElement {
  const { t } = useTranslation('households');
  const mutation = useLeaveHousehold();
  const [open, setOpen] = useState(false);
  const left = useRef(false);
  const name = household.name;

  const onConfirm = async (): Promise<void> => {
    try {
      await mutation.mutateAsync({ hid: household.id, uid });
      left.current = true;
      toast({ variant: 'success', title: t('members.left', { name }) });
    } catch (error) {
      const key =
        householdErrorReason(error) === 'last_household'
          ? 'members.lastHousehold'
          : 'members.failed';
      toast({ variant: 'destructive', title: t(key) });
    }
    setOpen(false);
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
      >
        {t('members.leave')}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t('members.leaveTitle', { name })}
        description={t('members.leaveBody')}
        confirmLabel={t('members.leaveConfirm')}
        variant="destructive"
        onConfirm={onConfirm}
        onCloseAutoFocus={(event) => {
          if (!left.current) return;
          // The trigger is gone with the card: focus would fall to <body>.
          event.preventDefault();
          onLeft?.();
        }}
      />
    </>
  );
}
