import type { Currency } from '@/const/currency';
import type { BillResponseDto } from './bills';

/** One row of a manual batch: a confirmed bill with one line (HAN-48). */
export interface ManualBatchRowRequest {
  bill_date: string;
  amount: number;
  category_id?: string;
  sub_category_id?: string;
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
