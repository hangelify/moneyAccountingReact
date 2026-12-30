type BankImportStatus =
  | 'processing'
  | 'pending'
  | 'confirmed'
  | 'cancelled'
  | 'failed';

type BankTransactionStatus =
  | 'new'
  | 'created'
  | 'linked'
  | 'already_imported'
  | 'skipped'
  | 'skipped_by_user';

/** One uploaded bank statement. */
export interface BankImport {
  id: string;
  /** Null while the file is being read, and for a file of an unknown bank. */
  bank: string | null;
  status: BankImportStatus;
  created_at: string;
  /** Operations in the statement. */
  total: number;
  counts: Record<BankTransactionStatus, number>;
}
