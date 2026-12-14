import { useTranslation } from 'react-i18next';
import {
  errorCode,
  type BillEditError,
  type BillField,
} from '../billEditErrors';

interface BillFieldProps {
  // Finds the field on screen, to focus it.
  'data-bill-field': BillField;
  errorMessage: string | undefined;
}

/** Props that mark a bill form field with its error, if it has one. */
export function useBillFields(
  errors: BillEditError[]
): (field: BillField) => BillFieldProps {
  const { t } = useTranslation('bills');
  return (field) => {
    const code = errorCode(errors, field);
    return {
      'data-bill-field': field,
      errorMessage: code && t(`review.errors.${code}`),
    };
  };
}
