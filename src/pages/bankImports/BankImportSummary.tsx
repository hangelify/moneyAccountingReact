import type { ReactElement, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Info } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import type { BankImport } from '@/types/bankImports';

const STATUS_VARIANT: Record<BankImport['status'], BadgeProps['variant']> = {
  processing: 'info',
  pending: 'warning',
  confirmed: 'success',
  cancelled: 'secondary',
  failed: 'destructive',
};

const COUNTS: (keyof BankImport['counts'])[] = [
  'new',
  'created',
  'linked',
  'already_imported',
  'skipped',
  'skipped_by_user',
];

function Fact({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}): ReactElement {
  return (
    <div className="flex items-center justify-between gap-4 py-2 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}

export function BankImportSummary({
  bankImport,
}: {
  bankImport: BankImport;
}): ReactElement {
  const { t, i18n } = useTranslation('bankImports');
  const { bank, status, created_at, total, counts } = bankImport;
  const uploaded = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: 'long',
  }).format(new Date(created_at));

  return (
    <>
      <Card asChild>
        <dl className="divide-y">
          <Fact label={t('page.bank')}>{bank ?? t('page.unknownBank')}</Fact>
          <Fact label={t('page.status')}>
            <Badge variant={STATUS_VARIANT[status]}>
              {t(`status.${status}`)}
            </Badge>
          </Fact>
          <Fact label={t('page.uploaded')}>{uploaded}</Fact>
          <Fact label={t('page.total')}>{total}</Fact>
          {COUNTS.filter((key) => counts[key] > 0).map((key) => (
            <Fact key={key} label={t(`counts.${key}`)}>
              {counts[key]}
            </Fact>
          ))}
        </dl>
      </Card>
      {status === 'pending' && (
        <Alert variant="info" icon={<Info />}>
          {t('page.comingSoon')}
        </Alert>
      )}
    </>
  );
}
