import { STATEMENT_MAX_BYTES } from '@/const/bankImports';

type StatementFileProblem = 'unsupported_format' | 'empty_file' | 'too_large';

/** What is wrong with the file before it is sent, or null. */
export function validateStatementFile(file: File): StatementFileProblem | null {
  const isPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!isPdf) return 'unsupported_format';
  if (file.size === 0) return 'empty_file';
  return file.size > STATEMENT_MAX_BYTES ? 'too_large' : null;
}
