import { useId, type ReactElement } from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { CategoryGroup, LineGroup } from '@/types/categoryGroups';
import { lineGroupText } from './lineGroupText';

interface LineGroupChipProps {
  group: LineGroup | null;
  /** For the trigger's label: "Group of <line name>". */
  lineName: string;
  /** The budget's groups; undefined while loading or failed. */
  groups: CategoryGroup[] | undefined;
  /** For the limit hint: a manual group wins over the line's category. */
  hasCategory: boolean;
  onMove: (group: CategoryGroup) => void;
  onReset: () => void;
}

/** A bill line's group, with a menu to move the line to another group. */
export function LineGroupChip({
  group,
  lineName,
  groups,
  hasCategory,
  onMove,
  onReset,
}: LineGroupChipProps): ReactElement {
  const { t } = useTranslation('bills');
  const text = lineGroupText(group, t);
  const hintId = useId();
  const hint = group?.manual
    ? t(
        hasCategory
          ? 'review.items.group.limitHint'
          : 'review.items.group.limitHintNoCategory',
        { name: group.name }
      )
    : undefined;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        type="button"
        disabled={!groups}
        {...(hint ? { title: hint, 'aria-describedby': hintId } : {})}
        aria-label={`${t('review.items.group.label', { name: lineName })}: ${text}`}
        className="mt-1 inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 text-xs text-muted-foreground hover:bg-accent disabled:opacity-50"
      >
        <span className="truncate">{text}</span>
        <ChevronDown className="h-3 w-3 shrink-0" />
      </DropdownMenuTrigger>
      {hint && (
        <span id={hintId} className="sr-only">
          {hint}
        </span>
      )}
      <DropdownMenuContent
        align="start"
        {...(hint ? { 'aria-describedby': hintId } : {})}
      >
        {hint && (
          <>
            <p
              aria-hidden
              className="max-w-64 px-2 py-1.5 text-xs text-muted-foreground"
            >
              {hint}
            </p>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuLabel>{t('review.items.group.moveTo')}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={group?.id ?? ''}>
          {(groups ?? []).map((g) => (
            <DropdownMenuRadioItem
              key={g.id}
              value={g.id}
              onSelect={() => onMove(g)}
            >
              {g.name}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        {group?.manual && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onReset}>
              {t('review.items.group.reset')}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
