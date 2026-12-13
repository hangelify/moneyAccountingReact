import type { ReactElement } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CommandItem } from '@/components/ui/command';

interface CategoryOptionRowProps {
  optionKey: string;
  text: string;
  className: string;
  current: string;
  onSelect: () => void;
}

/** One option of the category picker, checked when it's the value. */
export function CategoryOptionRow({
  optionKey,
  text,
  className,
  current,
  onSelect,
}: CategoryOptionRowProps): ReactElement {
  const checked = optionKey === current;
  return (
    <CommandItem
      value={optionKey}
      data-current={checked ? 'true' : undefined}
      className={className}
      onSelect={onSelect}
    >
      <span className="flex-1 truncate">{text}</span>
      <Check
        aria-hidden
        className={cn('h-4 w-4', checked ? 'opacity-100' : 'opacity-0')}
      />
    </CommandItem>
  );
}
