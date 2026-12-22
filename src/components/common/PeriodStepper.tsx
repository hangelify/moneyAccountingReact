import type { ReactElement } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface PeriodStepperProps {
  label: string;
  onPrev: () => void;
  onNext: () => void;
  nextDisabled: boolean;
  prevLabel: string;
  nextLabel: string;
}

/** «← label →»: the arrows hug a fixed-width label so they stay put while the
 *  label changes length. Full width on mobile, under the periods. */
export function PeriodStepper({
  label,
  onPrev,
  onNext,
  nextDisabled,
  prevLabel,
  nextLabel,
}: PeriodStepperProps): ReactElement {
  return (
    <div className="flex w-full items-center rounded-md border md:inline-flex md:w-auto md:shrink-0 md:self-center">
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="h-10 w-10 rounded-r-none md:h-9 md:w-9"
        aria-label={prevLabel}
        onClick={onPrev}
      >
        <ChevronLeft />
      </Button>
      <span className="min-w-0 flex-1 truncate whitespace-nowrap border-x px-3 text-center text-sm font-medium tabular-nums leading-10 md:min-w-[11rem] md:flex-none md:leading-9">
        {label}
      </span>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="h-10 w-10 rounded-l-none md:h-9 md:w-9"
        aria-label={nextLabel}
        disabled={nextDisabled}
        onClick={onNext}
      >
        <ChevronRight />
      </Button>
    </div>
  );
}
