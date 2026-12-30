import { apiClient } from '@/auth/apiClient';
import { BANK_IMPORTS_ENDPOINTS } from '@/const/bankImports';
import { householdPath } from '@/const/households';
import type { BankImport } from '@/types/bankImports';

export const bankImportsApi = {
  /** The server reads the statement within this request, so it may be slow. */
  upload: async (
    hid: string,
    file: File,
    opts?: { signal?: AbortSignal }
  ): Promise<{ id: string }> => {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await apiClient.postForm<{ id: string }>(
      householdPath(hid, BANK_IMPORTS_ENDPOINTS.LIST),
      formData,
      { timeout: 120_000, ...opts }
    );
    return data;
  },

  get: async (hid: string, id: string): Promise<BankImport> => {
    const { data } = await apiClient.get<BankImport>(
      householdPath(hid, BANK_IMPORTS_ENDPOINTS.DETAIL(id))
    );
    return data;
  },
};
