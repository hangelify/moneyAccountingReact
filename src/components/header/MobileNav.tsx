import { useState, type ReactElement } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useHouseholds } from '@/contexts/HouseholdContext';
import { cn } from '@/lib/utils';

interface MobileNavProps {
  onOpenNewBill: () => void;
  onOpenQuickEntry: () => void;
}

const linkClass = ({ isActive }: { isActive: boolean }): string =>
  cn(
    'block rounded-md px-3 py-2 text-base font-medium',
    isActive
      ? 'bg-accent text-foreground'
      : 'text-muted-foreground hover:bg-accent hover:text-foreground'
  );

export function MobileNav({
  onOpenNewBill,
  onOpenQuickEntry,
}: MobileNavProps): ReactElement {
  const { t } = useTranslation('header');
  const { t: tHouseholds } = useTranslation('households');
  const { activeHousehold } = useHouseholds();
  const [open, setOpen] = useState(false);

  const close = (): void => setOpen(false);

  const handleNewBill = (): void => {
    setOpen(false);
    onOpenNewBill();
  };
  const handleQuickEntry = (): void => {
    setOpen(false);
    onOpenQuickEntry();
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          aria-label={t('menu.openMenu')}
        >
          <Menu className="h-5 w-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="flex flex-col gap-4">
        <SheetHeader>
          <SheetTitle>{t('brand')}</SheetTitle>
        </SheetHeader>
        {activeHousehold && (
          <Link
            to="/households"
            onClick={close}
            className="rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            {tHouseholds('switcher.label', { name: activeHousehold.name })}
          </Link>
        )}
        <nav className="flex flex-col gap-1">
          <NavLink to="/" end className={linkClass} onClick={close}>
            {t('nav.home')}
          </NavLink>
          <NavLink to="/dashboard" className={linkClass} onClick={close}>
            {t('nav.dashboard')}
          </NavLink>
          <NavLink to="/bills" end className={linkClass} onClick={close}>
            {t('nav.bills')}
          </NavLink>
          <NavLink to="/bills/confirmed" className={linkClass} onClick={close}>
            {t('nav.confirmedBills')}
          </NavLink>
          <button
            type="button"
            onClick={handleNewBill}
            className="mt-2 rounded-md bg-primary px-3 py-2 text-left text-base font-medium text-primary-foreground"
          >
            {t('nav.newBill')}
          </button>
          <button
            type="button"
            onClick={handleQuickEntry}
            className="rounded-md border px-3 py-2 text-left text-base font-medium"
          >
            {t('nav.quickEntry')}
          </button>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
