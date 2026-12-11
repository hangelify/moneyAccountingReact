import { useId, useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useHouseholds } from '@/contexts/HouseholdContext';
import type { Household } from '@/types/households';
import { HouseholdEditor } from './HouseholdEditor';

interface HouseholdCardProps {
  household: Household;
  active: boolean;
  onDeleted?: () => void;
}

export function HouseholdCard({
  household,
  active,
  onDeleted,
}: HouseholdCardProps): ReactElement {
  const { t } = useTranslation('households');
  const { setActiveHouseholdId } = useHouseholds();
  const titleId = useId();
  const [editing, setEditing] = useState(false);
  const editorId = useId();

  return (
    <article
      aria-labelledby={titleId}
      className="space-y-2 rounded-lg border bg-card p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 id={titleId} className="truncate font-semibold">
            {household.name}
          </h2>
          {household.original_name !== household.name && (
            <p className="text-xs text-muted-foreground">
              {t('card.originalName', { name: household.original_name })}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded bg-muted px-2 py-0.5">
            {t(household.role === 'owner' ? 'card.owner' : 'card.member')}
          </span>
          {active && (
            <span className="rounded bg-primary px-2 py-0.5 text-primary-foreground">
              {t('card.active')}
            </span>
          )}
        </div>
      </div>
      <p className="flex gap-3 text-sm text-muted-foreground">
        <span>{household.currency}</span>
        <span>{t('billCount', { count: household.bill_count })}</span>
      </p>
      <div className="flex flex-wrap gap-2">
        {!active && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={t('card.makeActiveLabel', { name: household.name })}
            onClick={() => setActiveHouseholdId(household.id)}
          >
            {t('card.makeActive')}
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={t('card.editLabel', { name: household.name })}
          aria-expanded={editing}
          aria-controls={editorId}
          onClick={() => setEditing((v) => !v)}
        >
          {t('card.edit')}
        </Button>
        <PageLinks household={household} />
      </div>
      {editing && (
        <div id={editorId}>
          <HouseholdEditor household={household} onDeleted={onDeleted} />
        </div>
      )}
    </article>
  );
}

/** Links to the budget's own pages. */
function PageLinks({ household }: { household: Household }): ReactElement {
  const { t } = useTranslation('households');
  const { id, name } = household;
  return (
    <>
      <PageLink
        to={`/households/${id}/limits`}
        label={t('card.limitsLabel', { name })}
      >
        {t('card.limits')}
      </PageLink>
      <PageLink
        to={`/households/${id}/category-groups`}
        label={t('card.groupsLabel', { name })}
      >
        {t('card.groups')}
      </PageLink>
    </>
  );
}

function PageLink({
  to,
  label,
  children,
}: {
  to: string;
  label: string;
  children: string;
}): ReactElement {
  return (
    <Button asChild variant="outline" size="sm">
      <Link to={to} aria-label={label}>
        {children}
      </Link>
    </Button>
  );
}
