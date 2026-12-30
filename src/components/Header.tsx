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
import { BankImportDialog } from '@/components/bankImports/BankImportDialog';
import { NewBillModal, type NewBillTab } from '@/components/bills/NewBillModal';
import { BANK_IMPORT_ENABLED } from '@/const/bankImports';

export function Header(): ReactElement {
  const { t } = useTranslation('header');
  const { isAuthenticated, user, startupRetry } = useAuth();
  const [newBillOpen, setNewBillOpen] = useState(false);
  const [newBillTab, setNewBillTab] = useState<NewBillTab | undefined>();
  const [bankImportOpen, setBankImportOpen] = useState(false);

  // The dialogs must not open by themselves after the next sign-in.
  if (!isAuthenticated && newBillOpen) setNewBillOpen(false);
  if (!isAuthenticated && bankImportOpen) setBankImportOpen(false);

  const openNewBill = (): void => {
    setNewBillTab(undefined);
    setNewBillOpen(true);
  };
  const openQuickEntry = (): void => {
    setNewBillTab('manual');
    setNewBillOpen(true);
  };
  const navActions = {
    onOpenNewBill: openNewBill,
    onOpenQuickEntry: openQuickEntry,
    onOpenBankImport: BANK_IMPORT_ENABLED
      ? (): void => setBankImportOpen(true)
      : undefined,
  };

  return (
    <header className="sticky top-0 z-40 border-b bg-background">
      <div className="container mx-auto flex h-14 items-center justify-between gap-2 px-4">
        <div className="flex items-center gap-4">
          {isAuthenticated && <MobileNav {...navActions} />}
          <Link to="/" className="text-lg font-semibold">
            {t('brand')}
          </Link>
          {isAuthenticated && <DesktopNav {...navActions} />}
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
              {/* Until startup gets an answer this may not be a guest. */}
              {!startupRetry && (
                <>
                  <Button variant="ghost" asChild>
                    <Link to="/login">{t('auth.login')}</Link>
                  </Button>
                  <Button asChild>
                    <Link to="/register">{t('auth.register')}</Link>
                  </Button>
                </>
              )}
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
      {isAuthenticated && BANK_IMPORT_ENABLED && (
        <BankImportDialog
          // Another user inherits neither an upload nor a countdown.
          key={user?.id}
          open={bankImportOpen}
          onOpenChange={setBankImportOpen}
        />
      )}
    </header>
  );
}
