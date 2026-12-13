import { describe, expect, it } from 'vitest';
import { ApiError } from '@/auth/apiError';
import { mapServerErrors } from './manualErrors';

describe('mapServerErrors', () => {
  it('maps body errors to form fields', () => {
    const err = new ApiError(400, {
      message: 'Some rows are invalid',
      errors: [
        { index: 2, field: 'sub_category_id', message: 'x' },
        { index: 0, field: 'market_name', message: 'y' },
        { index: 1, field: 'amount', message: 'z' },
      ],
    });
    expect(mapServerErrors(err)).toEqual({
      rows: [
        { index: 2, field: 'category', message: 'x' },
        { index: 0, field: 'market', message: 'y' },
        { index: 1, field: 'amount', message: 'z' },
      ],
      form: [],
    });
  });

  it('parses pipe strings, the rest goes to the form', () => {
    const err = new ApiError(400, {
      message: [
        'rows.3.amount must be a positive number',
        'client_batch_id must be a UUID',
      ],
    });
    expect(mapServerErrors(err)).toEqual({
      rows: [
        {
          index: 3,
          field: 'amount',
          message: 'rows.3.amount must be a positive number',
        },
      ],
      form: ['client_batch_id must be a UUID'],
    });
  });

  it('an unknown row field goes to the form', () => {
    const err = new ApiError(400, {
      message: ['rows.1.parts must not be sent'],
    });
    expect(mapServerErrors(err)).toEqual({
      rows: [],
      form: ['rows.1.parts must not be sent'],
    });
  });

  it('uses the sent order: index 1 is the second row as sent', () => {
    const err = new ApiError(400, {
      errors: [{ index: 1, field: 'bill_date', message: 'd' }],
    });
    expect(mapServerErrors(err).rows).toEqual([
      { index: 1, field: 'bill_date', message: 'd' },
    ]);
  });
});
