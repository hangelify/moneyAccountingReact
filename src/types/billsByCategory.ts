import type { Currency } from '@/const/currency';
import type { BillResponseDto } from '@/types/bills';
import type { Paginated } from '@/types/pagination';

// A row of the by-category list: category_amount is the category's share in
// the household currency, null when the bill has no rate.
export type BillByCategoryItem = BillResponseDto & {
  category_amount: number | null;
};

export type BillsByCategoryResponse = Paginated<BillByCategoryItem> & {
  category: { id: string; name: string; archived: boolean };
  category_total: number;
  household_currency: Currency;
  unconverted_lines: number;
};

export function isByCategory(
  data: Paginated<BillResponseDto> | BillsByCategoryResponse
): data is BillsByCategoryResponse {
  return 'category_total' in data;
}

/** The bill's share of the filtered category, null outside that list. */
export function categoryAmount(
  bill: BillResponseDto | BillByCategoryItem
): number | null {
  return 'category_amount' in bill ? bill.category_amount : null;
}

/** The category a by-category list is filtered to, for its rows. */
export interface ListCategory {
  name: string;
  currency: Currency;
}
