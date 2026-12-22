import type { ReactElement } from 'react';
import { Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

/** Why the model picked a line's category, if it said so. */
export function CategoryReasoning({
  text,
  className,
}: {
  text: string | undefined;
  className?: string;
}): ReactElement | null {
  const { t } = useTranslation('bills');
  if (!text) return null;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className={cn('text-muted-foreground', className)}
          aria-label={t('review.items.categoryReasoningHeading')}
        >
          <Info className="h-4 w-4" />
        </button>
      </TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  );
}
