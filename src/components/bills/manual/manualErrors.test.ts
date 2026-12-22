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
      message: ['rows.1.bogus must not be sent'],
    });
    expect(mapServerErrors(err)).toEqual({
      rows: [],
      form: ['rows.1.bogus must not be sent'],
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
  it('maps part errors to the part and the sum to the parts', () => {
    const err = new ApiError(400, {
      message: 'Some rows are invalid',
      errors: [
        { index: 1, field: 'parts.1.group_id', message: 'a' },
        { index: 1, field: 'parts.0.category_id', message: 'b' },
        { index: 0, field: 'parts.2.amount', message: 'c' },
        { index: 0, field: 'parts', message: 'd' },
        { index: 0, field: 'parts.1.bogus', message: 'e' },
      ],
    });
    expect(mapServerErrors(err)).toEqual({
      rows: [
        { index: 1, part: 1, field: 'category', message: 'a' },
        { index: 1, part: 0, field: 'category', message: 'b' },
        { index: 0, part: 2, field: 'amount', message: 'c' },
        { index: 0, field: 'parts', message: 'd' },
      ],
      form: ['e'],
    });
  });

  it('parses pipe strings of parts', () => {
    const message = 'rows.0.parts.1.note must be shorter';
    expect(mapServerErrors(new ApiError(400, { message: [message] }))).toEqual({
      rows: [{ index: 0, part: 1, field: 'note', message }],
      form: [],
    });
  });

  it("maps a row's group error to its target", () => {
    const err = new ApiError(400, {
      message: 'Some rows are invalid',
      errors: [{ index: 0, field: 'group_id', message: 'Group not found' }],
    });
    expect(mapServerErrors(err).rows).toEqual([
      { index: 0, field: 'category', message: 'Group not found' },
    ]);
  });
});
