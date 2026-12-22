import { useBillImage } from '@/hooks/useBillImage';
import type { BillDetailResponseDto } from '@/types/bills';

// The receipt photo to check a draft against, or null while it loads, when
// there is none, and for any other bill: the server has photos of drafts and
// failed bills only.
export function useDraftPhoto(
  bill: Pick<BillDetailResponseDto, 'id' | 'status'> | undefined
): string | null {
  const reviewed = bill?.status === 'draft' || bill?.status === 'failed';
  return useBillImage(reviewed ? bill.id : undefined).url;
}
