import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Form } from '@/components/ui/form';
import { useSaveCategoryGroup } from '@/hooks/useCategoryGroups';
import type { CategoryGroup } from '@/types/categoryGroups';
import { NameField } from '../NameField';
import { SaveButton } from '../SaveButton';
import { useGroupNameForm } from './useGroupNameForm';

interface GroupNameDialogProps {
  hid: string;
  /** The group to rename; null creates one. */
  group: CategoryGroup | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus: (event: Event) => void;
}

/** Creates or renames a group. */
export function GroupNameDialog({
  hid,
  group,
  open,
  onOpenChange,
  onCloseAutoFocus,
}: GroupNameDialogProps): ReactElement {
  const mutation = useSaveCategoryGroup(hid);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // The answer of a request in flight needs the form to be there.
        if (!mutation.isPending) onOpenChange(next);
      }}
    >
      {/* Mounts only while open, so every open starts fresh. */}
      {open && (
        <DialogContent onCloseAutoFocus={onCloseAutoFocus}>
          <GroupNameForm
            group={group}
            mutation={mutation}
            onClose={() => {
              onOpenChange(false);
            }}
          />
        </DialogContent>
      )}
    </Dialog>
  );
}

function GroupNameForm({
  group,
  mutation,
  onClose,
}: {
  group: CategoryGroup | null;
  mutation: ReturnType<typeof useSaveCategoryGroup>;
  onClose: () => void;
}): ReactElement {
  const { t } = useTranslation('categoryGroups');
  const { form, submit, unchanged } = useGroupNameForm(
    group,
    mutation,
    onClose
  );
  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {t(group === null ? 'form.createTitle' : 'form.renameTitle')}
        </DialogTitle>
        <DialogDescription>{t('form.description')}</DialogDescription>
      </DialogHeader>
      <Form form={form} onSubmit={submit} className="space-y-4">
        <NameField control={form.control} name="name" label={t('form.name')} />
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={mutation.isPending}
            onClick={onClose}
          >
            {t('form.cancel')}
          </Button>
          <SaveButton
            size="default"
            disabled={unchanged}
            pending={mutation.isPending}
          >
            {t(group === null ? 'form.create' : 'form.save')}
          </SaveButton>
        </DialogFooter>
      </Form>
    </>
  );
}
