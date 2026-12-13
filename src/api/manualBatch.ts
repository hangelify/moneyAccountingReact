import { apiClient } from '@/auth/apiClient';
import { BILLS_ENDPOINTS } from '@/const/bills';
import { householdPath } from '@/const/households';
import type {
  ManualBatchRequest,
  ManualBatchResponse,
} from '@/types/manualBatch';

export const manualBatchApi = {
  /** One confirmed bill per row; status 200 means the key was used before. */
  create: async (
    hid: string,
    body: ManualBatchRequest
  ): Promise<{ status: 200 | 201; data: ManualBatchResponse }> => {
    const { status, data } = await apiClient.post<ManualBatchResponse>(
      householdPath(hid, BILLS_ENDPOINTS.MANUAL_BATCH),
      body
    );
    return { status: status === 200 ? 200 : 201, data };
  },
};
