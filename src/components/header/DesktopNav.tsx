import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { ReactElement } from 'react';

interface DesktopNavProps {
  onOpenNewBill: () => void;
  onOpenQuickEntry: () => void;
  /** Without it there is no import button. */
  onOpenBankImport?: (() => void) | undefined;
}

const navLinkClass = ({ isActive }: { isActive: boolean }): string =>
  cn(
    'text-sm font-medium transition-colors',
    isActive
      ? 'text-foreground underline underline-offset-4'
      : 'text-muted-foreground hover:text-foreground'
  );

export function DesktopNav({
  onOpenNewBill,
  onOpenQuickEntry,
  onOpenBankImport,
}: DesktopNavProps): ReactElement {
  const { t } = useTranslation('header');
  return (
    <nav className="hidden items-center gap-4 xl:flex">
      <NavLink to="/" end className={navLinkClass}>
        {t('nav.home')}
      </NavLink>
      <NavLink to="/dashboard" className={navLinkClass}>
        {t('nav.dashboard')}
      </NavLink>
      <NavLink to="/bills" end className={navLinkClass}>
        {t('nav.bills')}
      </NavLink>
      <NavLink to="/bills/confirmed" className={navLinkClass}>
        {t('nav.confirmedBills')}
      </NavLink>
      <Button variant="outline" size="sm" onClick={onOpenQuickEntry}>
        {t('nav.quickEntry')}
      </Button>
      {onOpenBankImport && (
        <Button variant="outline" size="sm" onClick={onOpenBankImport}>
          {t('nav.bankImport')}
        </Button>
      )}
      <Button variant="default" size="sm" onClick={onOpenNewBill}>
        {t('nav.newBill')}
      </Button>
    </nav>
  );
}
