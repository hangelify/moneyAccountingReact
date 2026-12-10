import { useId, useState, type ReactElement } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { ApiError } from '@/auth/apiError';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { toast } from '@/components/ui/use-toast';
import {
  useCreateInvite,
  useInvites,
  useRevokeInvite,
} from '@/hooks/useHouseholdInvites';
import { inviteSchema, type InviteFormData } from '@/lib/validation-schemas';
import type { Household, Invite, InviteStatus } from '@/types/households';
import { NameField } from '../NameField';
import { SaveButton } from '../SaveButton';
import { InviteLink } from './InviteLink';

interface CreatedLink {
  url: string;
  email: string;
  expiresAt: string;
}

/** Invite by email and manage open invites. Render it for the owner only. */
export function InvitesSection({
  household,
}: {
  household: Household;
}): ReactElement {
  const { t } = useTranslation('households');
  const titleId = useId();
  const [created, setCreated] = useState<CreatedLink | null>(null);

  return (
    <section aria-labelledby={titleId} className="space-y-2">
      <h3 id={titleId} className="text-sm font-semibold">
        {t('invites.title')}
      </h3>
      <InviteForm hid={household.id} onCreated={setCreated} />
      {created && (
        <InviteLink
          url={created.url}
          email={created.email}
          expiresAt={created.expiresAt}
        />
      )}
      <InviteList hid={household.id} labelId={titleId} />
    </section>
  );
}

function InviteForm({
  hid,
  onCreated,
}: {
  hid: string;
  onCreated: (link: CreatedLink) => void;
}): ReactElement {
  const { t } = useTranslation('households');
  const mutation = useCreateInvite(hid);
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<InviteFormData>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async ({ email }: InviteFormData): Promise<void> => {
    setFormError(null);
    try {
      const res = await mutation.mutateAsync(email);
      onCreated({ url: res.invite_url, email, expiresAt: res.expires_at });
      form.reset({ email: '' });
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setFormError(t('invites.tooMany'));
      } else {
        toast({ variant: 'destructive', title: t('invites.failed') });
      }
    }
  };

  return (
    <Form
      form={form}
      onSubmit={form.handleSubmit(onSubmit)}
      className="space-y-2"
    >
      <NameField
        control={form.control}
        name="email"
        label={t('invites.email')}
        disabled={mutation.isPending}
      />
      {formError && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {formError}
        </p>
      )}
      <SaveButton disabled={false} pending={mutation.isPending}>
        {t('invites.submit')}
      </SaveButton>
    </Form>
  );
}

/** Pending in the API but past its date: the server will call it expired. */
function shownStatus(invite: Invite): InviteStatus {
  return invite.status === 'pending' &&
    new Date(invite.expires_at).getTime() <= Date.now()
    ? 'expired'
    : invite.status;
}

function InviteList({
  hid,
  labelId,
}: {
  hid: string;
  labelId: string;
}): ReactElement {
  const { t, i18n } = useTranslation('households');
  const invites = useInvites(hid, true);

  if (invites.isError) {
    return (
      <div className="flex items-center gap-2 text-sm">
        <span>{t('invites.loadFailed')}</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void invites.refetch()}
        >
          {t('retry')}
        </Button>
      </div>
    );
  }
  if (!invites.data) return <></>;
  if (invites.data.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">{t('invites.empty')}</p>
    );
  }
  return (
    <ul aria-labelledby={labelId} className="divide-y rounded-md border">
      {invites.data.map((invite) => {
        const status = shownStatus(invite);
        return (
          <li
            key={invite.id}
            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
          >
            <span className="min-w-0 truncate">{invite.invitee_email}</span>
            <span className="flex items-center gap-2 text-xs">
              <span className="rounded bg-muted px-2 py-0.5">
                {t(`invites.status.${status}`)}
              </span>
              {status === 'pending' && (
                <>
                  <span className="text-muted-foreground">
                    {t('invites.until', {
                      date: new Date(invite.expires_at).toLocaleDateString(
                        i18n.language
                      ),
                    })}
                  </span>
                  <RevokeButton hid={hid} invite={invite} />
                </>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function RevokeButton({
  hid,
  invite,
}: {
  hid: string;
  invite: Invite;
}): ReactElement {
  const { t } = useTranslation('households');
  const mutation = useRevokeInvite(hid);
  const [open, setOpen] = useState(false);
  const email = invite.invitee_email;

  const onConfirm = async (): Promise<void> => {
    try {
      await mutation.mutateAsync(invite.id);
      toast({ variant: 'success', title: t('invites.revoked') });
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
        aria-label={t('invites.revokeLabel', { email })}
        onClick={() => setOpen(true)}
      >
        {t('invites.revoke')}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t('invites.revokeTitle', { email })}
        confirmLabel={t('invites.revoke')}
        variant="destructive"
        onConfirm={onConfirm}
      />
    </>
  );
}
