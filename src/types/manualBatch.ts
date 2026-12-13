import type { Currency } from '@/const/currency';
import type { BillResponseDto } from './bills';

/** What a line is spent on: a sub-category, category or group (HAN-175). */
export interface ManualTarget {
  category_id?: string;
  sub_category_id?: string;
  group_id?: string;
}

/** A share of a split row: one line of its bill. */
export interface ManualBatchPartRequest extends ManualTarget {
  amount: number;
  note?: string;
}

/**
 * One row of a manual batch: a confirmed bill with one line (HAN-48), or one
 * line per part, the parts adding up to `amount` (HAN-175).
 */
export interface ManualBatchRowRequest extends ManualTarget {
  bill_date: string;
  amount: number;
  parts?: ManualBatchPartRequest[];
  note?: string;
  market_id?: string;
  market_name?: string;
  currency?: Currency;
}

export interface ManualBatchRequest {
  client_batch_id: string;
  rows: ManualBatchRowRequest[];
}

/** 201 for a new batch, 200 when the key was used before (nothing new). */
export interface ManualBatchResponse {
  client_batch_id: string;
  bills: BillResponseDto[];
}

/** A row the server refused: `field` as the server names it. */
export interface ManualBatchRowError {
  index: number;
  field: string;
  message: string;
}
