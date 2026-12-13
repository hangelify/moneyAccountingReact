import { useState } from 'react';
import type { KeyboardEvent, ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronsUpDown, Plus } from 'lucide-react';
import { useMarkets } from '@/hooks/useMarkets';
import { focusSearchAtEnd, openingQuery } from '@/lib/comboboxKeys';
import { cn } from '@/lib/utils';
import { MAX_MANUAL_TEXT } from '@/const/bills';
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

/** A market to use: a known one, or (id null) a new one by name. */
export interface MarketChoice {
  id: string | null;
  name: string;
}

interface MarketComboboxProps {
  value: MarketChoice | null;
  onChange: (next: MarketChoice | null) => void;
  id?: string;
  'aria-label'?: string | undefined;
  disabled?: boolean;
}

const NONE = 'none';
const CREATE = 'create';

interface MarketOptionsProps {
  typed: string;
  current: string;
  onPick: (next: MarketChoice | null) => void;
}

/** The list: None, the markets matching `typed`, then Create «typed». */
function MarketOptions({
  typed,
  current,
  onPick,
}: MarketOptionsProps): ReactElement {
  const { t } = useTranslation('bills');
  const { data: markets = [] } = useMarkets();
  const needle = typed.toLowerCase();
  const visible = markets.filter((m) => m.name.toLowerCase().includes(needle));
  const exact = markets.some((m) => m.name.toLowerCase() === needle);
  const check = (key: string): ReactElement => (
    <Check
      aria-hidden
      className={cn('h-4 w-4', key === current ? 'opacity-100' : 'opacity-0')}
    />
  );

  return (
    <CommandList>
      <CommandEmpty>{t('manual.market.empty')}</CommandEmpty>
      {!typed && (
        <CommandItem value={NONE} onSelect={() => onPick(null)}>
          <span className="flex-1">{t('manual.market.none')}</span>
          {check(NONE)}
        </CommandItem>
      )}
      {visible.map((m) => (
        <CommandItem
          key={m.id}
          value={m.id}
          onSelect={() => onPick({ id: m.id, name: m.name })}
        >
          <span className="flex-1 truncate">{m.name}</span>
          {check(m.id)}
        </CommandItem>
      ))}
      {typed && !exact && (
        <CommandItem
          value={CREATE}
          onSelect={() => onPick({ id: null, name: typed })}
        >
          <Plus aria-hidden className="h-4 w-4" />
          <span className="flex-1 truncate">
            {t('manual.market.create', { name: typed })}
          </span>
        </CommandItem>
      )}
    </CommandList>
  );
}

/** Picks one market, or offers to create one by the typed name. */
export function MarketCombobox({
  value,
  onChange,
  id,
  'aria-label': ariaLabel,
  disabled,
}: MarketComboboxProps): ReactElement {
  const { t } = useTranslation('bills');
  const { isPending } = useMarkets();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  // Picking returns focus to the trigger at once: Radix does it a tick later,
  // and a Tab pressed in between would be lost.
  const [triggerEl, setTrigger] = useState<HTMLButtonElement | null>(null);

  const typed = query.trim().slice(0, MAX_MANUAL_TEXT);
  const current = value ? (value.id ?? `new:${value.name}`) : NONE;

  const handleOpenChange = (next: boolean): void => {
    setOpen(next);
    if (!next) setQuery('');
  };
  const pick = (next: MarketChoice | null): void => {
    triggerEl?.focus();
    onChange(next);
    handleOpenChange(false);
  };
  const openFromKey = (e: KeyboardEvent<HTMLButtonElement>): void => {
    if (open) return;
    const start = openingQuery(e);
    if (start === null) return;
    e.preventDefault();
    setQuery(start);
    setOpen(true);
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          ref={setTrigger}
          type="button"
          id={id}
          role="combobox"
          aria-label={ariaLabel}
          aria-expanded={open}
          onKeyDown={openFromKey}
          disabled={disabled === true || isPending}
          className="flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-transparent px-2 py-1 text-left text-sm disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span className="truncate">
            {value?.name ?? t('manual.market.placeholder')}
          </span>
          <ChevronsUpDown aria-hidden className="h-4 w-4 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        inline
        onOpenAutoFocus={focusSearchAtEnd}
        className="w-[var(--radix-popover-trigger-width)] min-w-56"
      >
        <Command shouldFilter={false} defaultValue={current}>
          <CommandInput
            aria-label={t('manual.market.search')}
            placeholder={t('manual.market.search')}
            value={query}
            onValueChange={setQuery}
          />
          <MarketOptions typed={typed} current={current} onPick={pick} />
        </Command>
      </PopoverContent>
    </Popover>
  );
}
