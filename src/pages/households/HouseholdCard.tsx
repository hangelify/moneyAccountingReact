import { useId, useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Card, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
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
    <Card asChild className="space-y-2">
      <article aria-labelledby={titleId}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <CardTitle id={titleId} className="truncate">
              {household.name}
            </CardTitle>
            {household.original_name !== household.name && (
              <p className="text-xs text-muted-foreground">
                {t('card.originalName', { name: household.original_name })}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary">
              {t(household.role === 'owner' ? 'card.owner' : 'card.member')}
            </Badge>
            {active && <Badge>{t('card.active')}</Badge>}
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
    </Card>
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
