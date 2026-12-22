import { useState, type ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { DesktopNav } from '@/components/header/DesktopNav';
import { MobileNav } from '@/components/header/MobileNav';
import { UserMenu } from '@/components/header/UserMenu';
import { HouseholdSwitcher } from '@/components/header/HouseholdSwitcher';
import { BatchBell } from '@/components/header/BatchBell';
import { ThemeToggle } from '@/components/header/ThemeToggle';
import { NewBillModal, type NewBillTab } from '@/components/bills/NewBillModal';

export function Header(): ReactElement {
  const { t } = useTranslation('header');
  const { isAuthenticated } = useAuth();
  const [newBillOpen, setNewBillOpen] = useState(false);
  const [newBillTab, setNewBillTab] = useState<NewBillTab | undefined>();

  const openNewBill = (): void => {
    setNewBillTab(undefined);
    setNewBillOpen(true);
  };
  const openQuickEntry = (): void => {
    setNewBillTab('manual');
    setNewBillOpen(true);
  };

  return (
    <header className="sticky top-0 z-40 border-b bg-background">
      <div className="container mx-auto flex h-14 items-center justify-between gap-2 px-4">
        <div className="flex items-center gap-4">
          {isAuthenticated && (
            <MobileNav
              onOpenNewBill={openNewBill}
              onOpenQuickEntry={openQuickEntry}
            />
          )}
          <Link to="/" className="text-lg font-semibold">
            {t('brand')}
          </Link>
          {isAuthenticated && (
            <DesktopNav
              onOpenNewBill={openNewBill}
              onOpenQuickEntry={openQuickEntry}
            />
          )}
        </div>

        <div className="flex items-center gap-2">
          {isAuthenticated ? (
            <>
              <HouseholdSwitcher />
              <BatchBell />
              <div className="hidden md:block">
                <UserMenu />
              </div>
              <div className="md:hidden">
                <UserMenu compact />
              </div>
            </>
          ) : (
            <>
              <ThemeToggle />
              <Button variant="ghost" asChild>
                <Link to="/login">{t('auth.login')}</Link>
              </Button>
              <Button asChild>
                <Link to="/register">{t('auth.register')}</Link>
              </Button>
            </>
          )}
        </div>
      </div>
      {isAuthenticated && (
        <NewBillModal
          open={newBillOpen}
          onOpenChange={setNewBillOpen}
          initialTab={newBillTab}
        />
      )}
    </header>
  );
}
