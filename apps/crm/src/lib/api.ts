import { createRatvicApiClient } from "../../../../packages/api-client/src";
export const apiClient = createRatvicApiClient(import.meta.env.VITE_API_BASE_URL || "");
