import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useRowFields, type RowActions } from './useRowFields';

interface ManualRowsProps {
  ids: string[];
  actions: RowActions;
}

function RowLine({
  index,
  actions,
}: {
  index: number;
  actions: RowActions;
}): ReactElement {
  const f = useRowFields(index, actions);
  return (
    <>
      <TableRow className="align-top">
        <TableCell className="w-36">{f.date}</TableCell>
        <TableCell className="w-28">{f.amount}</TableCell>
        <TableCell className="w-64">{f.category}</TableCell>
        <TableCell>{f.note}</TableCell>
        <TableCell className="w-20">
          <div className="flex">
            {f.more}
            {f.remove}
          </div>
        </TableCell>
      </TableRow>
      {f.extra && (
        <TableRow>
          <TableCell colSpan={5}>{f.extra}</TableCell>
        </TableRow>
      )}
      {f.parts && (
        <TableRow>
          <TableCell colSpan={5}>{f.parts}</TableCell>
        </TableRow>
      )}
    </>
  );
}

/** The rows as a table, from 768px up. */
export function ManualRowsTable({
  ids,
  actions,
}: ManualRowsProps): ReactElement {
  const { t } = useTranslation('bills');
  return (
    <Table density="compact">
      <TableHeader>
        <TableRow>
          <TableHead>{t('manual.columns.bill_date')}</TableHead>
          <TableHead>{t('manual.columns.amount')}</TableHead>
          <TableHead>{t('manual.columns.category')}</TableHead>
          <TableHead>{t('manual.columns.note')}</TableHead>
          <TableHead>
            <span className="sr-only">{t('manual.columns.actions')}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {ids.map((id, index) => (
          <RowLine key={id} index={index} actions={actions} />
        ))}
      </TableBody>
    </Table>
  );
}
